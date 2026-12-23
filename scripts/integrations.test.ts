// Synthetic records only. Run with npm run qa:integrations, without a database.
import { readBatch, parseShape, amount, instant, flag, lengthInUnits } from "../src/domain/integrations/history";
import assert from "node:assert/strict";
import test from "node:test";
import { readCsv, csvSettings, destinations } from "../src/domain/integrations/csv";
import { profileConfig, previewInput, transition, readJson } from "../src/domain/integrations/workflow";
import { reconcile, type Snapshot } from "../src/domain/integrations/reconciliation";
import type { AssetSpec, FieldSpec } from "../src/domain/integrations/mapping";
import { sourceChange } from "../src/domain/integrations/sources";
import { duplicateRows, identityKey, integrationRecord, type IntegrationRecord } from "../src/domain/integrations/contracts";

const scope = { organizationId: "demo", sourceId: "gis" };
const main = { namespace: "mains", externalId: "0001", assetTypeCode: "MAIN" };
const pole = { namespace: "poles", externalId: "0001", assetTypeCode: "POLE" };
const fixtures = [
  { kind: "ASSET", ...main, assetCode: "M-1", attributes: { LENGTH: 310, MATERIAL: "PVC" } },
  { kind: "ASSET", ...pole, assetCode: "P-1", attributes: { HEIGHT: 40 } },
  { kind: "GEOMETRY", namespace: main.namespace, externalId: main.externalId, asset: main, srid: 4326,
    geometry: { type: "LineString", coordinates: [[-97, 38], [-97, 38.001]] } },
  { kind: "GEOMETRY", namespace: "poles", externalId: "0001", asset: pole, srid: 4326,
    geometry: { type: "Point", coordinates: [-97, 38] } },
  { kind: "INSPECTION", namespace: "visits", externalId: "I1", asset: pole,
    inspectedAt: "2025-01-02", inspectorRef: "team-2", templateCode: "pole", inspectionType: "Routine",
    answers: { DECAY: 0, FOLLOW_UP: false } },
  { kind: "FAILURE", namespace: "events", externalId: "F1", asset: main,
    occurredAt: "2025-01-01T20:00:00Z", severity: "Minor", failureTypeCode: "LEAK", repairCost: 0 },
  { kind: "MAINTENANCE", namespace: "orders", externalId: "W1", completedAt: "2025-01-03",
    activity: "Patrol", assets: [pole, { ...pole, externalId: "0002" }], totalCost: 80 },
] satisfies [IntegrationRecord, ...IntegrationRecord[]];


test("water and power records preserve IDs, zero and false through serialization", () => {
  assert.deepEqual(integrationRecord.array().parse(JSON.parse(JSON.stringify(fixtures))), fixtures);
  assert.deepEqual(duplicateRows(scope, fixtures), []);
});

test("identity is scoped and independent of mutable fields", () => {
  const row = fixtures[0];
  const key = identityKey(scope, row);
  assert.notEqual(key, identityKey({ ...scope, organizationId: "other" }, row));
  assert.notEqual(key, identityKey({ ...scope, sourceId: "other" }, row));
  assert.notEqual(key, identityKey(scope, { ...row, externalId: "1" }));
  assert.deepEqual(duplicateRows(scope, [...fixtures, { ...row, assetCode: "renamed" }, fixtures[4]]),
    [[1, 8], [5, 9]]);
});

test("reject scope injection, derived inputs, malformed identities and unsafe attributes", () => {
  for (const patch of [{ organizationId: "other" }, { sourceId: "other" }, { risk: 5 },
    { externalId: 1 }, { externalId: " " }, { attributes: { constructor: "bad" } },
    { attributes: { LENGTH: Infinity } }]) {
    assert.equal(integrationRecord.safeParse({ ...fixtures[0], ...patch }).success, false);
  }
});

test("reject projected, invalid or collapsed paths", () => {
  for (const coordinates of [[[0, 91], [0, 1]], [[1, 2], [1, 2]], [[181, 0]], []]) {
    assert.equal(integrationRecord.safeParse({ ...fixtures[2], geometry: { type: "LineString", coordinates } }).success, false);
  }
  assert.equal(integrationRecord.safeParse({ ...fixtures[3], srid: 3857 }).success, false);
});

test("reject invalid historical events and repeated work order assets", () => {
  for (const row of [
    { ...fixtures[4], inspectedAt: "2025-02-29" }, { ...fixtures[4], answers: {} },
    { ...fixtures[4], inspectorRef: "" }, { ...fixtures[5], repairCost: -1 },
    { ...fixtures[6], assets: [pole, pole] }, { ...fixtures[6], resetCondition: true },
  ]) assert.equal(integrationRecord.safeParse(row).success, false);
});

test("sources accept known systems and discard client-supplied ownership and activation", () => {
  const input = { action: "create", systemType: "ARCGIS", name: " Region 1 " };
  assert.deepEqual(sourceChange.parse({ ...input, organizationId: "other", enabled: true }),
    { ...input, name: "Region 1" });
  for (const patch of [{ name: "   " }, { name: "https://example.invalid" }, { name: "x".repeat(161) },
    { systemType: "unknown" }, { action: "delete" }]) {
    assert.equal(sourceChange.safeParse({ ...input, ...patch }).success, false);
  }
});

test("source edits require a version and keep the original system", () => {
  for (const id of ["cl12345678901234567890123", "46dbf294-3483-4731-8100-b45683abdb17"]) {
    const input = { id, action: "rename", name: "West" };
    assert.equal(sourceChange.safeParse(input).success, false);
    const edit = { ...input, version: "2026-01-01T00:00:00.000Z" };
    assert.deepEqual(sourceChange.parse({ ...edit, systemType: "FILE", enabled: true }), edit);
  }
});

const context: Snapshot = {
  ...scope, enabled: true, inspectors: new Set(["team-2"]),
  types: new Map<string, AssetSpec>([
    ["MAIN", {
      geometry: "LineString", failureTypes: new Set(["LEAK"]),
      attributes: new Map([["LENGTH", { type: "NUMBER", min: 0, required: true }],
        ["MATERIAL", { type: "ENUM", options: ["PVC", "Steel"] }]]),
    }],
    ["POLE", {
      geometry: "Point", attributes: new Map([["HEIGHT", { type: "NUMBER" }]]),
      templates: new Map([["pole", new Map<string, FieldSpec>([
        ["DECAY", { type: "NUMBER", required: true, min: 0, max: 10 }],
        ["FOLLOW_UP", { type: "BOOLEAN" }],
      ])]]),
    }],
  ]),
  targets: [main, pole, { ...pole, externalId: "0002" }].map((ref, index) => ({
    organizationId: scope.organizationId, id: String(index), version: "v1", kind: "ASSET",
    values: { assetTypeCode: ref.assetTypeCode, assetCode: ["M-1", "P-1", "P-2"][index],
      "attributes.LENGTH": 310, "attributes.MATERIAL": "PVC" },
  })),
  links: [main, pole, { ...pole, externalId: "0002" }].map((ref, index) => ({
    ...scope, ...ref, kind: "ASSET", targetId: String(index), lastApplied: { "attributes.LENGTH": 310 },
  })),
};

const profile = {
  kind: "ASSET", namespace: "mains", mode: "both",
  rules: [
    { target: "externalId", input: "ID" },
    { target: "assetCode", input: "Code" },
    { target: "assetTypeCode", constant: "MAIN" },
    { target: "attributes.LENGTH", input: "Size", conversion: "number", multiplier: 10 },
    { target: "attributes.MATERIAL", input: "Mat", lookup: [{ from: "P", to: "PVC" }] },
    { target: "installationDate", input: "Date", conversion: "dmy" },
  ].map(r => ({ ...r, ownership: "external" })),
};
const original = { ID: "0001", Code: "M-1", Size: "31", Mat: "P", Date: "" };
const row = (patch = {}, rowNumber = 2) => ({ rowNumber, data: { ...original, ...patch } });

test("mapped repeats are unchanged, while explicit conversions produce traceable differences", () => {
  const [repeat, created] = reconcile(context, profile, [
    row(), row({ ID: "0003", Code: "M-3", Size: "0", Date: "31/12/2020" }, 8),
  ]).items;
  assert.equal(repeat.action, "UNCHANGED");
  assert.equal(created.action, "CREATE");
  assert.equal(created.rowNumber, 8);
  assert.equal(created.changes.find(c => c.field === "installationDate")?.after, "2020-12-31");
  assert.equal(created.changes.find(c => c.field === "attributes.LENGTH")?.after, 0);
  assert.equal(reconcile(context, { ...profile, mode: "validate" }, [row()]).blocked, true);
});

test("duplicates include malformed siblings and case-insensitive code collisions", () => {
  const result = reconcile(context, profile, [row(), row({ Code: "other", Mat: "?" }, 3),
    row({ Code: "m-1", ID: "other" }, 4)]);
  assert.equal(result.counts.INVALID, 3);
  assert.equal(result.blocked, true);
  for (const patch of [{ Size: "-1" }, { Date: "31/02/2024" }, { Mat: "X" }, { ID: 1 }])
    assert.equal(reconcile(context, profile, [row(patch)]).counts.INVALID, 1);
});

test("reconciliation preserves local fields, reviews drift and never assigns a code match silently", () => {
  const incoming = [row({ Size: 40 })];
  const change = reconcile(context, profile, incoming).items[0];
  assert.equal(change.action, "UPDATE");
  assert.deepEqual(change.changes, [{ field: "attributes.LENGTH", before: 310, after: 400, decision: "apply" }]);
  for (const ownership of ["local", "fill", "review"]) {
    const rules = profile.rules.map(rule => ({ ...rule, ownership }));
    const result = reconcile(context, { ...profile, rules }, incoming);
    assert.equal(result.blocked, ownership === "review");
    assert.equal(result.items[0].changes[0].decision, ownership === "review" ? "review" : "preserve");
  }
  const links = context.links.map(l => ({ ...l, lastApplied: { "attributes.LENGTH": 305 } }));
  assert.equal(reconcile({ ...context, links }, profile, incoming).counts.CONFLICT, 1);
  const link = reconcile({ ...context, links: [] }, profile, incoming);
  assert.equal(link.items[0].action, "LINK");
  assert.equal(link.blocked, true);
  assert.equal(reconcile(context, profile, [row({ Code: "P-1" })]).counts.CONFLICT, 1);
});

test("reject mixed organizations, sources, disabled sources and protected destinations", () => {
  for (const patch of [{ enabled: false }, { sourceId: "other" }, { organizationId: "other" }])
    assert.throws(() => reconcile({ ...context, ...patch }, profile, [row()]));
  for (const target of ["organizationId", "risk", "attributes.RISK", "condition", "scenarioId"]) {
    const rules = [...profile.rules, { target, constant: 1 }];
    assert.equal(reconcile(context, { ...profile, rules }, [row()]).blocked, true);
  }
});

test("geometry, inspections, failures and maintenance require linked owners and configured metadata", () => {
  for (const fixture of fixtures.slice(2)) {
    const data = Object.fromEntries(Object.entries(fixture).flatMap(([key, value]) => {
      if (["kind", "namespace"].includes(key)) return [];
      if (["answers", "asset"].includes(key)) return Object.entries(value).map(([k, v]) => [key + "." + k, v]);
      return [[key, value]];
    }));
    const rules = Object.keys(data).map(input => ({ input, target: input, ownership: "external" }));
    const config = { kind: fixture.kind, namespace: fixture.namespace, rules, mode: "both" };
    const rows = [{ rowNumber: 1, data }];
    const result = reconcile(context, config, rows);
    assert.equal(result.blocked, false, JSON.stringify(result.items[0].issues));
    assert.equal(reconcile({ ...context, links: [] }, config, rows).blocked, true);
    if (fixture.kind === "INSPECTION") {
      assert.equal(reconcile({ ...context, inspectors: new Set() }, config, rows).blocked, true);
    }
  }
});

test("composite identities preserve site boundaries and reject missing parts", () => {
  const rules = [{ target: "externalId", parts: ["Site", "ID"] }, ...profile.rules.slice(1)];
  const result = reconcile(context, { ...profile, rules }, [
    row({ Site: "x:y", ID: "z", Code: "1" }),
    row({ Site: "x", ID: "y:z", Code: "2" }, 3),
    row({ Site: "", ID: "z", Code: "3" }, 4),
  ]);
  assert.deepEqual(result.counts, { VALID: 2, INVALID: 1, CONFLICT: 0 });
  assert.notEqual(result.items[0].record?.externalId, result.items[1].record?.externalId);
});

test("existing geometry requires approval for a new link and aliases cannot race", () => {
  const data = { id: "g", owner: "0001", geometry: { type: "Point", coordinates: [1, 2] } };
  const config = {
    kind: "GEOMETRY", namespace: "map", mode: "both",
    rules: [
      { input: "id", target: "externalId" }, { input: "owner", target: "asset.externalId" },
      { constant: "poles", target: "asset.namespace" }, { constant: "POLE", target: "asset.assetTypeCode" },
      { constant: 4326, target: "srid" }, { input: "geometry", target: "geometry", ownership: "external" },
    ],
  };
  const rows = [{ rowNumber: 2, data }];
  const location = { ...context.targets[1], kind: "GEOMETRY" as const, assetIds: ["1"], values: {} };
  const result = reconcile({ ...context, targets: [...context.targets, location] }, config, rows);
  assert.equal(result.items[0].action, "LINK");
  assert.equal(result.blocked, true);
  const aliases = reconcile(context, config, [...rows, { rowNumber: 4, data: { ...data, id: "g2" } }]);
  assert.equal(aliases.counts.CONFLICT, 2);
});

test("mode restrictions, retired targets and required attributes block unsafe proposals", () => {
  const fresh = row({ ID: "3", Code: "M-3" });
  assert.equal(reconcile(context, { ...profile, mode: "update" }, [fresh]).blocked, true);
  assert.equal(reconcile(context, { ...profile, mode: "create" }, [row()]).blocked, true);
  const targets = context.targets.map(t => ({ ...t, unavailable: true }));
  assert.equal(reconcile({ ...context, targets }, profile, [row()]).blocked, true);
  assert.equal(reconcile(context, profile, [row({ ID: "3", Code: "M-3", Size: "" })]).blocked, true);
  assert.equal(reconcile(context, profile, [row({ Size: "" })]).items[0].action, "UNCHANGED");
  assert.throws(() => reconcile(context, { ...profile, rules: [...profile.rules, profile.rules[0]] }, [row()]));
});

test("dry runs require approval, reject stale transitions and allow cancellation", () => {
  assert.equal(transition("REVIEW", "approve", false), "APPROVED");
  assert.equal(transition("APPROVED", "verify", false), "COMPLETED");
  for (const status of ["BLOCKED", "APPROVED", "COMPLETED", "CANCELLED", "FAILED"])
    assert.throws(() => transition(status, "approve", false));
  for (const status of ["BLOCKED", "REVIEW", "COMPLETED", "CANCELLED", "FAILED"])
    assert.throws(() => transition(status, "verify", false));
  assert.throws(() => transition("APPROVED", "verify", true));
  assert.throws(() => transition("REVIEW", "approve", true));
  assert.equal(transition("BLOCKED", "cancel", true), "CANCELLED");
  assert.throws(() => transition("COMPLETED", "cancel", false));
});

test("dry run bounds count UTF-8 bytes and require a mapped identity", () => {
  assert.throws(() => readJson('"é"', 3));
  assert.throws(() => readJson("[", 1));
  assert.equal(previewInput.safeParse(Array(100).fill({})).success, true);
  for (const bad of [null, [], Array(101).fill({}), [1], [["x"]]])
    assert.equal(previewInput.safeParse(bad).success, false);
  assert.equal(profileConfig.safeParse(profile).success, true);
  assert.equal(profileConfig.safeParse({ ...profile, rules: profile.rules.slice(1) }).success, false);
});

test("CSV preserves text identifiers, BOM, quoted delimiters and multiline values", () => {
  const file = readCsv('\uFEFFID, Label ,Description\r\n0007,"Station, East","Line 1\r\nLine 2"\r\n');
  assert.deepEqual(file.headers, ["ID", "Label", "Description"]);
  assert.deepEqual(file.rows, [{ ID: "0007", Label: "Station, East", Description: "Line 1\r\nLine 2" }]);
});

test("CSV rejects ambiguous headers, ragged records, broken quotes and oversized batches", () => {
  for (const text of ["", "id", "id,\nx,y", "id,ID\n1,2", "id,code\nx", 'id\n"abc', "id\n\0", "constructor\n1",
    "id\n" + "1\n".repeat(101), "id\n" + "x".repeat(512000)]) assert.throws(() => readCsv(text));
  assert.equal(readCsv("id\n" + "1\n".repeat(100)).rows.length, 100);
});

test("CSV settings restrict ownership and derive typed destinations from metadata", () => {
  const config = { format: "asset-csv-v1", namespace: "A", typeId: "m", mode: "update",
    externalId: "ID", assetCode: "Code", fields: [{ input: "Crew", target: "department", policy: "fill" }] };
  assert.equal(csvSettings.safeParse(config).success, true);
  assert.equal(csvSettings.safeParse({ ...config, organizationId: "other" }).success, false);
  assert.equal(csvSettings.safeParse({ ...config, fields: [...config.fields, ...config.fields] }).success, false);
  const list = destinations([{ code: "HEIGHT", label: "Height", dataType: "NUMBER", isRequired: true, unit: "ft" }]);
  assert.deepEqual(list.at(-1), { target: "attributes.HEIGHT", label: "Height (ft)", conversion: "number", required: true });
  assert.equal(list.some(f => ["status", "condition", "risk"].includes(f.target)), false);
});

test("GIS preserves text IDs, rejects CRS overrides and invalid coordinates", () => {
  const feature = { type: "Feature", properties: { asset: "001", numeric: 42 },
    geometry: { type: "Point", coordinates: [-97, 32] } };
  const batch = { type: "FeatureCollection", features: [feature] };
  const file = readBatch("GEOMETRY", JSON.stringify(batch));
  assert.deepEqual(file.headers, ["asset"]);
  assert.equal(file.rows[0].fields.asset, "001");
  assert.deepEqual(parseShape(file.rows[0].shape), feature.geometry);
  assert.throws(() => readBatch("GEOMETRY", JSON.stringify({ ...batch, crs: {} })));
  assert.throws(() => parseShape({ type: "Point", coordinates: [181, 32] }));
  assert.throws(() => readBatch("GEOMETRY", JSON.stringify({ ...batch, features: Array(101).fill(feature) })));
});

test("line measurements convert only recognized units", () => {
  assert.equal(lengthInUnits(30.48, "ft"), 100);
  assert.equal(lengthInUnits(1609.344, "mi"), 1);
  assert.equal(lengthInUnits(2, "unknown"), null);
});

test("history preserves zero, multiple references and explicit time zones", () => {
  const row = readBatch("MAINTENANCE", "externalId,asset,totalCost\n001,01|02,0").rows[0];
  assert.equal(row.fields.asset, "01|02");
  assert.equal(amount(row.fields.totalCost, true), 0);
  assert.equal(amount(""), null);
  assert.equal(flag("no"), false);
  assert.throws(() => flag("maybe"));
  assert.throws(() => amount("5.129", true));
  assert.throws(() => amount("-1"));
  assert.equal(instant("2024-03-02T03:00:00+03:00"), "2024-03-02T00:00:00.000Z");
  assert.throws(() => instant("2024-03-02T03:00:00"));
  assert.throws(() => instant("2025-02-29"));
});
