# Inbound utility records

Phase 0.1 provides [normalized record schemas](../src/domain/integrations/contracts.ts)
and [synthetic fixtures](../scripts/integrations.test.ts). Run `npm run qa:integrations`
without credentials or a database. Phase 0.2 defines storage only. Phase 0.3 uses only the source registry.
Phase 0.5 supports dry runs. Phase 1A adds CSV inventory writes.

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

## Phase 0.2 storage

The [migration](../prisma/migrations/20261222120000_integration_foundation/migration.sql) adds five empty tables with organization-scoped keys and relationships.

- IntegrationSource identifies a system instance. Store no secrets.
- IntegrationProfile stores immutable mapping versions per source.
- IntegrationExternalId enforces the tuple above and a single typed target.
  Geometry targets the asset. Add maintenance targets with the future history
  migration. Keep last-applied mapped values for comparison.
- IntegrationRun pins the profile version, actor, approvals, counts and status.
- IntegrationRunItem holds source position, identity, proposed changes, errors,
  target version and outcome. Expire staged data separately from audit metadata.

Composite foreign keys enforce the chain from organization to source, profile,
run and row. Three additional unique indexes on assets, inspections and failures
let links verify both the organization and the event owner. Linked records
cannot be hard deleted or reassigned without resolving links. Profile revisions
reject edits and deletion. Use a fresh disposable database for fixtures with
integration data because the destructive local seed cannot clear these links.

Use a deterministic, case-sensitive database collation. Before staging, reject
identities over 2400 UTF-8 bytes combined across organization ID, source ID,
namespace and external ID. This protects the PostgreSQL B-tree index. Mapping
and audit JSON still require application validation and redaction. Actor IDs
are historical strings. Future handlers must derive them from authenticated
sessions and authorize every lookup. Expired row details are hidden and scrubbed on subsequent staging.
Keep these tables outside SQL console, report and AI allowlists.

After approval test fresh application and replay in a disposable PostGIS database.
Check disabled defaults, duplicate identity rejection, cross-organization and
wrong-asset targets, profile edits, negative row numbers and unapproved execution.
Confirm a second source can map the same asset and existing import fixtures pass.
Show migration SQL before applying even locally. Both products need owner-run
migrations before merge.

## Execution and verification

Phase 0.3 provides administrator-only source registration, renaming and status changes. System types stay fixed. New sources start disabled and no credentials are needed. Phase 0.4 prepares previews.
Phase 0.5 adds approval, execution and recovery controls. Phase 1 connects
file adapters and record writers. Existing Data Import remains independent.

For Phase 1, stage and validate without changing operational data. Block approval on errors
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

## Phase 0.4 preview engine

Call `reconcile(snapshot, profile.mapping, rows)` in
[src/domain/integrations/reconciliation.ts](../src/domain/integrations/reconciliation.ts)
on the server. This pure function has no database or network dependency.
Phase 0.5 loads the authorized profile version, verifies its source and kind,
and assembles a candidate snapshot from trusted records. Never accept a snapshot
or ownership rules from a browser submission. The function rejects inconsistent
scopes and malformed profile structures before returning a preview.

- Include all matching codes, retired and deleted assets, existing locations,
  event owners, current versions, active inspector references and allowed
  definitions. Mark unavailable targets explicitly. Geometry targets use the
  asset ID. Supply links only from the run source. Target values and the
  last-applied snapshot use flattened destination names in the same units.
- Supply one whole file as rows with distinct positive rowNumber and data.
  A rule reads a named input, a scalar constant or ordered string parts for
  a composite external ID. A lookup runs before conversion. Use number with a
  positive multiplier for units, boolean for true/false or 1/0, or isoDate,
  mdy or dmy for calendar dates. Missing and blank cells leave values alone.
- A profile defaults to validate mode and review ownership. Other modes are
  create, update and both. Ownership options are external, local, fill,
  review and ignore. Lifecycle changes and first links require review.
  A field marked preserve stays local even if present in the normalized row.

Example profile for an inventory with lengths stored in metres and exported
in kilometres, using the configured attribute code LENGTH.

```json
{
  "kind": "ASSET",
  "namespace": "district-1",
  "mode": "both",
  "rules": [
    { "target": "externalId", "parts": ["SITE", "ID"] },
    { "target": "assetTypeCode", "constant": "CONDUCTOR" },
    { "target": "assetCode", "input": "FACILITY" },
    { "target": "attributes.LENGTH", "input": "KM", "conversion": "number", "multiplier": 1000, "ownership": "fill" }
  ]
}
```

A preview reports original row positions, candidate targets, field decisions
and issue counts. Empty files, validation-only runs, errors or conflicts block
the batch. A clear preview still requires approval. The normalized record is
evidence for review. Only approved changes may be written, after rechecking
versions, permissions, required fields and references in the future writer.
Maintenance proposals remain previews until the history schema exists.

## Phase 0.5 dry runs

Open Settings → Administration → Integrations as an administrator. Enable a
source, then open **Profiles & dry runs**. The editor accepts JSON mapping
profiles. Choose New profile, verify the example asset type code and add rules
for any required attributes. Save under a descriptive name. Saving again under
the same source and name creates a new immutable version.

Paste a JSON array such as `[{"ID":"001","Code":"A-1"}]` with the starter
mapping. Use synthetic data and omit credentials. Limits are 32 KiB per profile,
128,000 bytes and 100 rows per input and 1,000,000 bytes per generated preview.
The array position is the row number, starting at one. The sample input uses
the saved profile version. Numeric IDs must be supplied as strings.

The organization and actor come from the administrator session. For inspection
tests use the active whole-asset template ID as templateCode and active user ID
as inspectorRef. Non-asset records require existing source-scoped asset links.
There is no link writer yet. Existing code and GIS matches without links block
approval. Correct the input or mapping and start a new preview. Validation-only
profiles always block approval, including when all rows pass.

1. Open each proposed change to review values and decisions. A dry run in
   REVIEW can be approved. The same administrator may perform both steps.
2. Verify an APPROVED run. Both approval and verification rebuild the preview
   from stored mapped inputs and current database records. A disabled source
   or changed proposal stops the operation. Cancel and create a fresh preview.
3. COMPLETED means all rows were rechecked and marked SKIPPED. No external
   identities, operational records, scores, plans or scenarios are written.
   Verification is a single serializable transaction. After an interruption,
   refresh the run and retry only if the step is still available.
4. Recent history shows the latest 50 runs. Retain direct run links for older
   summaries. Cancellation records the outcome. Row details expire after seven
   days and cannot be read or approved thereafter. The next successful staging
   operation in that organization clears expired mapped inputs, differences
   and issues. There is no scheduled purge. Profile mappings, actor IDs,
   summary counts and row outcome metadata remain.

Phase 1A adds explicit link resolution, CSV parsing and bounded asset
writes. Multi-batch recovery remains future work. Dry-run approvals never authorize
a subsequent live import.

## Phase 1A inventory synchronization

Administrators open **Settings → Administration → Integrations → Sync assets
from CSV**. Enable a registered source first. This screen has its own mapping
format, preview history and approval action. An approved dry run never grants
write permission. The original Data Import screen remains available.

1. Pick the source, asset type and a stable namespace (usually the exporting
   site or layer). Keep these three choices constant on later uploads. Choose
   a mapping name. Reusing it with changed settings creates another revision.
2. Choose Validate only, Create only, Update only or Create and update.
   Validate only cannot apply changes. Update only can link a confirmed
   existing asset. Create only rejects existing codes and identities.
3. Upload a comma-delimited UTF-8 file with unique headers. The limit per
   atomic batch is 100 data records, 256 columns, 512,000 bytes, 65,536
   characters per record and 1 MB of projected input. A header counts as
   record 1. Quoted commas, embedded newlines and a BOM are supported.
4. Choose the external ID and inventory asset code columns. Preserve leading
   zeroes at export. Map optional fields and type-specific attributes using
   the displayed units and configured enum values. Booleans accept true,
   false, 1 or 0. Dates use YYYY-MM-DD. A four-digit installation year
   means January 1. For new assets supply installation date and required
   attributes. Expected life defaults to the applicable material curve or
   75 years. New inventory starts active and without geometry.
5. Fill blanks only preserves populated values. Allow updates permits
   replacement subject to drift checks. Blank inputs and skipped columns
   never clear values. Review and approve every first code match separately.
   A link may include changes. A different code on an existing identity,
   a different identifier on an already linked asset in the same namespace,
   ambiguous matches, local edits and invalid records block application.
   Download the issues, investigate and submit a corrected batch.
6. Confirm the proposed changes and select **Apply to inventory**. The
   server rechecks authorization, current source, type definitions, record
   versions and proposals before committing inventory, attributes, links and
   outcomes together. One concurrent approval can succeed. On an interrupted
   request refresh history before retrying. An unsuccessful transaction leaves
   the batch in review. Unchanged rows skip inventory writes.

Only the selected columns are staged. Seven-day visibility and cleanup rules
are shared with dry runs. Never include credentials. Omitted assets stay in
inventory. No geometry, lifecycle status, inspections, condition measurements,
risk scores, forecasts, treatments, scenarios or work plans are written here.
Updated inputs may change future calculations. Review risk and recompute
explicitly where needed. Larger files, operational event imports, scheduled
sync and external API access remain future work.

### Regression checklist on disposable data

- Test a line type and a point type in different organizations with overlapping
  codes. Replay an identical batch and verify unchanged inventory timestamps.
- Change one authorized number. Keep a populated field under fill-only ownership.
  Verify both decisions and check that blank inputs preserve data.
- Modify a mapped value locally after preview and before a subsequent upload.
  Check rejection at commit and drift reporting on repeat.
- Reject cross-organization IDs, disabled sources, dry-run IDs, expired batches,
  unconfirmed links and repeated approvals. Force a second-row failure, verify
  rollback of the first row and link, then race two retries.

## Phases 1B–1E · GIS and history imports

Under Settings → Administration → Integrations → GIS & history imports,
choose an enabled source, a stable layer or site name and one asset type.
Keep the source and namespace stable across uploads. Use exact inventory
codes including leading zeros, or specify the namespace of asset links
registered for that source. Import missing assets through Phase 1A first.

Each UTF-8 file holds 1–100 records up to 512 KB. Map columns, check the
preview and approve or cancel. A new mapping version preserves prior previews.
A blocked row prevents the entire batch. Approval rechecks the data in one
transaction. Upload again after a conflict or seven days. Use only necessary
fields. Mapped notes, inspector emails and coordinates may be sensitive.
Preview expiry does not remove applied records.

| Phase | Format | Example input fields |
| --- | --- | --- |
| 1B GIS | GeoJSON FeatureCollection | GlobalID, asset, geometry |
| 1C Inspections | CSV | externalId,asset,date,inspector,answer.VALUE |
| 1D Failures | CSV | externalId,asset,date,type,severity,repairCost,customersAffected |
| 1E Completed maintenance | CSV | externalId,asset,date,activity,workOrder,totalCost |

- Export GIS as WGS84 longitude first. Use text identifiers and a Point or
  connected LineString. Confirm links to existing locations individually.
  Check the old and proposed coordinates. PostGIS measures the full line.
  Supported length units allow filling an empty configured measure. A difference
  over 5% raises a warning and preserves the recorded length. Local geometry
  edits and conflicting ownership require review.
- Use ISO dates or timestamps with an explicit zone. Select an active whole-asset
  inspection template and map its required questions by code. Match an active
  inspector email. Check the computed score before approval.
- Match the configured failure type code. Review severity, downtime and costs.
- Send completed work only. Use one stable activity ID per event, even when
  several activities share a work order. Separate asset references with a pipe
  (01|02). Each linked asset shows the same activity on its Maintenance tab.
  Count costs once per activity across the network.
- Replays skip unchanged records. A changed historical event under the same
  identity blocks the batch. Investigate the difference before retrying.
  Assigning a new ID to a correction could duplicate history.
- Imports use manual files. No scheduled retrieval or upstream writes.
  Review downstream risk and scenario inputs separately.

### Verification

Run `npm run qa:integrations`. On a disposable PostGIS fixture with two
organizations, import each example, repeat it and check skipped counts.
Change a linked line and inspect the length warning. Change an event and
check blocking. Approve competing previews and check that only one succeeds.
Check administrator isolation and inspector denial, then confirm shared
maintenance appears on both assets with one stored cost.
