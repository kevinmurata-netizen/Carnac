import { Prisma, type AttributeDataType } from "@prisma/client";
import { mapRow, type AssetSpec, type FieldSpec, type MappingProfile } from "@/domain/integrations/mapping";
import type { Snapshot } from "@/domain/integrations/reconciliation";

type Definition = { code: string; dataType: AttributeDataType; config: Prisma.JsonValue; isRequired: boolean };

function fields(definitions: Definition[]) {
  return new Map<string, FieldSpec>(definitions.map(d => {
    const config = d.config as { options?: string[]; min?: number; max?: number } | null;
    return [d.code, { type: d.dataType, required: d.isRequired, options: config?.options,
      min: config?.min, max: config?.max }];
  }));
}

function scalar(v: { textValue: string | null; numberValue: number | null; booleanValue: boolean | null; dateValue: Date | null }) {
  return v.textValue ?? v.numberValue ?? v.booleanValue ?? v.dateValue?.toISOString().slice(0, 10);
}

// Select only the candidate inventory and linked owners for this batch.
// Include soft-deleted code matches so they cannot silently become new assets.
export async function loadSnapshot(db: Prisma.TransactionClient, organizationId: string, sourceId: string,
  profile: MappingProfile, input: Record<string, unknown>[]): Promise<Snapshot> {
  const source = await db.integrationSource.findFirstOrThrow({ where: { organizationId, id: sourceId, enabled: true } });
  const codes: string[] = [];
  const ids = new Set<string>();
  for (const data of input) {
    const { record } = mapRow(profile, data);
    if (!record) continue;
    ids.add(record.externalId);
    if (record.kind === "ASSET") codes.push(record.assetCode);
    else for (const ref of record.kind === "MAINTENANCE" ? record.assets : [record.asset]) ids.add(ref.externalId);
  }
  const rawLinks = await db.integrationExternalId.findMany({
    where: { organizationId, sourceId, externalId: { in: [...ids] }, recordType: { in: ["ASSET", profile.kind] } },
  });
  const links: Snapshot["links"] = rawLinks.map(l => ({
    organizationId, sourceId, kind: l.recordType as MappingProfile["kind"], namespace: l.namespace,
    externalId: l.externalId, targetId: l.inspectionId ?? l.failureId ?? l.assetId,
    lastApplied: l.lastApplied as Record<string, unknown> | undefined,
  }));
  const catalog = await db.assetType.findMany({
    where: { organizationId },
    include: { attributeDefinitions: true, failureTypes: true,
      inspectionTemplates: { where: { isActive: true, componentTypeId: null }, include: { fields: true } } },
  });
  const types = new Map<string, AssetSpec>(catalog.map(t => [t.code, {
    attributes: fields(t.attributeDefinitions),
    geometry: t.geometry === "line" ? "LineString" : "Point",
    failureTypes: new Set(t.failureTypes.map(f => f.code)),
    templates: new Map(t.inspectionTemplates.map(t => [t.id, fields(t.fields)])),
  }]));
  const inspectors = profile.kind === "INSPECTION" ? await db.user.findMany({
    where: { organizationId, isActive: true }, select: { id: true },
  }) : [];
  const assets = await db.asset.findMany({
    where: { organizationId, OR: [
      { id: { in: rawLinks.map(l => l.assetId) } },
      { assetCode: { in: codes, mode: "insensitive" } },
    ] },
    include: { assetType: true, attributeValues: { include: { definition: true } } },
  });
  const targets: Snapshot["targets"][number][] = assets.map(a => ({
    organizationId, id: a.id, kind: "ASSET", version: a.updatedAt.toISOString(), unavailable: !!a.deletedAt,
    values: {
      assetTypeCode: a.assetType.code, assetCode: a.assetCode, installationDate: a.installationDate?.toISOString().slice(0, 10),
      department: a.ownerDepartment, status: a.status, expectedUsefulLife: a.expectedUsefulLife,
      ...Object.fromEntries(a.attributeValues.map(v => ["attributes." + v.definition.code, scalar(v)])),
    },
  }));
  if (profile.kind === "GEOMETRY" && assets.length) {
    const locations = await db.$queryRaw<{ id: string; assetId: string; geometry: Prisma.JsonValue }[]>`
      SELECT l.id, l."assetId", ST_AsGeoJSON(l.geometry)::json AS geometry
      FROM asset_locations l JOIN assets a ON a.id = l."assetId"
      WHERE a."organizationId" = ${organizationId} AND a.id IN (${Prisma.join(assets.map(a => a.id))})`;
    for (const l of locations) targets.push({ organizationId, id: l.assetId, kind: "GEOMETRY",
      assetIds: [l.assetId], version: l.id, values: { geometry: l.geometry } });
  }
  const eventIds = links.filter(l => l.kind === profile.kind).map(l => l.targetId);
  if (profile.kind === "INSPECTION") {
    const events = await db.inspection.findMany({
      where: { id: { in: eventIds }, asset: { organizationId }, assetComponentId: null },
      include: { results: { include: { field: true } } },
    });
    for (const e of events) targets.push({ organizationId, id: e.id, kind: "INSPECTION",
      version: e.createdAt.toISOString(), assetIds: [e.assetId], values: {
        inspectedAt: e.inspectionDate.toISOString(), templateCode: e.templateId,
        inspectorRef: e.inspectorId, inspectionType: e.inspectionType,
        ...Object.fromEntries(e.results.map(v => ["answers." + v.field.code, scalar(v)])),
      } });
  }
  if (profile.kind === "FAILURE") {
    const events = await db.failureEvent.findMany({
      where: { id: { in: eventIds }, asset: { organizationId } }, include: { failureType: true },
    });
    for (const e of events) targets.push({ organizationId, id: e.id, kind: "FAILURE",
      version: e.failureDate.toISOString(), assetIds: [e.assetId], values: {
        occurredAt: e.failureDate.toISOString(), failureTypeCode: e.failureType.code, severity: e.severity,
        cause: e.cause, downtimeHours: e.downtimeHours, repairCost: e.repairCost,
        customersAffected: e.customersAffected, restorationHours: e.restorationTime,
      } });
  }
  return { organizationId, sourceId, enabled: source.enabled, links, targets, types, inspectors: new Set(inspectors.map(u => u.id)) };
}
