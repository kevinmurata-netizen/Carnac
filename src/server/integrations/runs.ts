import { isDeepStrictEqual } from "node:util";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { reconcile } from "@/domain/integrations/reconciliation";
import { previewInput, profileConfig, readJson, ReviewError, transition, type ReviewAction } from "@/domain/integrations/workflow";
import { loadSnapshot } from "./snapshot";

const dryRun = { path: ["dryRun"], equals: true };

type Actor = { organizationId: string; userId: string };
const options = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 };
const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value));

export async function saveProfile({ organizationId, userId }: Actor, sourceId: string, name: string, text: string) {
  const result = profileConfig.safeParse(readJson(text, 32768));
  if (!result.success) throw new ReviewError("Invalid mapping. " + result.error.issues[0].message);
  if (!name.trim() || name.trim().length > 160) throw new ReviewError("Enter a profile name up to 160 characters.");
  return prisma.$transaction(async db => {
    await db.integrationSource.findFirstOrThrow({ where: { organizationId, id: sourceId, enabled: true } });
    const key = { organizationId, sourceId, name: name.trim() };
    const previous = await db.integrationProfile.findFirst({ where: key, orderBy: { version: "desc" } });
    return db.integrationProfile.create({ data: { ...key, version: (previous?.version ?? 0) + 1,
      recordType: result.data.kind, mapping: json(result.data), createdBy: userId } });
  }, options);
}

async function preview(db: Prisma.TransactionClient, organizationId: string, profileId: string, raw: unknown) {
  const profile = await db.integrationProfile.findFirstOrThrow({ where: { organizationId, id: profileId } });
  const config = profileConfig.parse(profile.mapping);
  if (config.kind !== profile.recordType) throw new ReviewError("Profile type mismatch.");
  const parsed = previewInput.safeParse(raw);
  if (!parsed.success) throw new ReviewError("Provide a JSON array of 1 to 100 objects.");
  // Retain only inputs required to replay this immutable mapping.
  const columns = new Set(config.rules.filter(r => r.ownership !== "ignore")
    .flatMap(r => r.parts ?? (r.input ? [r.input] : [])));
  const input = parsed.data.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => columns.has(key))));
  const snapshot = await loadSnapshot(db, organizationId, profile.sourceId, config, input);
  const result = reconcile(snapshot, config, input.map((data, i) => ({ data, rowNumber: i + 1 })));
  const items = result.items.map((item, i) => ({
    rowNumber: item.rowNumber, status: item.status, proposedAction: item.action ?? null,
    targetId: item.targetId ?? null, targetVersion: item.targetVersion ?? null,
    normalizedData: json({ input: input[i], record: item.record, assetIds: item.assetIds }),
    changes: json(item.changes), issues: json(item.issues),
  }));
  if (Buffer.byteLength(JSON.stringify(items)) > 1000000) throw new ReviewError("Preview too large. Use fewer rows.");
  return { sourceId: profile.sourceId, items, blocked: result.blocked,
    summary: { ...result.counts, mode: config.mode, dryRun: true } };
}

export async function scrubExpired(db: Prisma.TransactionClient, organizationId: string) {
  // Hide expired payloads immediately on reads and scrub them on the next
  // successful staging operation. Keep row positions and outcomes for audit.
  await db.integrationRunItem.updateMany({
    where: { organizationId, expiresAt: { lte: new Date() }, normalizedData: { not: Prisma.DbNull } },
    data: { normalizedData: Prisma.DbNull, changes: Prisma.DbNull, issues: Prisma.DbNull },
  });
}

export async function stageRun({ organizationId, userId }: Actor, profileId: string, text: string) {
  const raw = readJson(text, 128000);
  return prisma.$transaction(async db => {
    const result = await preview(db, organizationId, profileId, raw);
    await scrubExpired(db, organizationId);
    const expiresAt = new Date(Date.now() + 7 * 86400000);
    const run = await db.integrationRun.create({ data: {
      organizationId, profileId, initiatedBy: userId, sourceId: result.sourceId, summary: result.summary,
      totalRows: result.items.length, status: result.blocked ? "BLOCKED" : "REVIEW",
    } });
    await db.integrationRunItem.createMany({ data: result.items.map(item => ({
      ...item, runId: run.id, organizationId, expiresAt,
    })) });
    return run.id;
  }, options);
}

// One bounded transaction is the execution unit. A disconnected client can
// refresh and retry an uncommitted step. A committed step cannot run twice.
export async function reviewRun({ organizationId, userId }: Actor, id: string, action: ReviewAction) {
  return prisma.$transaction(async db => {
    const run = await db.integrationRun.findFirstOrThrow({ where: { organizationId, id, summary: dryRun },
      include: { items: { where: { organizationId }, orderBy: { rowNumber: "asc" } } } });
    const now = new Date();
    const expired = run.items.some(item => item.expiresAt <= now || !item.normalizedData);
    const status = transition(run.status, action, expired);
    if (action !== "cancel") {
      const inputs = run.items.map(item => (item.normalizedData as Prisma.JsonObject).input);
      const fresh = await preview(db, organizationId, run.profileId, inputs);
      if (fresh.blocked || fresh.items.length !== run.totalRows || fresh.items.some((item, i) => {
        const saved = run.items[i];
        return Object.entries(item).some(([key, value]) => !isDeepStrictEqual(value, saved[key as keyof typeof saved]));
      })) throw new ReviewError("The preview no longer matches the data. Create a new preview before approval.");
    }
    const claimed = await db.integrationRun.updateMany({
      where: { organizationId, id, status: run.status, updatedAt: run.updatedAt },
      data: { status, ...(action === "approve" ? { approvedAt: now, approvedBy: userId } : { completedAt: now }) },
    });
    if (!claimed.count) throw new ReviewError("Another administrator changed this run. Refresh the page.");
    if (action === "verify") {
      // Phase 0 never calls operational writers. Account explicitly for every skipped row.
      const skipped = await db.integrationRunItem.updateMany({
        where: { organizationId, runId: id, status: "VALID" }, data: { status: "SKIPPED", processedAt: now },
      });
      if (skipped.count !== run.totalRows) throw new ReviewError("Unexpected row count. Review the run again.");
    }
    return id;
  }, options);
}

export async function workspace(organizationId: string, runId?: string) {
  const now = new Date();
  const [profiles, runs, run, types] = await Promise.all([
    prisma.integrationProfile.findMany({ where: { organizationId, source: { enabled: true }, mapping: { path: ["kind"], string_starts_with: "" } },
      orderBy: { createdAt: "desc" }, include: { source: { select: { name: true } } } }),
    prisma.integrationRun.findMany({ where: { organizationId, summary: dryRun }, orderBy: { createdAt: "desc" }, take: 50,
      include: { profile: { select: { name: true, version: true, source: { select: { name: true } } } } } }),
    runId ? prisma.integrationRun.findFirst({ where: { organizationId, id: runId, summary: dryRun },
      include: { profile: { include: { source: { select: { name: true, enabled: true } } } },
        items: { where: { organizationId, expiresAt: { gt: now } }, orderBy: { rowNumber: "asc" } } } }) : null,
    prisma.assetType.findMany({ where: { organizationId }, select: { code: true }, orderBy: { code: "asc" } }),
  ]);
  return { profiles, runs, run, types };
}
