import { isDeepStrictEqual } from "node:util";
import { identityKey, type IntegrationRecord, type RunScope } from "./contracts";
import { fieldErrors, mapRow, mappingProfile, type AssetSpec } from "./mapping";

type Kind = IntegrationRecord["kind"];
type Identity = Pick<IntegrationRecord, "kind" | "externalId" | "namespace">;
type Values = Readonly<Record<string, unknown>>;
type Target = {
  organizationId: string;
  id: string;
  version: string;
  kind: Kind;
  // Asset state includes assetCode and assetTypeCode. Event state stores
  // resolved owner IDs separately from the flattened mapped values.
  values: Values;
  assetIds?: string[];
  unavailable?: boolean;
};
type Link = Identity & RunScope & { targetId: string; lastApplied?: Values };
export type Snapshot = RunScope & {
  enabled: boolean;
  types: ReadonlyMap<string, AssetSpec>;
  inspectors: ReadonlySet<string>;
  targets: readonly Target[];
  links: readonly Link[];
};
type Change = { field: string; before: unknown; after: unknown; decision: "apply" | "preserve" | "review" };
type Item = {
  rowNumber: number;
  record?: IntegrationRecord;
  targetId?: string;
  targetVersion?: string;
  assetIds?: string[];
  action?: "CREATE" | "LINK" | "UPDATE" | "UNCHANGED";
  status: "VALID" | "INVALID" | "CONFLICT";
  issues: string[];
  changes: Change[];
};

function flatten(record: IntegrationRecord) {
  const fields = new Map<string, unknown>();
  for (const [key, value] of Object.entries(record)) {
    if (["externalId", "kind", "namespace", "assetTypeCode", "asset", "assets", "srid"].includes(key)) continue;
    if (key === "attributes" || key === "answers") {
      for (const [code, v] of Object.entries(value)) fields.set(key + "." + code, v);
    } else fields.set(key, value);
  }
  return fields;
}

function unavailable(target: Target) {
  return target.unavailable || (target.kind === "ASSET" &&
    ["REMOVED", "ABANDONED"].includes(String(target.values.status)));
}

function group<T>(items: readonly T[], key: (item: T) => string) {
  const index = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const bucket = index.get(k) ?? [];
    bucket.push(item);
    index.set(k, bucket);
  }
  return index;
}

const normalize = (code: unknown) => typeof code === "string" ? code.trim().toLowerCase() : "";

// The server supplies one authorized snapshot. No database work or file parsing
// belongs here. Reject mixed scopes before looking up a single record.
export function reconcile(snapshot: Snapshot, configuration: unknown, rows: readonly { rowNumber: number; data: Values }[]) {
  const profile = mappingProfile.parse(configuration);
  const { organizationId, sourceId, targets, links, types } = snapshot;
  if (!snapshot.enabled || !organizationId || !sourceId ||
    targets.some(t => t.organizationId !== organizationId) ||
    links.some(l => l.organizationId !== organizationId || l.sourceId !== sourceId)) {
    throw new Error("Disabled or inconsistent integration scope");
  }
  if (rows.some(r => !Number.isSafeInteger(r.rowNumber) || r.rowNumber < 1) ||
    new Set(rows.map(r => r.rowNumber)).size !== rows.length) throw new Error("Invalid source row numbers");

  const policies = new Map(profile.rules.map(r => [r.target, r.ownership]));
  const identities = group(links, link => identityKey(snapshot, link));
  const existing = group(targets, t => JSON.stringify([t.kind, t.id]));
  const assets = targets.filter(t => t.kind === "ASSET");
  const codes = group(assets, t => normalize(t.values.assetCode));
  const mapped = rows.map(row => ({ ...mapRow(profile, row.data), rowNumber: row.rowNumber }));
  const ids = group(mapped, m => String(m.externalId));
  const incomingCodes = group(mapped, m => normalize(m.assetCode));
  function match(identity: Identity) {
    const matches = identities.get(identityKey(snapshot, identity));
    if (!matches) return;
    const link = matches[0];
    const found = existing.get(JSON.stringify([identity.kind, link.targetId]));
    if (matches.length !== 1 || found?.length !== 1 || unavailable(found[0])) return null;
    return { target: found[0], last: link.lastApplied };
  }

  const items = mapped.map(({ record, rowNumber, errors, externalId, assetCode }): Item => {
    const item: Item = { rowNumber, record, issues: [...errors], changes: [], status: "INVALID" };
    const conflict = (message: string) => {
      item.issues.push(message);
      item.status = "CONFLICT";
      return item;
    };
    if (typeof externalId === "string") {
      if (ids.get(externalId)!.length > 1) item.issues.push("Repeated external identifier");
      if (Buffer.byteLength(organizationId + sourceId + profile.namespace + externalId) > 2400)
        item.issues.push("External identity exceeds storage limit");
    }
    if (profile.kind === "ASSET" && normalize(assetCode) && incomingCodes.get(normalize(assetCode))!.length > 1)
      item.issues.push("Repeated asset code");
    if (!record || item.issues.length) return item;

    const linked = match(record);
    if (linked === null) return conflict("Ambiguous or unavailable target");
    let target = linked?.target;
    if (record.kind === "ASSET") {
      const spec = types.get(record.assetTypeCode);
      if (!spec) return conflict("Unknown asset type");
      const candidates = codes.get(normalize(record.assetCode)) ?? [];
      if (candidates.length > 1 || (target && candidates.some(c => c.id !== target?.id)))
        return conflict("Asset code matches another record");
      target ??= candidates[0];
      if (target && (unavailable(target) || target.values.assetTypeCode !== record.assetTypeCode))
        return conflict("Unavailable asset or different asset type");
      item.issues.push(...fieldErrors(record.attributes, spec.attributes, !target));
    } else {
      const refs = record.kind === "MAINTENANCE" ? record.assets : [record.asset];
      const owners: string[] = [];
      for (const ref of refs) {
        const owner = match({ ...ref, kind: "ASSET" })?.target;
        if (!types.has(ref.assetTypeCode) || !owner || owner.values.assetTypeCode !== ref.assetTypeCode)
          return conflict("Missing or inconsistent asset reference");
        owners.push(owner.id);
      }
      item.assetIds = owners.sort();
      if (new Set(owners).size !== owners.length ||
        (target && !isDeepStrictEqual(owners, target.assetIds?.slice().sort())))
        return conflict("Asset ownership mismatch");
      const spec = types.get(refs[0].assetTypeCode)!;
      if (record.kind === "INSPECTION") {
        const template = spec.templates?.get(record.templateCode);
        if (!template || !snapshot.inspectors.has(record.inspectorRef)) return conflict("Unknown template or inspector");
        item.issues.push(...fieldErrors(record.answers, template, true));
      }
      if (record.kind === "FAILURE" && !spec.failureTypes?.has(record.failureTypeCode))
        item.issues.push("Unknown failure type");
      if (record.kind === "GEOMETRY") {
        if (spec.geometry !== record.geometry.type) item.issues.push("Geometry does not match the asset type");
        // There is only one AssetLocation per asset, even across GIS sources.
        const locations = existing.get(JSON.stringify(["GEOMETRY", owners[0]]));
        if (target && target.id !== owners[0]) return conflict("Geometry owner mismatch");
        if (!target && locations) {
          if (locations.length !== 1 || unavailable(locations[0])) return conflict("Inconsistent geometry");
          target = locations[0];
        }
      }
    }
    if (item.issues.length) return item;
    item.targetId = target?.id;
    item.targetVersion = target?.version;
    if (target && profile.mode === "create") return conflict("Create only");
    if (!target && profile.mode === "update") return conflict("Update only");
    for (const [field, after] of flatten(record)) {
      const before = target?.values[field];
      if (isDeepStrictEqual(before, after)) continue;
      const policy = policies.get(field);
      const drift = linked?.last && Object.hasOwn(linked.last, field) && !isDeepStrictEqual(linked.last[field], before);
      const empty = before == null || before === "";
      let decision: Change["decision"] = "review";
      if (policy === "local" || (policy === "fill" && !empty)) decision = "preserve";
      else if (!drift && (policy === "external" || policy === "fill")) decision = "apply";
      if (field === "status" && decision !== "preserve") decision = "review";
      item.changes.push({ field, before: before ?? null, after, decision });
    }
    item.action = !target ? "CREATE" : !linked ? "LINK"
      : item.changes.some(c => c.decision !== "preserve") ? "UPDATE" : "UNCHANGED";
    if (item.action === "LINK") return conflict("Confirm the proposed link");
    if (item.changes.some(c => c.decision === "review")) return conflict("Review field differences");
    item.status = "VALID";
    return item;
  });

  // Two aliases for one target must never make the final value order-dependent.
  const byTarget = group(items, i => profile.kind === "GEOMETRY" ? i.assetIds?.[0] ?? "" : i.targetId ?? "");
  byTarget.delete("");
  for (const bucket of byTarget.values()) {
    if (bucket.length > 1) for (const item of bucket) {
      item.status = "CONFLICT";
      item.issues.push("Multiple rows target the same record");
    }
  }
  const counts = { VALID: 0, INVALID: 0, CONFLICT: 0 };
  for (const item of items) counts[item.status]++;
  return { items, counts, blocked: !items.length || profile.mode === "validate" || counts.VALID !== items.length };
}
