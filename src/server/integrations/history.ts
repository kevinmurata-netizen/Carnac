import { Prisma } from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
import { prisma } from "@/lib/prisma";
import { columns, historyConfig, readBatch, type Input } from "@/domain/integrations/history";
import { ReviewError } from "@/domain/integrations/workflow";
import { scrubExpired } from "./runs";
import { json, propose, type Context, type Proposal } from "./history-records";

type Actor = { organizationId: string; userId: string };
type Db = Prisma.TransactionClient;
const options = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 45000 };
const filter = { path: ["format"], equals: "history-v1" };

export async function historyWorkspace(organizationId: string, id?: string) {
  const [types, profiles, runs, run] = await Promise.all([
    prisma.assetType.findMany({ where: { organizationId }, orderBy: { name: "asc" },
      select: { id: true, name: true, inspectionTemplates: {
        where: { isActive: true, componentTypeId: null },
        select: { id: true, name: true, fields: { orderBy: { sortOrder: "asc" },
          select: { label: true, code: true, isRequired: true } } },
      } } }),
    prisma.integrationProfile.findMany({ where: { organizationId, mapping: filter, source: { enabled: true } },
      orderBy: { createdAt: "desc" }, include: { source: { select: { name: true } } } }),
    prisma.integrationRun.findMany({ where: { organizationId, profile: { mapping: filter } },
      orderBy: { createdAt: "desc" }, take: 50, include: { profile: { select: { name: true, version: true } } } }),
    id ? prisma.integrationRun.findFirst({ where: { organizationId, id, profile: { mapping: filter } },
      include: { profile: { include: { source: true } },
        items: { where: { organizationId, expiresAt: { gt: new Date() } }, orderBy: { rowNumber: "asc" } } } }) : null,
  ]);
  return { types, runs, run, profiles: profiles.map(p => ({
    id: p.id, sourceId: p.sourceId, name: p.name, config: historyConfig.parse(p.mapping),
    label: p.source.name + " / " + p.name + " v" + p.version,
  })) };
}

async function check(db: Db, context: Context, inputs: Input[]) {
  const { config, organizationId, sourceId } = context;
  await db.integrationSource.findFirstOrThrow({ where: { organizationId, id: sourceId, enabled: true } });
  const type = await db.assetType.findFirstOrThrow({ where: { organizationId, id: config.typeId } });
  const template = config.category === "INSPECTION" && config.templateId ?
    await db.inspectionTemplate.findFirstOrThrow({ where: { id: config.templateId, assetTypeId: type.id,
      isActive: true, componentTypeId: null }, include: { fields: true } }) : null;
  const specs = columns(config.category, template?.fields);
  if (Object.keys(config.columns).some(key => !specs.some(field => field.key === key)))
    throw new ReviewError("Review the mapping against the current fields.");
  const proposals: Proposal[] = [];
  const items = [];
  const seen = new Set<string>();
  for (const [i, input] of inputs.entries()) {
    const rowNumber = i + (config.category === "GEOMETRY" ? 1 : 2);
    try {
      const missing = specs.filter(s => s.required && !input.fields[s.key]).map(s => s.label);
      if (missing.length) throw new Error("Required: " + missing.join(", "));
      const identity = input.fields.externalId;
      if (inputs.some((r, index) => index !== i && r.fields.externalId === identity))
        throw new Error("Repeated external ID.");
      if (config.category === "GEOMETRY") {
        if (seen.has(input.fields.asset)) throw new Error("Multiple features for the same asset.");
        seen.add(input.fields.asset);
      }
      const proposal = await propose(db, context, input);
      proposals.push(proposal);
      items.push({ rowNumber, status: "VALID", proposedAction: proposal.action, normalizedData: json(input),
        changes: json(proposal.details), issues: json(proposal.warnings ?? []) });
    } catch (error) {
      if (!(error instanceof Error) || error.constructor !== Error) throw error;
      items.push({ rowNumber, status: "INVALID", proposedAction: null, normalizedData: json(input),
        changes: json({}), issues: json([error.message]) });
    }
  }
  if (Buffer.byteLength(JSON.stringify(items)) > 3000000) throw new ReviewError("Use fewer records per upload.");
  return { items, proposals, blocked: !inputs.length || proposals.length !== inputs.length };
}

export async function previewHistory(actor: Actor, sourceId: string, name: string, mapping: unknown, text: string) {
  const { organizationId, userId } = actor;
  const parsed = historyConfig.safeParse(mapping);
  if (!parsed.success || !name.trim() || name.trim().length > 160) throw new ReviewError("Check the profile and source fields.");
  const config = parsed.data;
  let file;
  try { file = readBatch(config.category, text); }
  catch { throw new ReviewError("Check file structure, row limits and coordinate system."); }
  const entries = Object.entries(config.columns);
  if (entries.some(([, header]) => !file.headers.includes(header))) throw new ReviewError("A mapped column is missing.");
  const inputs = file.rows.map(row => ({
    fields: Object.fromEntries(entries.map(([field, header]) => [field, row.fields[header]?.trim() ?? ""])),
    ...(config.category === "GEOMETRY" ? { shape: row.shape ?? null } : {}),
  }));
  return prisma.$transaction(async db => {
    if (Buffer.byteLength(JSON.stringify(inputs)) > 1024 * 1024) throw new ReviewError("Split this file into smaller batches.");
    const result = await check(db, { organizationId, sourceId, config }, inputs);
    const key = { organizationId, sourceId, name: name.trim() };
    const latest = await db.integrationProfile.findFirst({ where: key, orderBy: { version: "desc" } });
    const profile = latest && isDeepStrictEqual(latest.mapping, config) ? latest : await db.integrationProfile.create({
      data: { ...key, createdBy: userId, version: (latest?.version ?? 0) + 1, recordType: config.category, mapping: json(config) },
    });
    const run = await db.integrationRun.create({ data: { organizationId, sourceId, profileId: profile.id,
      initiatedBy: userId, status: result.blocked ? "BLOCKED" : "REVIEW", totalRows: inputs.length,
      summary: json({ format: config.format, category: config.category }) } });
    await scrubExpired(db, organizationId);
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    await db.integrationRunItem.createMany({ data: result.items.map(item => ({ ...item, runId: run.id, organizationId, expiresAt })) });
    return run.id;
  }, options);
}

export async function finishHistory(actor: Actor, id: string, action: "apply" | "cancel", confirmed: number[]) {
  const { organizationId, userId } = actor;
  await prisma.$transaction(async db => {
    const run = await db.integrationRun.findFirstOrThrow({ where: { id, organizationId, profile: { mapping: filter } },
      include: { profile: true, items: { where: { organizationId }, orderBy: { rowNumber: "asc" } } } });
    const now = new Date();
    const claim = await db.integrationRun.updateMany({
      where: { organizationId, id, status: action === "apply" ? "REVIEW" : { in: ["BLOCKED", "REVIEW"] } },
      data: action === "apply" ? { status: "RUNNING", approvedBy: userId, approvedAt: now }
        : { status: "CANCELLED", completedAt: now },
    });
    if (!claim.count) throw new ReviewError("Run already processed or blocked.");
    if (action === "cancel") return;
    if (run.items.length !== run.totalRows || run.items.some(i => !i.normalizedData || i.expiresAt <= now))
      throw new ReviewError("Preview expired. Upload again.");
    const config = historyConfig.parse(run.profile.mapping);
    const current = await check(db, { organizationId, sourceId: run.sourceId, config },
      run.items.map(item => item.normalizedData as Input));
    if (current.blocked || current.items.some((item, i) => Object.entries(item).some(([k, v]) =>
      !isDeepStrictEqual(v, run.items[i][k as keyof typeof item]))))
      throw new ReviewError("The preview changed. Upload again to review the differences.");
    for (const [i, item] of run.items.entries()) {
      const proposal = current.proposals[i];
      if (proposal.action === "LINK" && !confirmed.includes(item.rowNumber)) throw new ReviewError("Confirm each GIS link.");
      const skip = proposal.action === "UNCHANGED";
      const targetId = skip ? undefined : await proposal.write!(userId);
      await db.integrationRunItem.update({ where: { id: item.id, organizationId, runId: id },
        data: { targetId, processedAt: new Date(), status: skip ? "SKIPPED" : "APPLIED" } });
    }
    await db.integrationRun.update({ where: { organizationId, id }, data: { status: "COMPLETED", completedAt: new Date() } });
  }, options);
}

export function assetMaintenance(organizationId: string, assetId: string) {
  return prisma.maintenanceEvent.findMany({ where: { organizationId, assets: { some: { assetId, organizationId } } },
    include: { _count: { select: { assets: true } }, source: { select: { name: true } } }, orderBy: { completedAt: "desc" } });
}
