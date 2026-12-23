import { z } from "zod";

// Adapters preserve opaque identifiers, including case and leading zeroes.
const code = z.string().min(1).max(512).refine(s => s === s.trim());
const identity = z.strictObject({ namespace: code, externalId: code });
const assetRef = identity.extend({ assetTypeCode: code });
const value = z.union([z.string().max(8192), z.number(), z.boolean()]);
const fields = z.record(
  code.refine(key => !["__proto__", "constructor", "prototype"].includes(key)),
  value
);
const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
export const geometry = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("Point"), coordinates: position }),
  z.strictObject({
    type: z.literal("LineString"),
    coordinates: z.array(position).min(2).max(10000)
      .refine(points => points.some(([x, y]) => x !== points[0][0] || y !== points[0][1])),
  }),
]);
const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const amount = z.number().nonnegative();

// Normalized rows after mapping. Source and organization come from the run.
export const integrationRecord = z.discriminatedUnion("kind", [
  assetRef.extend({
    kind: z.literal("ASSET"), assetCode: code, attributes: fields,
    installationDate: z.iso.date().optional(), department: code.optional(),
    expectedUsefulLife: z.int().positive().optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "ABANDONED", "PLANNED", "REMOVED"]).optional(),
  }),
  identity.extend({
    kind: z.literal("GEOMETRY"), asset: assetRef, srid: z.literal(4326), geometry,
  }),
  identity.extend({
    kind: z.literal("INSPECTION"), asset: assetRef, inspectedAt: date,
    templateCode: code, inspectorRef: code, inspectionType: code,
    answers: fields.refine(values => Object.keys(values).length > 0),
  }),
  identity.extend({
    kind: z.literal("FAILURE"), asset: assetRef, occurredAt: date,
    failureTypeCode: code, severity: code, cause: code.optional(),
    repairCost: amount.optional(), downtimeHours: amount.optional(),
    customersAffected: z.int().nonnegative().optional(), restorationHours: amount.optional(),
  }),
  identity.extend({
    kind: z.literal("MAINTENANCE"), completedAt: date, activity: code,
    assets: z.array(assetRef).min(1).refine(refs =>
      new Set(refs.map(r => JSON.stringify([r.namespace, r.externalId]))).size === refs.length
    ),
    totalCost: amount.optional(),
  }),
]);

export type IntegrationRecord = z.infer<typeof integrationRecord>;
export type RunScope = Readonly<{ organizationId: string; sourceId: string }>;

export function identityKey(scope: RunScope, row: Pick<IntegrationRecord, "kind" | "namespace" | "externalId">) {
  return JSON.stringify([scope.organizationId, scope.sourceId, row.kind, row.namespace, row.externalId]);
}

/** Mark every occurrence so input order cannot select a winner. */
export function duplicateRows(scope: RunScope, rows: readonly IntegrationRecord[]) {
  const occurrences = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const key = identityKey(scope, row);
    const group = occurrences.get(key) ?? [];
    group.push(index + 1);
    occurrences.set(key, group);
  });
  return [...occurrences.values()].filter(group => group.length > 1);
}
