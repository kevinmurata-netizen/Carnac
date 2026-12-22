// Synthetic records only. Run with npm run qa:integrations, without a database.
import assert from "node:assert/strict";
import test from "node:test";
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
