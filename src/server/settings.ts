import { Prisma, type AttributeDataType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { WCI_BANDS, type ConditionBand } from "@/domain/waterline/condition";
import {
  DEFAULT_COF_FACTORS,
  DEFAULT_POF_FACTORS,
  defaultWeights,
  type CofWeightMap,
  type PofWeightMap,
  type RiskFactorDef,
} from "@/domain/waterline/risk";
import { MEASURE_ROLES as ROLES } from "@/lib/measure-roles";
import { parseSizeCostScale, type SizeCostScale } from "@/domain/waterline/treatment";
import { parseFailureCost, type FailureCost } from "@/domain/waterline/lcca";
import {
  DEFAULT_CURVE,
  DEFAULT_TRANSITION_MATRIX,
  curveProblem,
  MARKOV_STATES,
  type CurveParams,
} from "@/domain/waterline/deterioration";
import { chooseModelledAssetType, modelledType, resolveModelledAssetType } from "@/server/modelled-asset-type";
import { findIndexModel, indexModelsByType } from "@/server/condition-model";
import { isComponentScoped } from "@/domain/components/scope";
import { MEASURE_ROLES, parseMeasureCodes, type MeasureCodes } from "@/server/measures";

/**
 * Settings are the modelling configuration behind every number the system
 * produces: condition bands, risk weights, deterioration curves, the asset
 * classes themselves, and failure reference data.
 *
 * The important property of this module is that the LOADERS here are what the
 * app actually reads at runtime. The domain constants remain as the seed and
 * as a fallback for a fresh install, but once a row exists the database wins —
 * otherwise these screens would be editors over values nothing consults.
 */

/** The type a settings screen writes under: its tab's, else the only one. */
export async function requireAssetType(organizationId: string, assetTypeId?: string | null) {
  return resolveModelledAssetType(organizationId, assetTypeId);
}

// ---------------------------------------------------------------------------
// Condition model — scale and bands
// ---------------------------------------------------------------------------

export type ConditionModelConfig = {
  id: string;
  assetTypeId: string;
  name: string;
  scaleMin: number;
  scaleMax: number;
  bands: ConditionBand[];
  measurementCount: number;
};

export function parseBands(value: unknown): ConditionBand[] {
  if (!Array.isArray(value)) return WCI_BANDS;
  const bands = value.filter(
    (b): b is ConditionBand =>
      !!b &&
      typeof b === "object" &&
      typeof (b as ConditionBand).label === "string" &&
      typeof (b as ConditionBand).min === "number"
  );
  return bands.length > 0 ? [...bands].sort((a, b) => b.min - a.min) : WCI_BANDS;
}

/**
 * The bands every condition colour and grade label in the app is read from:
 * the condition index's, never a metric's (metrics are condition models too).
 *
 * Each modelled asset type has its own. Given a type, its bands; otherwise the
 * main network's — the type with the most assets — for the legends and
 * summaries that speak for the whole network.
 */
export async function getConditionBands(
  organizationId: string,
  assetTypeId?: string | null
): Promise<ConditionBand[]> {
  if (assetTypeId) return parseBands((await findIndexModel(organizationId, assetTypeId))?.bands);
  const byType = await indexModelsByType(organizationId);
  if (byType.size <= 1) return parseBands([...byType.values()][0]?.bands);
  const { selected } = await chooseModelledAssetType(organizationId);
  return parseBands((selected && byType.get(selected.id))?.bands);
}

/** Each modelled type's bands by condition model id, for banding measurement
 * rows that may belong to several asset types. */
export async function getConditionBandsByModel(organizationId: string): Promise<Map<string, ConditionBand[]>> {
  const byType = await indexModelsByType(organizationId);
  return new Map([...byType.values()].map((m) => [m.id, parseBands(m.bands)]));
}

/** The condition scale and bands of one modelled asset type (the only one,
 * when none is named). */
export async function getConditionModelConfig(
  organizationId: string,
  assetTypeId?: string | null
): Promise<ConditionModelConfig> {
  const model = await findIndexModel(organizationId, assetTypeId);
  if (!model) throw new Error("Condition model is not configured for this organization");
  const measurementCount = await prisma.conditionMeasurement.count({ where: { conditionModelId: model.id } });

  return {
    id: model.id,
    assetTypeId: model.assetTypeId,
    name: model.name,
    scaleMin: model.scaleMin,
    scaleMax: model.scaleMax,
    bands: parseBands(model.bands),
    measurementCount,
  };
}

export async function updateConditionModel(
  organizationId: string,
  input: { name: string; scaleMin: number; scaleMax: number; bands: ConditionBand[]; assetTypeId?: string | null }
) {
  if (!input.name.trim()) throw new Error("Model name is required");
  if (input.scaleMin >= input.scaleMax) throw new Error("Scale minimum must be below the maximum");
  if (input.bands.length === 0) throw new Error("At least one band is required");

  const sorted = [...input.bands].sort((a, b) => b.min - a.min);

  // Bands are matched by `min` on a highest-first list, so a gap silently sends
  // scores to the band below it. Requiring full coverage keeps every possible
  // score inside exactly one band.
  if (sorted[sorted.length - 1].min > input.scaleMin) {
    throw new Error(`The lowest band must start at ${input.scaleMin} so every score falls in a band`);
  }
  for (const b of sorted) {
    if (!b.label.trim()) throw new Error("Every band needs a label");
    if (b.min < input.scaleMin || b.min > input.scaleMax) {
      throw new Error(`Band "${b.label}" starts outside the ${input.scaleMin}–${input.scaleMax} scale`);
    }
  }

  const model = await findIndexModel(organizationId, input.assetTypeId);
  if (!model) throw new Error("Condition model not found");

  await prisma.conditionModel.update({
    where: { id: model.id },
    data: {
      name: input.name.trim(),
      scaleMin: input.scaleMin,
      scaleMax: input.scaleMax,
      bands: sorted,
    },
  });
}

// ---------------------------------------------------------------------------
// Risk model — POF and COF factor weights
// ---------------------------------------------------------------------------

/** The factors a risk model rates, and how much each counts. */
export type RiskWeights = {
  pof: PofWeightMap;
  cof: CofWeightMap;
  pofFactors: RiskFactorDef[];
  cofFactors: RiskFactorDef[];
};

export type RiskModelConfig = RiskWeights & {
  id: string;
  assetTypeId: string;
  name: string;
  assessmentCount: number;
};

const FACTOR_SOURCES = new Set<string>(["condition", "ageRatio", "failures", ...ROLES.map((r) => r.key)]);

function isFactorDef(v: unknown): v is RiskFactorDef {
  if (!v || typeof v !== "object") return false;
  const d = v as Record<string, unknown>;
  const breakpoints = d.breakpoints;
  return (
    typeof d.key === "string" &&
    typeof d.name === "string" &&
    typeof d.source === "string" &&
    FACTOR_SOURCES.has(d.source) &&
    typeof d.defaultWeight === "number" &&
    (breakpoints === undefined ||
      (Array.isArray(breakpoints) && breakpoints.length === 4 && breakpoints.every((n) => typeof n === "number"))) &&
    (d.ratings === undefined || (typeof d.ratings === "object" && d.ratings !== null))
  );
}

/**
 * The factors a model's config rates: its own, as stored on the risk model
 * for its asset type. A config without any — a model made before factors were
 * stored — rates the built-in ones, which are the waterline's.
 */
export function parseFactors(value: unknown, fallback: RiskFactorDef[]): RiskFactorDef[] {
  const stored = (value as { factors?: unknown } | null)?.factors;
  if (!Array.isArray(stored)) return fallback;
  const defs = stored.filter(isFactorDef);
  return defs.length > 0 ? defs : fallback;
}

/**
 * Stored weights are merged OVER each factor's built-in weight rather than
 * replacing them, so a config that is missing a key keeps that factor at its
 * default weight instead of silently dropping the factor from the score.
 */
function parseWeights(value: unknown, defs: RiskFactorDef[]): Record<string, number> {
  const stored = (value as { weights?: unknown } | null)?.weights;
  const out = defaultWeights(defs);
  if (stored && typeof stored === "object") {
    for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
      if (k in out && typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = v;
    }
  }
  return out;
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function readRiskConfig(model: { probabilityConfig: unknown; consequenceConfig: unknown } | null): RiskWeights {
  const pofFactors = parseFactors(model?.probabilityConfig, DEFAULT_POF_FACTORS);
  const cofFactors = parseFactors(model?.consequenceConfig, DEFAULT_COF_FACTORS);
  return {
    pof: parseWeights(model?.probabilityConfig, pofFactors),
    cof: parseWeights(model?.consequenceConfig, cofFactors),
    pofFactors,
    cofFactors,
  };
}

/**
 * Each modelled asset type's risk factors, for what rates consequence outside
 * a risk recompute — the benefit term and the fallback criticality — so an
 * asset is rated on its own type's factors wherever it is rated.
 */
export async function getRiskFactorsByType(
  organizationId: string
): Promise<(assetTypeId: string | null | undefined) => { pof: RiskFactorDef[]; cof: RiskFactorDef[] }> {
  const models = await prisma.riskModel.findMany({
    where: { assetType: modelledType(organizationId) },
    select: { assetTypeId: true, probabilityConfig: true, consequenceConfig: true },
    orderBy: { id: "asc" },
  });
  const byType = new Map<string, { pof: RiskFactorDef[]; cof: RiskFactorDef[] }>();
  for (const m of models) {
    if (isComponentScoped(m.probabilityConfig) || byType.has(m.assetTypeId)) continue;
    const config = readRiskConfig(m);
    byType.set(m.assetTypeId, { pof: config.pofFactors, cof: config.cofFactors });
  }
  const builtIn = { pof: DEFAULT_POF_FACTORS, cof: DEFAULT_COF_FACTORS };
  return (assetTypeId) => (assetTypeId ? byType.get(assetTypeId) : undefined) ?? builtIn;
}

/** How each modelled type's prices grow with size, by type id: what every
 * treatment context carries so pricing reads its own type's scale. */
export async function getSizeCostByType(
  organizationId: string
): Promise<(assetTypeId: string | null | undefined) => SizeCostScale | null> {
  const types = await prisma.assetType.findMany({
    where: modelledType(organizationId),
    select: { id: true, sizeCostScale: true },
  });
  const byType = new Map(types.map((t) => [t.id, parseSizeCostScale(t.sizeCostScale)]));
  return (assetTypeId) => (assetTypeId ? (byType.get(assetTypeId) ?? null) : null);
}

/** What one failure costs for each modelled type, by type id: carried on
 * every treatment context so life-cycle costs read their own type's. */
export async function getFailureCostByType(
  organizationId: string
): Promise<(assetTypeId: string | null | undefined) => FailureCost | null> {
  const types = await prisma.assetType.findMany({
    where: modelledType(organizationId),
    select: { id: true, failureCost: true },
  });
  const byType = new Map(types.map((t) => [t.id, parseFailureCost(t.failureCost)]));
  return (assetTypeId) => (assetTypeId ? (byType.get(assetTypeId) ?? null) : null);
}

/** A modelled type's whole-asset risk model — never one that only holds
 * component scores. */
export async function findRiskModel(organizationId: string, assetTypeId?: string | null) {
  const models = await prisma.riskModel.findMany({
    where: { assetType: modelledType(organizationId, assetTypeId) },
    include: { _count: { select: { assessments: true } } },
    orderBy: { id: "asc" },
  });
  return models.find((m) => !isComponentScoped(m.probabilityConfig)) ?? null;
}

/** The weights risk scoring actually runs with, for one modelled asset type
 * (the only one, when none is named). */
export async function getRiskWeights(organizationId: string, assetTypeId?: string | null): Promise<RiskWeights> {
  return readRiskConfig(await findRiskModel(organizationId, assetTypeId));
}

export async function getRiskModelConfig(
  organizationId: string,
  assetTypeId?: string | null
): Promise<RiskModelConfig> {
  const model = await findRiskModel(organizationId, assetTypeId);
  if (!model) throw new Error("Risk model is not configured for this organization");

  return {
    id: model.id,
    assetTypeId: model.assetTypeId,
    name: model.name,
    assessmentCount: model._count.assessments,
    ...readRiskConfig(model),
  };
}

export async function updateRiskModel(
  organizationId: string,
  input: { name: string; pof: Record<string, number>; cof: Record<string, number>; assetTypeId?: string | null }
) {
  if (!input.name.trim()) throw new Error("Model name is required");

  // Weights are renormalized when factors are combined, so they need not sum
  // to 1 — but an all-zero group would make its whole score meaningless.
  const sum = (w: Record<string, number>) => Object.values(w).reduce((s, n) => s + n, 0);
  if (sum(input.pof) <= 0) throw new Error("At least one probability factor needs a weight above zero");
  if (sum(input.cof) <= 0) throw new Error("At least one consequence factor needs a weight above zero");

  const model = await findRiskModel(organizationId, input.assetTypeId);
  if (!model) throw new Error("Risk model not found");

  await prisma.riskModel.update({
    where: { id: model.id },
    data: {
      name: input.name.trim(),
      // Merged into what is stored, so the factors the weights belong to stay.
      probabilityConfig: { ...asObject(model.probabilityConfig), weights: input.pof, scale: "1-5" },
      consequenceConfig: { ...asObject(model.consequenceConfig), weights: input.cof, scale: "1-5" },
    },
  });
}

// ---------------------------------------------------------------------------
// Risk model — the factors themselves
// ---------------------------------------------------------------------------

export type RiskFactorGroup = "pof" | "cof";

export type RiskFactorInput = {
  /** The factor being edited; absent adds a new one. */
  originalKey?: string | null;
  name: string;
  label?: string | null;
  source: string;
  breakpoints?: number[] | null;
  ratings?: Record<string, number> | null;
  prefix?: string | null;
  suffix?: string | null;
  unknownRating?: number | null;
  defaultWeight: number;
};

const NUMBER_SOURCES = new Set<string>([
  "condition",
  "ageRatio",
  "failures",
  ...ROLES.filter((r) => r.kind === "number").map((r) => r.key),
]);

const configField = (group: RiskFactorGroup) => (group === "pof" ? "probabilityConfig" : "consequenceConfig");
const builtInFactors = (group: RiskFactorGroup) => (group === "pof" ? DEFAULT_POF_FACTORS : DEFAULT_COF_FACTORS);

/** A rating on the 1–5 scale every factor uses. */
function isRating(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5;
}

/**
 * Check one factor as entered and turn it into a definition.
 *
 * The name goes onto every assessment's factor rows as "POF: name (observed)",
 * and the asset page reads it back by splitting at the first " (", so a name
 * with brackets is refused rather than recorded unreadably.
 */
function toFactorDef(input: RiskFactorInput, key: string): RiskFactorDef {
  const name = input.name.trim();
  if (!name) throw new Error("A factor needs a name");
  if (name.length > 60) throw new Error("Keep the factor's name under 60 characters");
  if (/[()]/.test(name)) throw new Error("A factor's name can't contain brackets: each assessment records it as name (observed value)");
  if (!FACTOR_SOURCES.has(input.source)) throw new Error("Choose what the factor rates");
  if (!Number.isFinite(input.defaultWeight) || input.defaultWeight < 0) {
    throw new Error("The built-in weight must be zero or more");
  }
  const unknownRating = input.unknownRating ?? 3;
  if (!isRating(unknownRating)) throw new Error("The rating for an unknown value must be a whole number from 1 to 5");

  const def: RiskFactorDef = { key, name, source: input.source as RiskFactorDef["source"], defaultWeight: input.defaultWeight };
  const label = input.label?.trim();
  if (label && label !== name) def.label = label;
  if (unknownRating !== 3) def.unknownRating = unknownRating;

  if (NUMBER_SOURCES.has(input.source)) {
    const b = input.breakpoints ?? [];
    if (b.length !== 4 || !b.every((n) => Number.isFinite(n))) {
      throw new Error("Enter the four values at which the rating reaches 2, 3, 4 and 5");
    }
    for (let i = 1; i < 4; i++) {
      if (b[i] <= b[i - 1]) throw new Error("Each breakpoint must be higher than the one before it");
    }
    def.breakpoints = [b[0], b[1], b[2], b[3]];
    const prefix = input.prefix ?? "";
    const suffix = input.suffix ?? "";
    if (prefix.length > 12 || suffix.length > 12) throw new Error("Keep the prefix and suffix short");
    if (prefix) def.prefix = prefix;
    if (suffix) def.suffix = suffix;
  } else {
    const ratings = Object.entries(input.ratings ?? {}).filter(([value]) => value.trim());
    if (ratings.length === 0) throw new Error("Give at least one value a rating");
    const bad = ratings.find(([, r]) => !isRating(r));
    if (bad) throw new Error(`"${bad[0]}" needs a rating that is a whole number from 1 to 5`);
    def.ratings = Object.fromEntries(ratings.map(([value, r]) => [value.trim(), r]));
  }
  return def;
}

/** A stable key from a factor's name: what its weight is stored against. */
function keyFromName(name: string): string {
  return (
    name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "FACTOR"
  );
}

async function loadFactorGroup(organizationId: string, assetTypeId: string | null | undefined, group: RiskFactorGroup) {
  const model = await findRiskModel(organizationId, assetTypeId);
  if (!model) throw new Error("Risk model not found");
  const config = asObject(model[configField(group)]);
  // A model saved before factors were stored rates the built-in ones; the
  // first edit writes them out, so what is edited is what was being used.
  const factors = parseFactors(config, builtInFactors(group));
  const weights = parseWeights(config, factors);
  return { model, config, factors, weights };
}

/**
 * Add a factor to a risk model, or change one.
 *
 * A factor's key is fixed once it exists: its weight is stored against it,
 * and changing what a key means would quietly reweight the model. A new one
 * starts at its built-in weight, which the weights form can then change.
 */
export async function saveRiskFactor(
  organizationId: string,
  input: { assetTypeId?: string | null; group: RiskFactorGroup; factor: RiskFactorInput }
): Promise<string> {
  const { model, config, factors, weights } = await loadFactorGroup(organizationId, input.assetTypeId, input.group);
  const original = input.factor.originalKey ? factors.find((f) => f.key === input.factor.originalKey) : null;
  if (input.factor.originalKey && !original) throw new Error("That factor is no longer on this model — reload and try again");

  let key = original?.key ?? keyFromName(input.factor.name);
  if (!original) {
    // Unique within the model, across both groups, so a weight key never
    // means two things.
    const taken = new Set([
      ...factors.map((f) => f.key),
      ...parseFactors(asObject(model[configField(input.group === "pof" ? "cof" : "pof")]), builtInFactors(input.group === "pof" ? "cof" : "pof")).map((f) => f.key),
    ]);
    for (let n = 2; taken.has(key); n++) key = `${keyFromName(input.factor.name)}_${n}`;
  }
  const def = toFactorDef(input.factor, key);
  const clash = factors.find((f) => f.key !== key && f.name.toLowerCase() === def.name.toLowerCase());
  if (clash) throw new Error(`This model already has a factor called "${clash.name}"`);

  const next = original ? factors.map((f) => (f.key === key ? def : f)) : [...factors, def];
  const nextWeights = { ...weights, ...(original ? {} : { [key]: def.defaultWeight }) };
  await prisma.riskModel.update({
    where: { id: model.id },
    data: { [configField(input.group)]: { ...config, factors: next, weights: nextWeights, scale: "1-5" } },
  });
  return def.name;
}

/** Take a factor off a risk model, with its weight. A group keeps at least one. */
export async function removeRiskFactor(
  organizationId: string,
  input: { assetTypeId?: string | null; group: RiskFactorGroup; key: string }
): Promise<string> {
  const { model, config, factors, weights } = await loadFactorGroup(organizationId, input.assetTypeId, input.group);
  const factor = factors.find((f) => f.key === input.key);
  if (!factor) throw new Error("That factor is no longer on this model — reload and try again");
  if (factors.length === 1) {
    throw new Error(`${factor.name} is the only ${input.group === "pof" ? "probability" : "consequence"} factor, and a score needs at least one`);
  }
  const next = factors.filter((f) => f.key !== input.key);
  const nextWeights = Object.fromEntries(Object.entries(weights).filter(([k]) => k !== input.key));
  if (Object.values(nextWeights).every((w) => w <= 0)) {
    throw new Error(`Removing ${factor.name} would leave every remaining factor weighted zero. Give another factor a weight first.`);
  }
  await prisma.riskModel.update({
    where: { id: model.id },
    data: { [configField(input.group)]: { ...config, factors: next, weights: nextWeights, scale: "1-5" } },
  });
  return factor.name;
}

// ---------------------------------------------------------------------------
// Deterioration models — material curves
// ---------------------------------------------------------------------------

export type DeteriorationModelConfig = {
  id: string;
  name: string;
  modelType: string;
  material: string | null;
  isActive: boolean;
  predictionCount: number;
  curve: CurveParams;
};

const CURVE_KEYS = ["initialCondition", "minCondition", "serviceLife", "shape"] as const;

/** A stored curve. A parameter it lacks takes the generic default, never
 * another asset class's curve for a material of the same name. */
function parseCurve(params: Array<{ key: string; value: unknown }>): CurveParams {
  const seed = DEFAULT_CURVE;
  const byKey = new Map(params.map((p) => [p.key, typeof p.value === "number" ? p.value : Number(p.value)]));
  return {
    initialCondition: byKey.get("initialCondition") ?? seed.initialCondition,
    minCondition: byKey.get("minCondition") ?? seed.minCondition,
    serviceLife: byKey.get("serviceLife") ?? seed.serviceLife,
    shape: byKey.get("shape") ?? seed.shape,
  };
}

function isComponentCurve(applicability: unknown): boolean {
  return typeof (applicability as { componentType?: unknown } | null)?.componentType === "string";
}

function materialOf(applicability: unknown): string | null {
  const m = (applicability as { material?: unknown } | null)?.material;
  return typeof m === "string" ? m : null;
}

/**
 * Each modelled asset type's curves, by material, as the forecasts actually
 * run: an asset ages on its own type's curves, since two asset classes can
 * share a material name ("Steel") and nothing else. A type with no curves of
 * its own has none, and its assets age on the generic default curve — not on
 * the waterline's, which are seed data for that type alone.
 *
 * Inactive models are skipped, so deactivating one falls back to the default
 * curve rather than continuing to shape the forecast invisibly.
 */
export async function getCurvesByAssetType(
  organizationId: string, db: Prisma.TransactionClient = prisma
): Promise<(assetTypeId: string | null | undefined) => Record<string, CurveParams>> {
  const models = await db.deteriorationModel.findMany({
    where: { assetType: modelledType(organizationId), isActive: true },
    include: { parameters: true },
  });
  const byType = new Map<string, Record<string, CurveParams>>();
  const all: Record<string, CurveParams> = {};
  for (const m of models) {
    const material = materialOf(m.applicability);
    if (!material) continue;
    const curve = parseCurve(m.parameters);
    byType.set(m.assetTypeId, { ...(byType.get(m.assetTypeId) ?? {}), [material]: curve });
    all[material] = curve;
  }
  return (assetTypeId) => (assetTypeId ? (byType.get(assetTypeId) ?? {}) : all);
}

export async function listDeteriorationModels(
  organizationId: string,
  assetTypeId?: string | null
): Promise<DeteriorationModelConfig[]> {
  const models = await prisma.deteriorationModel.findMany({
    where: { assetType: modelledType(organizationId, assetTypeId) },
    include: { parameters: true, _count: { select: { predictions: true } } },
    orderBy: { name: "asc" },
  });

  // A component's curve is listed with the components, further down the page.
  return models.filter((m) => !isComponentCurve(m.applicability)).map((m) => {
    const material = materialOf(m.applicability);
    return {
      id: m.id,
      name: m.name,
      modelType: m.modelType,
      material,
      isActive: m.isActive,
      predictionCount: m._count.predictions,
      curve: parseCurve(m.parameters),
    };
  });
}

export async function updateDeteriorationModel(
  organizationId: string,
  id: string,
  // isActive is optional: the badge owns it, so saving the curve form must not
  // write a stale value back over a toggle made moments earlier.
  input: { name: string; isActive?: boolean; curve: CurveParams }
) {
  if (!input.name.trim()) throw new Error("Model name is required");
  const problem = curveProblem(input.curve);
  if (problem) throw new Error(problem);

  // Any curve in the organization: a waterline material's or a component's.
  const model = await prisma.deteriorationModel.findFirst({
    where: { id, assetType: { organizationId }, modelType: { not: "MARKOV" } },
  });
  if (!model) throw new Error("Deterioration model not found");

  await prisma.$transaction([
    prisma.deteriorationModel.update({
      where: { id },
      data: {
        name: input.name.trim(),
        ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
      },
    }),
    prisma.deteriorationParameter.deleteMany({ where: { modelId: id } }),
    prisma.deteriorationParameter.createMany({
      data: CURVE_KEYS.map((key) => ({ modelId: id, key, value: input.curve[key] })),
    }),
  ]);
}

// ---------------------------------------------------------------------------
// Asset types, their attributes, and inspection templates
// ---------------------------------------------------------------------------

export type AttributeDetail = {
  id: string;
  code: string;
  label: string;
  dataType: AttributeDataType;
  unit: string | null;
  isRequired: boolean;
  sortOrder: number;
  /** An ENUM's allowed values; empty for every other data type. */
  options: string[];
  /** The note shown beside the field, where one was written. */
  help: string | null;
  /** How many assets have a value recorded. Deleting is refused above zero. */
  valueCount: number;
};

export type TemplateDetail = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  fieldCount: number;
  inspectionCount: number;
};

export type AssetTypeDetail = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  assetCount: number;
  /** Whether the engine models it, which is when its measures are read. */
  isModelled: boolean;
  /** "line" or "point": how its assets are drawn and placed. */
  geometry: string;
  /** Which of its attributes holds each measure the engine reads. */
  measures: MeasureCodes;
  /** How its treatment prices grow with its size; null when they do not. */
  sizeCostScale: SizeCostScale | null;
  /** What one of its failures costs; null when not set. */
  failureCost: FailureCost | null;
  attributes: AttributeDetail[];
  templates: TemplateDetail[];
};

export type ConfigurationSettings = {
  assetTypes: Array<{ id: string; code: string; name: string; description: string | null; assetCount: number }>;
  templates: Array<{
    id: string;
    name: string;
    description: string | null;
    isActive: boolean;
    fieldCount: number;
    inspectionCount: number;
  }>;
  attributeCount: number;
};

/**
 * Everything the Asset Types screen shows: each type with the attributes
 * recorded against it and the inspection forms written for it.
 *
 * Attributes and templates come back with their type rather than as separate
 * lists, because that is the question being asked — "what does a reservoir
 * carry?" — and because a type with no attributes cannot hold data at all,
 * which is only visible when the two are shown together.
 */
export async function listAssetTypeDetails(organizationId: string): Promise<AssetTypeDetail[]> {
  const types = await prisma.assetType.findMany({
    where: { organizationId },
    orderBy: { name: "asc" },
    include: {
      _count: { select: { assets: true } },
      attributeDefinitions: {
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { values: true } } },
      },
      // Whole-asset forms only: a component's form is part of that
      // component, and is listed with it.
      inspectionTemplates: {
        where: { componentTypeId: null },
        orderBy: { name: "asc" },
        include: { _count: { select: { fields: true, inspections: true } } },
      },
    },
  });

  return types.map((t) => ({
    id: t.id,
    code: t.code,
    name: t.name,
    description: t.description,
    assetCount: t._count.assets,
    isModelled: t.isModelled,
    geometry: t.geometry,
    measures: parseMeasureCodes(t.measures),
    sizeCostScale: parseSizeCostScale(t.sizeCostScale),
    failureCost: parseFailureCost(t.failureCost),
    attributes: t.attributeDefinitions.map((d) => ({
      id: d.id,
      code: d.code,
      label: d.label,
      dataType: d.dataType,
      unit: d.unit,
      isRequired: d.isRequired,
      sortOrder: d.sortOrder,
      options: ((d.config as { options?: string[] } | null)?.options ?? []) as string[],
      help: ((d.config as { help?: string } | null)?.help ?? null) as string | null,
      valueCount: d._count.values,
    })),
    templates: t.inspectionTemplates.map((i) => ({
      id: i.id,
      name: i.name,
      description: i.description,
      isActive: i.isActive,
      fieldCount: i._count.fields,
      inspectionCount: i._count.inspections,
    })),
  }));
}

/**
 * Which of an asset type's attributes holds each measure the engine reads.
 *
 * Each named attribute must be one of the type's own, of a kind the role can
 * use: a number for size, length and customers served, text or a list for the
 * others. A role left blank reads as unknown, as a blank field does.
 */
export async function updateAssetTypeMeasures(
  organizationId: string,
  assetTypeId: string,
  input: Record<string, string>
) {
  const assetType = await prisma.assetType.findFirst({
    where: { id: assetTypeId, organizationId },
    include: { attributeDefinitions: { select: { code: true, label: true, dataType: true } } },
  });
  if (!assetType) throw new Error("Asset type not found");

  const measures: MeasureCodes = {};
  for (const role of MEASURE_ROLES) {
    const code = input[role.key]?.trim();
    if (!code) continue;
    const attribute = assetType.attributeDefinitions.find((d) => d.code === code);
    if (!attribute) throw new Error(`${assetType.name} has no attribute "${code}" to use as ${role.label.toLowerCase()}`);
    const fits = role.kind === "number" ? attribute.dataType === "NUMBER" : ["TEXT", "ENUM"].includes(attribute.dataType);
    if (!fits) {
      throw new Error(
        `${attribute.label} can't be used as ${role.label.toLowerCase()}: it needs ${role.kind === "number" ? "a number" : "text or a list"} field`
      );
    }
    measures[role.key] = code;
  }

  // Whether a bigger asset costs more to treat, and how steeply. Only a type
  // with a size measure can scale by it.
  let sizeCostScale: SizeCostScale | null = null;
  if (input.sizeCost === "on") {
    if (!measures.diameter) throw new Error("Choose the attribute that holds its size before scaling cost by it");
    const reference = Number(input.sizeCostReference);
    const exponent = Number(input.sizeCostExponent);
    if (!(reference > 0)) throw new Error("The reference size must be a number above zero — the size priced at the rate itself");
    if (!Number.isFinite(exponent) || exponent <= 0 || exponent > 3) {
      throw new Error("The exponent must be above 0 and at most 3 — 1 grows price in step with size, below 1 more gently");
    }
    sizeCostScale = { reference, exponent };
  }

  // What one failure costs: blank leaves failures uncosted.
  let failureCost: FailureCost | null = null;
  const repairText = input.failureRepairCost?.trim() ?? "";
  const perCustomerText = input.failurePerCustomer?.trim() ?? "";
  if (repairText || perCustomerText) {
    const repairCost = Number(repairText || 0);
    const perCustomer = Number(perCustomerText || 0);
    if (!Number.isFinite(repairCost) || repairCost < 0) throw new Error("The repair cost of a failure must be a dollar amount of zero or more");
    if (!Number.isFinite(perCustomer) || perCustomer < 0) throw new Error("The cost per customer affected must be a dollar amount of zero or more");
    failureCost = { repairCost, perCustomer };
  }

  await prisma.assetType.update({
    where: { id: assetType.id },
    data: {
      measures,
      sizeCostScale: sizeCostScale ?? Prisma.DbNull,
      failureCost: failureCost ?? Prisma.DbNull,
    },
  });
  return assetType.name;
}

/** The templates screen: every form, said in terms of the type it is for. */
export async function listInspectionTemplateDetails(
  organizationId: string
): Promise<Array<TemplateDetail & { assetTypeId: string; assetTypeName: string; assetTypeIsModelled: boolean }>> {
  const templates = await prisma.inspectionTemplate.findMany({
    where: { assetType: { organizationId }, componentTypeId: null },
    orderBy: [{ assetType: { name: "asc" } }, { name: "asc" }],
    include: {
      assetType: { select: { id: true, name: true, isModelled: true } },
      _count: { select: { fields: true, inspections: true } },
    },
  });

  return templates.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    isActive: t.isActive,
    fieldCount: t._count.fields,
    inspectionCount: t._count.inspections,
    assetTypeId: t.assetType.id,
    assetTypeName: t.assetType.name,
    assetTypeIsModelled: t.assetType.isModelled,
  }));
}

/**
 * A new inspection form for one asset type.
 *
 * It starts with no questions: the fields are edited under Administration →
 * Fields, and a form with nothing on it is a normal intermediate state rather
 * than an error.
 */
export async function createInspectionTemplate(
  organizationId: string,
  assetTypeId: string,
  input: { name: string; description: string | null }
) {
  if (!input.name.trim()) throw new Error("Template name is required");

  const assetType = await prisma.assetType.findFirst({
    where: { id: assetTypeId, organizationId },
    select: { id: true, name: true },
  });
  if (!assetType) throw new Error("Asset type not found");

  const clash = await prisma.inspectionTemplate.findFirst({
    where: { assetTypeId: assetType.id, name: input.name.trim() },
    select: { id: true },
  });
  if (clash) throw new Error(`${assetType.name} already has a template called "${input.name.trim()}"`);

  await prisma.inspectionTemplate.create({
    data: {
      assetTypeId: assetType.id,
      name: input.name.trim(),
      description: input.description?.trim() || null,
    },
  });
}

export async function getConfigurationSettings(organizationId: string): Promise<ConfigurationSettings> {
  const [assetTypes, templates, attributeCount] = await Promise.all([
    prisma.assetType.findMany({
      where: { organizationId },
      include: { _count: { select: { assets: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.inspectionTemplate.findMany({
      where: { assetType: { organizationId }, componentTypeId: null },
      include: { _count: { select: { fields: true, inspections: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.assetAttributeDefinition.count({ where: { assetType: { organizationId } } }),
  ]);

  return {
    assetTypes: assetTypes.map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      description: t.description,
      assetCount: t._count.assets,
    })),
    templates: templates.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      isActive: t.isActive,
      fieldCount: t._count.fields,
      inspectionCount: t._count.inspections,
    })),
    attributeCount,
  };
}

/** "line" or "point" — anything else is refused rather than stored. */
function parseGeometry(value: string | null | undefined): string | undefined {
  if (value == null || value === "") return undefined;
  if (value !== "line" && value !== "point") throw new Error("Choose whether this type's assets are lines or points");
  return value;
}

export async function updateAssetType(
  organizationId: string,
  id: string,
  input: { name: string; description: string | null; geometry?: string | null }
) {
  if (!input.name.trim()) throw new Error("Name is required");
  const existing = await prisma.assetType.findFirst({ where: { id, organizationId } });
  if (!existing) throw new Error("Asset type not found");

  // Lines and points are drawn by different map layers, so a type whose
  // assets are already placed keeps the kind they were placed as.
  const geometry = parseGeometry(input.geometry);
  if (geometry && geometry !== existing.geometry) {
    const placed = await prisma.$queryRaw<Array<{ n: number }>>`
      SELECT count(*)::int AS n FROM asset_locations l JOIN assets a ON a.id = l."assetId"
      WHERE a."assetTypeId" = ${existing.id}`;
    if ((placed[0]?.n ?? 0) > 0) {
      throw new Error(
        `${existing.name} already has ${placed[0].n} asset${placed[0].n === 1 ? "" : "s"} placed as ${existing.geometry}s, so it stays a ${existing.geometry} type`
      );
    }
  }

  // `code` stays immutable on purpose: imports, links (`/assets?type=…`) and
  // the SQL loaders find a type by it, so renaming it would detach them. The
  // display name is what the UI shows.
  await prisma.assetType.update({
    where: { id },
    data: {
      name: input.name.trim(),
      description: input.description?.trim() || null,
      ...(geometry ? { geometry } : {}),
    },
  });
}

export async function createAssetType(
  organizationId: string,
  input: { code: string; name: string; description: string | null; geometry?: string | null }
) {
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
  if (!code) throw new Error("Code is required");
  if (!input.name.trim()) throw new Error("Name is required");

  const clash = await prisma.assetType.findFirst({ where: { code, organizationId } });
  if (clash) throw new Error(`An asset type with code "${code}" already exists`);

  await prisma.assetType.create({
    data: {
      organizationId,
      code,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      geometry: parseGeometry(input.geometry) ?? "point",
    },
  });
}

export async function updateInspectionTemplate(
  organizationId: string,
  id: string,
  input: { name: string; description: string | null; isActive?: boolean }
) {
  if (!input.name.trim()) throw new Error("Template name is required");
  const existing = await prisma.inspectionTemplate.findFirst({
    where: { id, assetType: { organizationId } },
  });
  if (!existing) throw new Error("Inspection template not found");

  await prisma.inspectionTemplate.update({
    where: { id },
    data: {
      name: input.name.trim(),
      description: input.description?.trim() || null,
      ...(input.isActive === undefined ? {} : { isActive: input.isActive }),
    },
  });
}

// ---------------------------------------------------------------------------
// Failure types
// ---------------------------------------------------------------------------

export type FailureTypeRow = { id: string; code: string; label: string; eventCount: number };

export async function listFailureTypes(
  organizationId: string,
  assetTypeId?: string | null
): Promise<FailureTypeRow[]> {
  const types = await prisma.failureType.findMany({
    where: { assetType: modelledType(organizationId, assetTypeId) },
    include: { _count: { select: { events: true } } },
    orderBy: { label: "asc" },
  });
  return types.map((t) => ({ id: t.id, code: t.code, label: t.label, eventCount: t._count.events }));
}

export async function createFailureType(
  organizationId: string,
  input: { code: string; label: string; assetTypeId?: string | null }
) {
  const assetType = await requireAssetType(organizationId, input.assetTypeId);
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
  if (!code) throw new Error("Code is required");
  if (!input.label.trim()) throw new Error("Label is required");

  const clash = await prisma.failureType.findFirst({ where: { assetTypeId: assetType.id, code } });
  if (clash) throw new Error(`A failure type with code "${code}" already exists`);

  await prisma.failureType.create({
    data: { assetTypeId: assetType.id, code, label: input.label.trim() },
  });
}

export async function updateFailureType(organizationId: string, id: string, input: { label: string }) {
  if (!input.label.trim()) throw new Error("Label is required");
  const existing = await prisma.failureType.findFirst({
    where: { id, assetType: modelledType(organizationId) },
  });
  if (!existing) throw new Error("Failure type not found");

  // The code is what recorded events and any import file refer to, so only the
  // display label is editable once the type exists.
  await prisma.failureType.update({ where: { id }, data: { label: input.label.trim() } });
}

export async function deleteFailureType(organizationId: string, id: string) {
  const existing = await prisma.failureType.findFirst({
    where: { id, assetType: modelledType(organizationId) },
    include: { _count: { select: { events: true } } },
  });
  if (!existing) throw new Error("Failure type not found");

  if (existing._count.events > 0) {
    throw new Error(
      `"${existing.label}" has ${existing._count.events} recorded event(s) and cannot be deleted. ` +
        `Deleting it would leave those failures with no cause.`
    );
  }

  await prisma.failureType.delete({ where: { id } });
}

/**
 * Flip a deterioration model's active flag on its own, without going through
 * the whole curve form.
 *
 * Deactivating takes the model out of every forecast, work plan and scenario
 * run — getCurvesByAssetType only reads active models, so its material falls back
 * to the default curve rather than continuing to shape results invisibly.
 */
export async function setDeteriorationModelActive(organizationId: string, id: string, isActive: boolean) {
  const model = await prisma.deteriorationModel.findFirst({
    where: { id, assetType: { organizationId } },
  });
  if (!model) throw new Error("Deterioration model not found");
  await prisma.deteriorationModel.update({ where: { id }, data: { isActive } });
  return model.name;
}

/** Flip an inspection template's active flag on its own. Inactive templates are
 * not offered for new inspections; recorded ones keep their answers. */
export async function setInspectionTemplateActive(organizationId: string, id: string, isActive: boolean) {
  const template = await prisma.inspectionTemplate.findFirst({
    where: { id, assetType: { organizationId } },
  });
  if (!template) throw new Error("Inspection template not found");
  await prisma.inspectionTemplate.update({ where: { id }, data: { isActive } });
  return template.name;
}

// ---------------------------------------------------------------------------
// Markov model — state-transition matrix
// ---------------------------------------------------------------------------

export type MarkovConfig = {
  id: string;
  name: string;
  isActive: boolean;
  predictionCount: number;
  states: string[];
  /** Row i = from-state, column j = to-state. Each row sums to 1. */
  matrix: number[][];
};

function parseMatrix(value: unknown, size: number): number[][] | null {
  if (!Array.isArray(value) || value.length !== size) return null;
  const rows: number[][] = [];
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== size) return null;
    if (!row.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)) return null;
    rows.push(row as number[]);
  }
  return rows;
}

/**
 * The transition matrix the network forecast actually steps with.
 *
 * Falls back to the seeded matrix only when the stored one is missing or
 * malformed — a half-valid matrix would produce a forecast nobody could
 * explain, so it is rejected wholesale rather than patched.
 */
export async function getTransitionMatrix(organizationId: string, assetTypeId?: string | null): Promise<number[][]> {
  const model = await prisma.deteriorationModel.findFirst({
    where: { assetType: modelledType(organizationId, assetTypeId), modelType: "MARKOV", isActive: true },
    include: { parameters: true },
  });
  if (!model) return DEFAULT_TRANSITION_MATRIX;

  const stored = model.parameters.find((p) => p.key === "transitionMatrix")?.value;
  return parseMatrix(stored, DEFAULT_TRANSITION_MATRIX.length) ?? DEFAULT_TRANSITION_MATRIX;
}

export async function getMarkovConfig(
  organizationId: string,
  assetTypeId?: string | null
): Promise<MarkovConfig | null> {
  const model = await prisma.deteriorationModel.findFirst({
    where: { assetType: modelledType(organizationId, assetTypeId), modelType: "MARKOV" },
    include: { parameters: true, _count: { select: { predictions: true } } },
  });
  if (!model) return null;

  const storedStates = model.parameters.find((p) => p.key === "states")?.value;
  const states =
    Array.isArray(storedStates) && storedStates.every((s) => typeof s === "string")
      ? (storedStates as string[])
      : MARKOV_STATES;

  return {
    id: model.id,
    name: model.name,
    isActive: model.isActive,
    predictionCount: model._count.predictions,
    states,
    matrix:
      parseMatrix(model.parameters.find((p) => p.key === "transitionMatrix")?.value, states.length) ??
      DEFAULT_TRANSITION_MATRIX,
  };
}

export async function updateMarkovModel(
  organizationId: string,
  id: string,
  input: { name: string; matrix: number[][] }
) {
  if (!input.name.trim()) throw new Error("Model name is required");

  const model = await prisma.deteriorationModel.findFirst({
    where: { id, assetType: modelledType(organizationId), modelType: "MARKOV" },
    include: { parameters: true },
  });
  if (!model) throw new Error("Markov model not found");

  const size = input.matrix.length;
  for (const [i, row] of input.matrix.entries()) {
    if (row.length !== size) throw new Error("The matrix must be square");
    if (row.some((n) => !Number.isFinite(n) || n < 0)) {
      throw new Error("Every probability must be zero or greater");
    }
    // Each row is the full set of outcomes for a state, so it has to account
    // for all of them. Rows that do not sum to 1 leak or invent assets on every
    // step, and the forecast drifts for reasons no one can trace.
    const sum = row.reduce((s, n) => s + n, 0);
    if (Math.abs(sum - 1) > 0.005) {
      throw new Error(`Row ${i + 1} sums to ${sum.toFixed(3)} — each row must sum to 1`);
    }
  }

  const existing = model.parameters.find((p) => p.key === "transitionMatrix");
  await prisma.$transaction([
    prisma.deteriorationModel.update({ where: { id }, data: { name: input.name.trim() } }),
    existing
      ? prisma.deteriorationParameter.update({ where: { id: existing.id }, data: { value: input.matrix } })
      : prisma.deteriorationParameter.create({
          data: { modelId: id, key: "transitionMatrix", value: input.matrix },
        }),
  ]);
}
