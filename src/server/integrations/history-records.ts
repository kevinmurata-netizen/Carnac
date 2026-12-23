import { isDeepStrictEqual } from "node:util";
import { Prisma } from "@prisma/client";
import { computeWCI } from "@/domain/waterline/condition";
import { INSPECTION_TYPES } from "@/domain/waterline/inspection";
import { amount, flag, instant, lengthInUnits, parseShape, type HistoryConfig, type Input } from "@/domain/integrations/history";
import { indexWeightsOf } from "@/server/condition-model";
import { wholeAssetConditionModel } from "@/server/components";
import { parseMeasureCodes } from "@/server/measures";

type Db = Prisma.TransactionClient;
export type Context = { organizationId: string; sourceId: string; config: HistoryConfig };
export type Proposal = {
  action: "CREATE" | "UPDATE" | "LINK" | "UNCHANGED";
  details: unknown;
  warnings?: string[];
  write?: (userId: string) => Promise<string>;
};
type Fields = Record<string, string>;
type Asset = { id: string; assetCode: string; assetTypeId: string };
type Key = { organizationId: string; sourceId: string; namespace: string; externalId: string };
export const json = (v: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(v));

// Historical records are append-only. A corrected export must not create a
// second observation or silently replace a previously reviewed event.
function historyAction(existing: unknown, incoming: unknown) {
  if (!existing) return "CREATE";
  if (!isDeepStrictEqual(json(existing), json(incoming))) throw new Error("Existing event differs. Reconcile the history before retrying.");
  return "UNCHANGED";
}

async function maintenance(db: Db, key: Key, assets: Asset[], f: Fields): Promise<Proposal> {
  if (f.status && !/^(completed|complete|closed)$/i.test(f.status)) throw new Error("Only completed work is accepted.");
  const completedAt = instant(f.date);
  const reportedAt = f.reportedAt ? instant(f.reportedAt) : null;
  if (reportedAt && reportedAt > completedAt) throw new Error("Reported after completion.");
  const data = {
    activity: f.activity, workOrder: f.workOrder || null, category: f.category || null,
    completedAt, reportedAt, notes: f.notes || null, downtimeHours: amount(f.downtimeHours),
    labourCost: amount(f.labourCost, true), materialCost: amount(f.materialCost, true),
    contractorCost: amount(f.contractorCost, true), totalCost: amount(f.totalCost, true),
  };
  const prior = await db.maintenanceEvent.findFirst({ where: key, include: { assets: true } });
  const assetIds = assets.map(a => a.id).sort();
  const previous = prior && {
    ...Object.fromEntries(Object.keys(data).map(k => {
      const v = prior[k as keyof typeof prior];
      return [k, v instanceof Prisma.Decimal ? v.toNumber() : v];
    })), assetIds: prior.assets.map(a => a.assetId).sort(),
  };
  const action = historyAction(previous, { ...data, assetIds });
  return { action, details: data, write: async createdBy => {
    const event = await db.maintenanceEvent.create({ data: { ...key, ...data, createdBy } });
    await db.maintenanceEventAsset.createMany({ data: assetIds.map(assetId => ({
      organizationId: key.organizationId, eventId: event.id, assetId,
    })) });
    return event.id;
  } };
}

async function inspect(db: Db, key: Key, asset: Asset, templateId: string | undefined, f: Fields): Promise<Proposal> {
  if (!templateId) throw new Error("Choose an inspection template.");
  const template = await db.inspectionTemplate.findFirst({
    where: { id: templateId, assetTypeId: asset.assetTypeId, isActive: true, componentTypeId: null },
    include: { fields: { orderBy: { id: "asc" } } },
  });
  if (!template) throw new Error("Invalid template.");
  const users = await db.user.findMany({ where: { organizationId: key.organizationId, isActive: true,
    email: { equals: f.inspector, mode: "insensitive" } }, select: { id: true } });
  if (users.length !== 1) throw new Error("Inspector email must identify one active user.");
  const inspectionType = f.type || "Routine";
  if (!INSPECTION_TYPES.some(t => t === inspectionType)) throw new Error("Unknown inspection type.");
  const values: Record<string, number> = Object.create(null);
  const answers = template.fields.flatMap(field => {
    const raw = f["answer." + field.code];
    if (!raw) {
      if (field.isRequired) throw new Error("Missing answer for " + field.label);
      return [];
    }
    const cfg = field.config as { min?: number; max?: number; options?: string[] } | null;
    const numeric = field.dataType === "NUMBER";
    if (numeric) {
      const n = amount(raw)!;
      if (n < (cfg?.min ?? 0) || n > (cfg?.max ?? 10)) throw new Error("Out of range: " + field.label);
      values[field.code] = n;
    }
    if (field.dataType === "ENUM" && !cfg?.options?.includes(raw)) throw new Error("Invalid choice: " + field.label);
    if (field.dataType === "DATE") instant(raw);
    const text = field.dataType === "BOOLEAN" ? String(flag(raw)) : raw;
    return [{ fieldId: field.id, numberValue: numeric ? values[field.code] : null, textValue: numeric ? null : text }];
  });
  if (!answers.length) throw new Error("Supply at least one answer.");
  const model = await wholeAssetConditionModel(asset.assetTypeId, db);
  const weights = model ? indexWeightsOf(model) : {};
  const score = Object.keys(weights).length && Object.keys(values).length ? computeWCI(values, weights) : null;
  const data = { assetId: asset.id, templateId, inspectorId: users[0].id, inspectionType,
    inspectionDate: instant(f.date), requiresFollowUp: f.followUp ? flag(f.followUp) : false, notes: f.notes || null };
  const idKey = { ...key, recordType: "INSPECTION" };
  const prior = await db.integrationExternalId.findFirst({ where: idKey, include: { inspection: {
    select: { assetId: true, templateId: true, inspectorId: true, inspectionType: true, inspectionDate: true,
      requiresFollowUp: true, notes: true, results: { orderBy: { fieldId: "asc" },
        select: { fieldId: true, numberValue: true, textValue: true } } },
  } } });
  const action = historyAction(prior?.inspection, { ...data, results: answers });
  return { action, details: { ...data, answers, model: model?.id ?? null, score },
    warnings: score === null ? ["No condition score will be filed."] : [],
    write: async () => {
      const event = await db.inspection.create({ data: { ...data, results: { create: answers } } });
      if (model && score !== null) await db.conditionMeasurement.create({ data: {
        assetId: asset.id, inspectionId: event.id, conditionModelId: model.id, score,
        measurementDate: event.inspectionDate, source: "Inspection",
      } });
      await db.integrationExternalId.create({ data: { ...idKey, assetId: asset.id, inspectionId: event.id } });
      return event.id;
    } };
}

async function failure(db: Db, key: Key, asset: Asset, f: Fields): Promise<Proposal> {
  const type = await db.failureType.findFirst({ where: { assetTypeId: asset.assetTypeId, code: f.type } });
  if (!type) throw new Error("Invalid failure code for this asset type.");
  const customers = amount(f.customersAffected);
  if (customers != null && (!Number.isInteger(customers) || customers > 2147483647)) throw new Error("Invalid customer count.");
  const data = { assetId: asset.id, failureDate: instant(f.date), failureTypeId: type.id, severity: f.severity,
    cause: f.cause || null, repairCost: amount(f.repairCost, true), downtimeHours: amount(f.downtimeHours),
    restorationTime: amount(f.restorationTime), customersAffected: customers, consequenceNotes: f.notes || null };
  const idKey = { ...key, recordType: "FAILURE" };
  const prior = await db.integrationExternalId.findFirst({ where: idKey, include: { failure: true } });
  const old = prior?.failure;
  const action = historyAction(old && { ...old, id: undefined }, data);
  return { action, details: data, write: async () => {
    const event = await db.failureEvent.create({ data });
    await db.integrationExternalId.create({ data: { ...idKey, assetId: asset.id, failureId: event.id } });
    return event.id;
  } };
}

async function location(db: Db, key: Key, asset: Asset, shape: unknown): Promise<Proposal> {
  const incoming = parseShape(shape);
  const type = await db.assetType.findFirstOrThrow({ where: { organizationId: key.organizationId, id: asset.assetTypeId },
    include: { attributeDefinitions: true } });
  const line = incoming.type === "LineString";
  if (type.geometry !== (line ? "line" : "point")) throw new Error("Geometry does not match this asset type.");
  const idKey = { ...key, recordType: "GEOMETRY" };
  const links = await db.integrationExternalId.findMany({ where: {
    organizationId: key.organizationId, recordType: "GEOMETRY",
    OR: [{ assetId: asset.id }, { sourceId: key.sourceId, namespace: key.namespace, externalId: key.externalId }],
  } });
  const link = links[0];
  if (links.length > 1 || (link && (link.assetId !== asset.id || link.sourceId !== key.sourceId ||
    link.externalId !== key.externalId || link.namespace !== key.namespace)))
    throw new Error("Feature or asset is already linked to different GIS data.");
  const text = JSON.stringify(incoming);
  const [geo] = await db.$queryRaw<{ previous: string | null; next: string; metres: number }[]>`
    SELECT ST_AsGeoJSON(l.geometry,15) AS previous, ST_AsGeoJSON(g.shape,15) AS next,
      ST_Length(g.shape::geography) AS metres
    FROM assets a LEFT JOIN asset_locations l ON a.id=l."assetId"
    CROSS JOIN (SELECT ST_SetSRID(ST_GeomFromGeoJSON(${text}),4326) AS shape) g
    WHERE a.id=${asset.id} AND a."organizationId"=${key.organizationId}`;
  if (link && geo.previous !== geo.next && (link.lastApplied as { shape?: string } | null)?.shape !== geo.previous)
    throw new Error("Local geometry changed after synchronization. Review the asset.");
  const warnings: string[] = [];
  const length = parseMeasureCodes(type.measures).length;
  const def = type.attributeDefinitions.find(d => d.code === length && d.dataType === "NUMBER");
  const value = line && def ? await db.assetAttributeValue.findUnique({
    where: { assetId_definitionId: { assetId: asset.id, definitionId: def.id } },
  }) : null;
  const measured = line ? lengthInUnits(geo.metres, def?.unit) : null;
  const recorded = value?.numberValue ?? null;
  if (line && !(geo.metres > 0)) throw new Error("Line must have a positive length.");
  if (line && measured === null) warnings.push("No supported length measure. Geometry only.");
  if (recorded !== null && measured !== null && Math.abs(recorded - measured) > measured * 0.05)
    warnings.push("Length differs by more than 5%. Keeping the recorded value.");
  const fill = line && !!def && measured !== null && measured > 0 && recorded === null;
  if (fill) warnings.push("The empty length field will be filled from the line.");
  if (!link && geo.previous) warnings.push("Confirm replacement or adoption of the existing location.");
  const action = !link ? (geo.previous ? "LINK" : "CREATE") :
    geo.previous !== geo.next || fill ? "UPDATE" : "UNCHANGED";
  return { action, warnings, details: { assetId: asset.id, previous: geo.previous, next: geo.next,
    measured, recorded, unit: def?.unit ?? null, definitionId: def?.id ?? null, metres: geo.metres, fill },
    write: async userId => {
      const points = incoming.type === "LineString" ? incoming.coordinates : [incoming.coordinates];
      const [lng, lat] = points[0];
      const end = line ? points.at(-1) : null;
      await db.$executeRaw`
        INSERT INTO asset_locations (id,"assetId",geometry,"startLng","startLat","endLng","endLat")
        VALUES (${crypto.randomUUID()},${asset.id},ST_SetSRID(ST_GeomFromGeoJSON(${text}),4326),
          ${lng},${lat},${end?.[0] ?? null},${end?.[1] ?? null})
        ON CONFLICT ("assetId") DO UPDATE SET geometry=EXCLUDED.geometry,
          "startLng"=EXCLUDED."startLng","startLat"=EXCLUDED."startLat",
          "endLng"=EXCLUDED."endLng","endLat"=EXCLUDED."endLat"`;
      if (fill && def) {
        const ids = { assetId: asset.id, definitionId: def.id };
        await db.assetAttributeValue.upsert({ where: { assetId_definitionId: ids },
          create: { ...ids, numberValue: measured }, update: { numberValue: measured } });
      }
      await db.asset.update({ where: { id: asset.id, organizationId: key.organizationId }, data: { updatedBy: userId } });
      const lastApplied = { shape: geo.next };
      if (link) await db.integrationExternalId.update({ where: { id: link.id, organizationId: key.organizationId },
        data: { lastApplied, synchronizedAt: new Date() } });
      else await db.integrationExternalId.create({ data: { ...idKey, assetId: asset.id, lastApplied } });
      return asset.id;
    } };
}

export async function propose(db: Db, context: Context, input: Input): Promise<Proposal> {
  const { organizationId, sourceId, config } = context;
  const f = input.fields;
  const key = { organizationId, sourceId, namespace: config.namespace, externalId: f.externalId };
  if (f.externalId.length > 512 || Buffer.byteLength(organizationId + sourceId + key.namespace + f.externalId) > 2400)
    throw new Error("External ID exceeds storage limits.");
  const codes = config.category === "MAINTENANCE" ? f.asset.split("|").map(v => v.trim()) : [f.asset];
  if (codes.length > 100 || codes.some(c => !c) || new Set(codes).size !== codes.length)
    throw new Error("Provide 1–100 distinct asset references.");
  const assets = await db.asset.findMany({
    where: { organizationId, assetTypeId: config.typeId, deletedAt: null, status: { notIn: ["ABANDONED","REMOVED"] },
      ...(config.assetNamespace ? { integrationLinks: { some: { organizationId, sourceId,
        recordType: "ASSET", namespace: config.assetNamespace, externalId: { in: codes } } } } : { assetCode: { in: codes } }) },
    select: { id: true, assetTypeId: true, assetCode: true }, orderBy: { id: "asc" },
  });
  if (assets.length !== codes.length) throw new Error("Missing, retired or unmatched asset for this type.");
  let result: Proposal;
  switch (config.category) {
    case "GEOMETRY": result = await location(db, key, assets[0], input.shape); break;
    case "INSPECTION": result = await inspect(db, key, assets[0], config.templateId, f); break;
    case "FAILURE": result = await failure(db, key, assets[0], f); break;
    case "MAINTENANCE": result = await maintenance(db, key, assets, f); break;
  }
  return { ...result, details: { assets, proposed: result.details } };
}
