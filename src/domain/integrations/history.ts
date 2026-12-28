import { z } from "zod";
import { readCsv, csvLimit } from "./csv";
import { geometry } from "./contracts";

export const categories = {
  GEOMETRY: "GIS locations",
  INSPECTION: "Inspections",
  FAILURE: "Failures",
  MAINTENANCE: "Completed maintenance",
};
export type Category = keyof typeof categories;
const label = z.string().trim().min(1).max(160);
export const historyConfig = z.strictObject({
  format: z.literal("history-v1"),
  category: z.enum(["GEOMETRY", "INSPECTION", "FAILURE", "MAINTENANCE"]),
  namespace: label,
  typeId: label,
  templateId: label.optional(),
  assetNamespace: label.optional(),
  columns: z.record(z.string(), z.string().min(1).max(512)),
});
export type HistoryConfig = z.infer<typeof historyConfig>;
export type Input = { fields: Record<string, string>; shape?: unknown };
export type Question = { code: string; label: string; isRequired: boolean };
export function columns(category: Category, questions: Question[] = []) {
  const fields = [
    { key: "externalId", label: category === "GEOMETRY" ? "Feature ID / GlobalID" : "External activity or event ID", required: true },
    { key: "asset", label: category === "MAINTENANCE" ? "Asset IDs separated by |" : "Asset ID", required: true },
  ];
  function add(key: string, label: string, required = false) { fields.push({ key, label, required }); }
  if (category === "INSPECTION") {
    add("date", "Inspection date", true);
    add("inspector", "Inspector email", true);
    add("type", "Inspection type");
    add("followUp", "Requires follow-up");
    add("notes", "Notes");
    for (const q of questions) add("answer." + q.code, q.label, q.isRequired);
  } else if (category === "FAILURE") {
    add("date", "Failure date", true);
    add("type", "Failure type code", true);
    add("severity", "Severity", true);
    add("cause", "Cause");
    add("repairCost", "Repair cost");
    add("downtimeHours", "Downtime (hours)");
    add("customersAffected", "Customers affected");
    add("restorationTime", "Restoration time");
    add("notes", "Consequence notes");
  } else if (category === "MAINTENANCE") {
    add("date", "Completion date", true);
    add("activity", "Activity", true);
    add("workOrder", "Work order");
    add("category", "Category");
    add("reportedAt", "Reported date");
    add("status", "Status (completed only)");
    add("labourCost", "Labour cost");
    add("materialCost", "Material cost");
    add("contractorCost", "Contractor cost");
    add("totalCost", "Total actual cost");
    add("downtimeHours", "Downtime (hours)");
    add("notes", "Notes");
  }
  return fields;
}

const collection = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(z.object({
    type: z.literal("Feature"), id: z.string().or(z.number()).optional(),
    properties: z.record(z.string(), z.unknown()), geometry: z.unknown(),
  })).min(1).max(100),
});

export function readBatch(category: Category, text: string): { headers: string[]; rows: Input[] } {
  if (category !== "GEOMETRY") {
    const { headers, rows } = readCsv(text);
    return { headers, rows: rows.map(fields => ({ fields })) };
  }
  if (new TextEncoder().encode(text).length > csvLimit) throw new Error("Use a GeoJSON file up to 512 KB.");
  const raw = JSON.parse(text);
  const parsed = collection.safeParse(raw);
  if (!parsed.success) throw new Error("Provide a GeoJSON FeatureCollection with 1 to 100 features and properties.");
  if (raw.crs || raw.spatialReference || raw.features.some((f: {crs?: unknown; spatialReference?: unknown}) =>
    f.crs || f.spatialReference)) throw new Error("Export as standard WGS84 GeoJSON without CRS overrides.");
  const headers = new Set<string>();
  const rows = parsed.data.features.map(f => {
    const fields = Object.create(null) as Record<string, string>;
    if (typeof f.id === "string") fields["$feature.id"] = f.id;
    for (const [key, value] of Object.entries(f.properties)) {
      if (key === "$feature.id" || !key.trim() || ["constructor", "__proto__", "prototype"].includes(key))
        throw new Error("Reserved or empty GIS property.");
      if (typeof value === "string") fields[key] = value.trim();
    }
    for (const key of Object.keys(fields)) headers.add(key);
    return { fields, shape: f.geometry };
  });
  return { headers: [...headers], rows };
}

export function parseShape(shape: unknown) {
  const result = geometry.safeParse(shape);
  if (!result.success) throw new Error("Expected a WGS84 Point or connected LineString with longitude first.");
  return result.data;
}

export function lengthInUnits(metres: number, unit?: string | null) {
  const scale = new Map([["m", 1], ["meter", 1], ["meters", 1], ["metres", 1], ["km", 1000],
    ["ft", 0.3048], ["feet", 0.3048], ["lf", 0.3048], ["mi", 1609.344], ["miles", 1609.344]]);
  const factor = scale.get(unit?.trim().toLowerCase() ?? "");
  return factor ? Math.round(metres / factor * 1000) / 1000 : null;
}

export function instant(text: string) {
  if (!z.union([z.iso.date(), z.iso.datetime({ offset: true })]).safeParse(text).success ||
      !Number.isFinite(Date.parse(text)) || Date.parse(text) > Date.now()) throw new Error("Use a past or current ISO date or timestamp with timezone.");
  return new Date(text).toISOString();
}

export function amount(value: string | undefined, cost = false) {
  if (!value) return null;
  if (!(cost ? /^\d{1,14}(\.\d{1,2})?$/ : /^\d+(\.\d+)?$/).test(value) || !Number.isFinite(Number(value)))
    throw new Error("Use nonnegative numbers and at most two decimal places for costs.");
  return Number(value);
}

export function flag(value: string) {
  if (!/^(true|false|0|1|yes|no)$/i.test(value)) throw new Error("Expected yes/no, true/false or 1/0.");
  return /^(true|1|yes)$/i.test(value);
}
