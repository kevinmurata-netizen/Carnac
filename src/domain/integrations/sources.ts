import { z } from "zod";

export const systems = {
  ARCGIS: "Esri ArcGIS",
  MAXIMO: "IBM Maximo",
  ORACLE_WAM: "Oracle WAM",
  SAP_EAM: "SAP EAM",
  FILE: "Other file source",
};

const name = z.string().trim().min(1).max(160).regex(/^[^\p{Cc}]+$/u)
  .refine(value => !value.includes("://"));
const existing = z.object({ id: z.string().min(1).max(128), version: z.iso.datetime() });

export const sourceChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), name, systemType: z.enum(Object.keys(systems) as (keyof typeof systems)[]) }),
  existing.extend({ action: z.literal("rename"), name }),
  existing.extend({ action: z.enum(["enable", "disable"]) }),
]);
export type SourceChange = z.infer<typeof sourceChange>;
