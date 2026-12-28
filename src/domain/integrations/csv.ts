import { parse } from "csv-parse/browser/esm/sync";
import { z } from "zod";

export const csvLimit = 512000;
const name = z.string().trim().min(1).max(160);
const column = z.string().min(1).max(512);
export const csvSettings = z.strictObject({
  format: z.literal("asset-csv-v1"),
  typeId: name,
  namespace: name,
  mode: z.enum(["create", "update", "both", "validate"]),
  externalId: column,
  assetCode: column,
  fields: z.array(z.strictObject({
    input: column,
    target: column,
    policy: z.enum(["fill", "external"]),
  })).max(250),
}).refine(s => new Set(s.fields.map(f => f.target)).size === s.fields.length);

export type CsvSettings = z.infer<typeof csvSettings>;
export type Destination = {
  target: string; label: string; required: boolean;
  conversion?: "number" | "boolean" | "isoDate";
};

export function destinations(definitions: {
  code: string; label: string; dataType: string; isRequired: boolean; unit: string | null;
}[]): Destination[] {
  return [
    { target: "installationDate", label: "Installation date or year", required: true, conversion: "isoDate" },
    { target: "expectedUsefulLife", label: "Expected life (years)", required: false, conversion: "number" },
    { target: "department", label: "Owner department", required: false },
    ...definitions.map((d): Destination => ({
      target: "attributes." + d.code, label: d.label + (d.unit ? " (" + d.unit + ")" : ""),
      required: d.isRequired, conversion: d.dataType === "NUMBER" ? "number" : d.dataType === "BOOLEAN" ? "boolean"
        : d.dataType === "DATE" ? "isoDate" : undefined,
    })),
  ];
}

export function readCsv(text: string) {
  if (new TextEncoder().encode(text).length > csvLimit || text.includes("\0")) throw new Error("Use a UTF-8 CSV up to 512 KB.");
  let table: string[][];
  try {
    table = parse(text, { bom: true, skip_empty_lines: true, max_record_size: 65536, to: 102 });
  } catch {
    throw new Error("Check CSV quoting and the number of fields in each record.");
  }
  const [header, ...rows] = table;
  if (!header || !rows.length || rows.length > 100) throw new Error("Include a header and 1 to 100 data records.");
  const headers = header.map(h => h.trim());
  if (headers.length > 256 || new Set(headers.map(h => h.toLowerCase())).size !== headers.length ||
    headers.some(h => !h || h.length > 512 || ["__proto__", "constructor", "prototype"].includes(h)))
    throw new Error("Use up to 256 unique, non-empty column names.");
  return { headers, rows: rows.map(row => Object.fromEntries(headers.map((h, i) => [h, row[i]])) as Record<string, string>) };
}
