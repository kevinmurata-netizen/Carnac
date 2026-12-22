# Inbound utility records

Phase 0.1 provides [normalized record schemas](../src/domain/integrations/contracts.ts)
and [synthetic fixtures](../scripts/integrations.test.ts). Run `npm run qa:integrations`
without credentials or a database. No routes, tables or connectors use these
contracts yet. Everything below concerning persistence and execution is proposed.

## Boundary between adapters and the application

A server-authorized run selects one organization, source instance, immutable
profile version and record kind. File adapters first enforce size and row limits,
map approved columns, convert units and codes, and omit blanks. Preserve zero
and false. Reject ambiguous dates and unknown coordinate systems. Treat date-only
observations as calendar dates and require offsets on timestamps. Keep original
file row numbers alongside normalized rows for reporting.

Parse each mapped record with integrationRecord. Reject unknown top-level keys.
Dynamic attributes and answers still need a server-side allowlist against the
organization's asset type or template, including types, units and required fields.
Never spread uploaded keys into Prisma writes. No executable mapping expressions.

| Kind | Resolution and further checks before approval |
| --- | --- |
| ASSET | Resolve type by configured code. Check asset code across all types, including soft-deleted rows. Review lifecycle changes. |
| GEOMETRY | Resolve asset, verify point or connected line against its type. Supply WGS84 longitude first. Compare calculated and recorded length without silently replacing engineering values. |
| INSPECTION | Map inspector, template and questions explicitly. Apply existing scoring exactly once with the inspection date. |
| FAILURE | Require an event ID and a type belonging to the referenced asset's type. Allow multiple events on one date. |
| MAINTENANCE | One completed activity with distinct asset references. Count cost once. Use a stable work order plus activity key where needed. Never reset condition or complete planned projects. |

## Identity and reconciliation

Use the tuple (organization, source instance, kind, namespace, external ID).
The namespace identifies a layer or site. Preserve case and leading zeros.
Reference assets in the same source using their ASSET identity and verify type.
For EAM records about GIS assets, approve an EAM alias to the same internal
asset first. Never guess from proximity. A unique code match proposes a link
for review. Missing, ambiguous, retired or inconsistent targets block updates.
Absence from a file never deletes or retires an asset.

Run duplicateRows across the whole normalized input before batching. Its
one-based positions refer to that input, so translate them back to file rows.
Block every duplicate. Enforce the same uniqueness in storage across retries.

Compare the incoming mapped value, current value and last applied value.
Equal current and incoming values require no write. Preserve unmapped, blank
and locally owned values. Fill missing fields only under that policy. Require
review by default and whenever a previously synchronized field changed locally.
Only an explicitly authorized source may propose automatic replacement.
Protect derived results even if an adapter requests them.

## Persistence review for Phase 0.2

Add five empty tables with organization-scoped keys and relationships.

- IntegrationSource identifies a system instance. Store no secrets.
- IntegrationProfile stores immutable mapping versions per source.
- IntegrationExternalId enforces the tuple above and a single typed target.
  Geometry targets the asset. Add maintenance targets with the future history
  migration. Keep last-applied mapped values for comparison.
- IntegrationRun pins the profile version, actor, approvals, counts and status.
- IntegrationRunItem holds source position, identity, proposed changes, errors,
  target version and outcome. Expire staged data separately from audit metadata.

Before migration approval, review tenant constraints for tables scoped through
assets, key lengths and collation, retention, and access from SQL, reports and AI.
Show migration SQL before applying even locally. Both products need owner-run
migrations before merge.

## Execution and verification

Phase 0.3 adds administrator configuration. Phase 0.4 prepares previews.
Phase 0.5 adds approval, execution and recovery controls. Phase 1 connects
file adapters and record writers. Existing Data Import remains independent.

Stage and validate without changing operational data. Block approval on errors
or unresolved conflicts. On commit recheck permissions, organization, enabled
source, profile and target versions. Claim runs atomically. Commit bounded batches
with target writes, geometry or scores, identities and outcomes in one transaction.
Resume only pending work. Reconcile counts before marking complete. Report stale
risk inputs and leave risk recomputation and scenario reruns to the administrator.

Before enabling writes, test both products on disposable local databases.
Replay identical and reordered imports, race concurrent updates, interrupt a batch,
reject cross-organization references and verify history is recorded once.
Compare unchanged scenario, treatment, risk and deterioration outputs against
pre-import baselines and confirm saved plans survive changed inputs.
