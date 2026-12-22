import { Prisma } from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
import { prisma } from "@/lib/prisma";
import { csvSettings, destinations, readCsv, type CsvSettings } from "@/domain/integrations/csv";
import { mappingProfile } from "@/domain/integrations/mapping";
import { reconcile } from "@/domain/integrations/reconciliation";
import { ReviewError } from "@/domain/integrations/workflow";
import { getCurvesByAssetType } from "@/server/settings";
import { parseMeasureCodes } from "@/server/measures";
import { DEFAULT_EXPECTED_LIFE } from "@/server/import";
import { scrubExpired } from "./runs";
import { loadSnapshot } from "./snapshot";

type Actor = { organizationId: string; userId: string };
type Db = Prisma.TransactionClient;
const options = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 };
const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value));
const csvFilter = { path: ["format"], equals: "asset-csv-v1" };

export async function csvWorkspace(organizationId: string, id?: string) {
  const [types, profiles, history, run] = await Promise.all([
    prisma.assetType.findMany({ where: { organizationId }, orderBy: { name: "asc" },
      include: { attributeDefinitions: { orderBy: { sortOrder: "asc" } } } }),
    prisma.integrationProfile.findMany({ where: { organizationId, mapping: csvFilter, source: { enabled: true } },
      include: { source: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.integrationRun.findMany({ where: { organizationId, profile: { mapping: csvFilter } },
      select: { id: true, createdAt: true, totalRows: true, status: true, profile: { select: { name: true, version: true } } },
      orderBy: { createdAt: "desc" }, take: 50 }),
    id ? prisma.integrationRun.findFirst({ where: { organizationId, id, profile: { mapping: csvFilter } },
      include: { profile: { include: { source: true } },
        items: { where: { organizationId, expiresAt: { gt: new Date() } }, orderBy: { rowNumber: "asc" } } } }) : null,
  ]);
  return {
    types: types.map(t => ({ id: t.id, name: t.name, code: t.code, fields: destinations(t.attributeDefinitions) })),
    profiles: profiles.map(p => ({ id: p.id, sourceId: p.sourceId, name: p.name,
      label: p.source.name + " / " + p.name + " v" + p.version, settings: csvSettings.parse(p.mapping) })),
    history, run,
  };
}

async function plan(db: Db, organizationId: string, sourceId: string, config: CsvSettings,
  rows: Record<string, string>[]) {
  const type = await db.assetType.findFirstOrThrow({ where: { organizationId, id: config.typeId },
    include: { attributeDefinitions: { orderBy: { code: "asc" } } } });
  const allowed = destinations(type.attributeDefinitions);
  const rules = config.fields.map(f => {
    const spec = allowed.find(d => d.target === f.target);
    if (!spec) throw new ReviewError("A mapped field is unavailable. Check your profile.");
    return { input: f.input, target: f.target, conversion: spec.conversion, ownership: f.policy };
  });
  const profile = mappingProfile.parse({
    kind: "ASSET", namespace: config.namespace, mode: config.mode,
    rules: [
      { target: "externalId", input: config.externalId },
      { target: "assetCode", input: config.assetCode, ownership: "external" },
      { target: "assetTypeCode", constant: type.code }, ...rules,
    ],
  });
  // Expand installation years without changing any other use of the column.
  const dateRule = profile.rules.find(r => r.target === "installationDate");
  const dateInput = dateRule?.input;
  const inputs = rows.map(row => ({ ...row }));
  if (dateRule && dateInput) {
    let alias = "_installation";
    while (profile.rules.some(r => r.input === alias)) alias += "_";
    dateRule.input = alias;
    for (const row of inputs) {
      const date = row[dateInput]?.trim();
      row[alias] = /^\d{4}$/.test(date) ? date + "-01-01" : date;
    }
  }
  const snapshot = await loadSnapshot(db, organizationId, sourceId, profile, inputs);
  const result = reconcile(snapshot, profile, inputs.map((data, i) => ({ data, rowNumber: i + 2 })));
  const material = parseMeasureCodes(type.measures).material;
  const curves = material ? (await getCurvesByAssetType(organizationId, db))(type.id) : {};
  const existing = await db.integrationExternalId.findMany({ where: {
    organizationId, sourceId, namespace: config.namespace, recordType: "ASSET",
    assetId: { in: result.items.flatMap(i => i.targetId ? [i.targetId] : []) },
  } });
  const items = result.items.map((item, i) => {
    const record = item.record?.kind === "ASSET" ? item.record : undefined;
    if (record) {
      const target = snapshot.targets.find(t => t.id === item.targetId);
      if (target && target.values.assetCode !== record.assetCode)
        item.issues.push("Asset code differs from inventory. Resolve it before synchronizing.");
      if (item.action === "LINK" && existing.some(l => l.assetId === item.targetId))
        item.issues.push("This asset already has an identifier in this source and namespace.");
      if (item.action === "CREATE" && !record.installationDate) item.issues.push("New assets need an installation date or year.");
      if (record.installationDate && (record.installationDate < "1850-01-01" ||
          record.installationDate > new Date().toISOString().slice(0, 10))) item.issues.push("Check installation date.");
      if (record.expectedUsefulLife && record.expectedUsefulLife > 500) item.issues.push("Expected life exceeds 500 years.");
      if (item.action === "CREATE" && !record.expectedUsefulLife) {
        const key = material && record.attributes[material];
        const life = (typeof key === "string" && curves[key]?.serviceLife) || DEFAULT_EXPECTED_LIFE;
        item.changes.push({ field: "expectedUsefulLife", before: null, after: life, decision: "apply" });
      }
    }
    const linkOnly = item.action === "LINK" && item.issues.length === 1 && !item.changes.some(c => c.decision === "review");
    const status = item.status === "INVALID" ? "INVALID"
      : linkOnly ? "VALID" : item.issues.length ? "CONFLICT" : item.status;
    return { rowNumber: item.rowNumber, status, proposedAction: item.action ?? null,
      targetId: item.targetId ?? null, targetVersion: item.targetVersion ?? null,
      normalizedData: json({ input: rows[i], record }), changes: json(item.changes), issues: json(item.issues) };
  });
  const blocked = config.mode === "validate" || items.some(i => i.status !== "VALID" || !i.proposedAction);
  const schema = json(type.attributeDefinitions.map(d => ({
    id: d.id, code: d.code, label: d.label, type: d.dataType, unit: d.unit, required: d.isRequired, config: d.config,
  })));
  return { type, schema, items, proposals: result.items, existing, blocked };
}

export async function stageCsv(actor: Actor, sourceId: string, name: string, mapping: unknown, text: string) {
  const { organizationId, userId } = actor;
  const parsed = csvSettings.safeParse(mapping);
  if (!parsed.success) throw new ReviewError("Check the site, identifiers and field mapping.");
  const config = parsed.data;
  if (!name.trim() || name.trim().length > 160) throw new ReviewError("Enter a profile name.");
  let file;
  try {
    file = readCsv(text);
  } catch (error) {
    throw new ReviewError(error instanceof Error ? error.message : "Invalid CSV.");
  }
  const { headers, rows } = file;
  const columns = new Set([config.externalId, config.assetCode, ...config.fields.map(f => f.input)]);
  for (const c of columns) if (!headers.includes(c)) throw new ReviewError("Missing column " + c);
  const input = rows.map(r => Object.fromEntries([...columns].map(c => [c, r[c]])));
  if (Buffer.byteLength(JSON.stringify(input)) > 1000000) throw new ReviewError("Reduce the number of rows or mapped fields.");
  return prisma.$transaction(async db => {
    const result = await plan(db, organizationId, sourceId, config, input);
    const key = { organizationId, sourceId, name: name.trim() };
    const last = await db.integrationProfile.findFirst({ where: key, orderBy: { version: "desc" } });
    const profile = last && isDeepStrictEqual(last.mapping, config) ? last : await db.integrationProfile.create({
      data: { ...key, recordType: "ASSET", mapping: json(config), version: (last?.version ?? 0) + 1, createdBy: userId },
    });
    const run = await db.integrationRun.create({ data: { organizationId, sourceId, profileId: profile.id,
      initiatedBy: userId, totalRows: rows.length, status: result.blocked ? "BLOCKED" : "REVIEW",
      summary: json({ format: config.format, type: result.type.code, schema: result.schema }),
    } });
    await scrubExpired(db, organizationId);
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    await db.integrationRunItem.createMany({ data: result.items.map(i => ({ ...i, organizationId, runId: run.id, expiresAt })) });
    return run.id;
  }, options);
}

type Plan = Awaited<ReturnType<typeof plan>>;

async function writeAsset(db: Db, actor: Actor, sourceId: string, plan: Plan, i: number) {
  const { organizationId, userId } = actor;
  const item = plan.proposals[i];
  const record = item.record;
  if (record?.kind !== "ASSET") throw new ReviewError("Invalid asset.");
  const accepted = item.changes.filter(c => c.decision === "apply");
  const fields = new Map(accepted.map(c => [c.field, c.after]));
  const data = {
    installationDate: fields.has("installationDate") ? new Date(record.installationDate!) : undefined,
    expectedUsefulLife: fields.get("expectedUsefulLife") as number | undefined,
    ownerDepartment: fields.has("department") ? record.department : undefined,
  };
  let assetId = item.targetId;
  if (item.action === "CREATE") {
    const asset = await db.asset.create({ data: { organizationId, assetTypeId: plan.type.id,
      assetCode: record.assetCode, createdBy: userId, ...data } });
    assetId = asset.id;
  } else if (assetId && accepted.length) {
    const changed = await db.asset.updateMany({
      where: { id: assetId, organizationId, assetTypeId: plan.type.id, updatedAt: new Date(item.targetVersion!), deletedAt: null },
      data: { ...data, updatedBy: userId, updatedAt: new Date() },
    });
    if (changed.count !== 1) throw new ReviewError("Asset changed. Preview the file again.");
  }
  if (!assetId) throw new ReviewError("Missing asset target.");
  for (const [field, value] of fields) {
    if (!field.startsWith("attributes.")) continue;
    const definition = plan.type.attributeDefinitions.find(d => d.code === field.slice(11));
    if (!definition) throw new ReviewError("Unknown attribute.");
    const typed = {
      textValue: definition.dataType === "TEXT" || definition.dataType === "ENUM" ? String(value) : null,
      booleanValue: definition.dataType === "BOOLEAN" ? Boolean(value) : null,
      numberValue: definition.dataType === "NUMBER" ? Number(value) : null,
      dateValue: definition.dataType === "DATE" ? new Date(String(value)) : null,
    };
    const key = { assetId, definitionId: definition.id };
    await db.assetAttributeValue.upsert({ where: { assetId_definitionId: key }, create: { ...key, ...typed }, update: typed });
  }
  const key = { organizationId, sourceId, recordType: "ASSET", namespace: record.namespace, externalId: record.externalId };
  const link = plan.existing.find(l => l.externalId === record.externalId);
  // Capture fields that already matched at first link too. A later local
  // edit to one of those fields must trigger the same drift check.
  const baseline = new Map(fields);
  if (item.action === "LINK") {
    const values: Record<string, unknown> = {
      department: record.department, installationDate: record.installationDate,
      expectedUsefulLife: record.expectedUsefulLife,
      ...Object.fromEntries(Object.entries(record.attributes).map(([k, v]) => ["attributes." + k, v])),
    };
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && !item.changes.some(c => c.field === key)) baseline.set(key, value);
    }
  }
  const lastApplied = json({ ...(link?.lastApplied as Prisma.JsonObject), ...Object.fromEntries(baseline) });
  if (item.action === "CREATE" || item.action === "LINK") {
    await db.integrationExternalId.create({ data: { ...key, assetId, lastApplied } });
  } else {
    const updated = await db.integrationExternalId.updateMany({ where: { ...key, assetId },
      data: { lastApplied, synchronizedAt: new Date() } });
    if (updated.count !== 1) throw new ReviewError("Link changed. Preview again.");
  }
  return assetId;
}

// Approval, freshness checks, all inventory writes and final audit outcomes
// share one transaction. An old dry run cannot satisfy this profile filter.
export async function finishCsv(actor: Actor, id: string, action: "apply" | "cancel", confirmed: number[]) {
  const { organizationId, userId } = actor;
  return prisma.$transaction(async db => {
    const run = await db.integrationRun.findFirstOrThrow({ where: { organizationId, id, profile: { mapping: csvFilter } },
      include: { profile: true, items: { where: { organizationId }, orderBy: { rowNumber: "asc" } } } });
    const now = new Date();
    const claim = await db.integrationRun.updateMany({
      where: { organizationId, id, status: action === "apply" ? "REVIEW" : { in: ["REVIEW", "BLOCKED"] } },
      data: action === "apply" ? { status: "RUNNING", approvedAt: now, approvedBy: userId }
        : { status: "CANCELLED", completedAt: now },
    });
    if (claim.count !== 1) throw new ReviewError("Run already processed or blocked. Refresh the page.");
    if (action === "cancel") return;
    if (!run.totalRows || run.items.length !== run.totalRows || run.items.some(i => i.expiresAt <= now || !i.normalizedData))
      throw new ReviewError("Missing or expired preview. Upload the file again.");
    const config = csvSettings.parse(run.profile.mapping);
    const rows = run.items.map(i => (i.normalizedData as Prisma.JsonObject).input as Record<string, string>);
    const fresh = await plan(db, organizationId, run.sourceId, config, rows);
    if (fresh.blocked || !isDeepStrictEqual((run.summary as Prisma.JsonObject).schema, fresh.schema) ||
        fresh.items.some((item, i) => Object.entries(item).some(([key, value]) =>
          !isDeepStrictEqual(value, run.items[i][key as keyof typeof item]))))
      throw new ReviewError("Inventory or configuration changed. Upload again to review current differences.");
    if (fresh.items.some(i => i.proposedAction === "LINK" && !confirmed.includes(i.rowNumber)))
      throw new ReviewError("Confirm each proposed asset link.");
    for (const [i, item] of run.items.entries()) {
      const skip = item.proposedAction === "UNCHANGED";
      const targetId = skip ? item.targetId : await writeAsset(db, actor, run.sourceId, fresh, i);
      await db.integrationRunItem.update({ where: { id: item.id, organizationId, runId: id },
        data: { status: skip ? "SKIPPED" : "APPLIED", targetId, processedAt: new Date() } });
    }
    await db.integrationRun.update({ where: { organizationId, id }, data: { status: "COMPLETED", completedAt: new Date() } });
  }, options);
}
