import { z } from "zod";
import { integrationRecord } from "./contracts";

const key = z.string().trim().min(1).max(512).refine(k => !["constructor", "prototype", "__proto__"].includes(k));
const scalar = z.union([z.string(), z.number(), z.boolean()]);
const rule = z.strictObject({
  target: key,
  input: key.optional(),
  constant: scalar.optional(),
  parts: z.array(key).min(2).max(16).optional(),
  conversion: z.enum(["number", "boolean", "isoDate", "mdy", "dmy"]).optional(),
  multiplier: z.number().positive().optional(),
  lookup: z.array(z.strictObject({ from: scalar, to: scalar })).optional(),
  ownership: z.enum(["review", "external", "local", "fill", "ignore"]).default("review"),
}).refine(r => [r.input, r.constant, r.parts].filter(v => v !== undefined).length === 1)
  .refine(r => !r.parts || (r.target.endsWith("externalId") && !r.lookup && !r.conversion))
  .refine(r => !r.lookup || new Set(r.lookup.map(pair => pair.from)).size === r.lookup.length);

export const mappingProfile = z.strictObject({
  kind: z.enum(["ASSET", "GEOMETRY", "INSPECTION", "FAILURE", "MAINTENANCE"]),
  namespace: key,
  mode: z.enum(["create", "update", "both", "validate"]).default("validate"),
  rules: z.array(rule).min(1).max(512),
}).refine(p => new Set(p.rules.map(r => r.target)).size === p.rules.length, "Repeated destination");
export type MappingProfile = z.infer<typeof mappingProfile>;
type Rule = z.infer<typeof rule>;

export type FieldSpec = {
  type: "TEXT" | "DATE" | "BOOLEAN" | "NUMBER" | "ENUM";
  required?: boolean;
  options?: readonly string[];
  min?: number;
  max?: number;
};
export type AssetSpec = {
  attributes: ReadonlyMap<string, FieldSpec>;
  geometry?: "Point" | "LineString";
  failureTypes?: ReadonlySet<string>;
  templates?: ReadonlyMap<string, ReadonlyMap<string, FieldSpec>>;
};

// JSON tuples distinguish ["a:b", "c"] from ["a", "b:c"]. Never coerce
// numeric identifiers, since their leading zeroes may already be lost.
function readInput(input: Record<string, unknown>, rule: Rule) {
  const read = (column: string) => Object.hasOwn(input, column) ? input[column] : undefined;
  if (rule.parts) {
    const parts = rule.parts.map(read);
    if (parts.some(v => typeof v !== "string" || !v.trim() || v !== v.trim()))
      throw new Error("Invalid identity component");
    return JSON.stringify(parts);
  }
  return rule.input ? read(rule.input) : rule.constant;
}

function convert(raw: unknown, rule: Rule) {
  let value = typeof raw === "string" ? raw.trim() : raw;
  if (value === undefined || value === null || value === "") return undefined;
  if (rule.lookup) {
    const match = rule.lookup.find(pair => pair.from === value);
    if (!match) throw new Error("Unknown lookup value");
    value = match.to;
  }
  switch (rule.conversion) {
    case "boolean":
      if (!/^(true|false|1|0)$/i.test(String(value)) || typeof value === "object") throw new Error("Expected boolean");
      return /^(true|1)$/i.test(String(value));
    case "number":
      if (typeof value === "string" && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) value = Number(value);
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Expected number");
      return value * (rule.multiplier ?? 1);
    case "mdy":
    case "dmy": {
      const parts = typeof value === "string" && /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
      if (!parts) throw new Error("Expected calendar date");
      const [, a, b, year] = parts;
      const [month, day] = rule.conversion === "mdy" ? [a, b] : [b, a];
      value = [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
      break;
    }
    case "isoDate": break;
    default: return value;
  }
  if (!z.iso.date().safeParse(value).success) throw new Error("Invalid date");
  return value;
}

// Only these nested groups can be assembled from columns. Geometry and
// multi-asset references arrive as structured data from an adapter.
export function mapRow(profile: MappingProfile, input: Record<string, unknown>) {
  const data: Record<string, unknown> = Object.create(null);
  data.kind = profile.kind;
  data.namespace = profile.namespace;
  if (profile.kind === "ASSET") data.attributes = Object.create(null);
  const errors: string[] = [];
  for (const rule of profile.rules) {
    if (rule.ownership === "ignore") continue;
    const [group, field, ...rest] = rule.target.split(".");
    const nested = ["attributes", "answers", "asset"].includes(group);
    if (!group || (field !== undefined && !key.safeParse(field).success)
      || rest.length || nested !== (field !== undefined) || ["kind", "namespace"].includes(group)
      || (rule.multiplier !== undefined && rule.conversion !== "number")) {
      errors.push("Invalid mapping for " + rule.target);
      continue;
    }

    try {
      const value = convert(readInput(input, rule), rule);
      if (value === undefined) continue;
      if (nested) {
        const fields = (data[group] ??= Object.create(null)) as Record<string, unknown>;
        fields[field] = value;
      } else data[group] = value;
    } catch (error) {
      errors.push(rule.target + ": " + (error instanceof Error ? error.message : "Invalid value"));
    }
  }
  const parsed = integrationRecord.safeParse(data);
  if (!parsed.success) errors.push(...parsed.error.issues.map(i => i.path.join(".") + ": " + i.message));
  return { record: parsed.data, errors, externalId: data.externalId, assetCode: data.assetCode };
}

export function fieldErrors(values: Record<string, unknown>, specs: ReadonlyMap<string, FieldSpec>, requireAll: boolean) {
  const errors: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    const spec = specs.get(key);
    const valid = spec && (
      spec.type === "NUMBER" ? typeof value === "number" && value >= (spec.min ?? -Infinity) && value <= (spec.max ?? Infinity)
      : spec.type === "BOOLEAN" ? typeof value === "boolean"
      : spec.type === "DATE" ? z.iso.date().safeParse(value).success
      : spec.type === "ENUM" ? typeof value === "string" && spec.options?.includes(value)
      : typeof value === "string"
    );
    if (!valid) errors.push("Unknown or invalid field " + key);
  }
  if (requireAll) for (const [key, spec] of specs) {
    if (spec.required && !Object.hasOwn(values, key)) errors.push("Missing field " + key);
  }
  return errors;
}
