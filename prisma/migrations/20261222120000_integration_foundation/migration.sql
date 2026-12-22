-- Same file for Prisma and owner-run production SQL. All DDL is atomic.
-- Reapplying a complete installation verifies it. Refuse partial installs.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $install$
BEGIN
  IF to_regclass('public.integration_sources') IS NULL THEN
    CREATE TABLE "integration_sources" (
        "id" TEXT NOT NULL,
        "organizationId" TEXT NOT NULL,
        "name" VARCHAR(160) NOT NULL,
        "systemType" TEXT NOT NULL,
        "enabled" BOOLEAN NOT NULL DEFAULT false,
        "createdBy" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "integration_sources_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "integration_profiles" (
        "id" TEXT NOT NULL,
        "organizationId" TEXT NOT NULL,
        "sourceId" TEXT NOT NULL,
        "name" VARCHAR(160) NOT NULL,
        "version" INTEGER NOT NULL,
        "recordType" TEXT NOT NULL,
        "mapping" JSONB NOT NULL,
        "createdBy" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "integration_profiles_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "integration_external_ids" (
        "id" TEXT NOT NULL,
        "organizationId" TEXT NOT NULL,
        "sourceId" TEXT NOT NULL,
        "recordType" TEXT NOT NULL,
        "namespace" VARCHAR(512) NOT NULL,
        "externalId" VARCHAR(512) NOT NULL,
        "assetId" TEXT NOT NULL,
        "inspectionId" TEXT,
        "failureId" TEXT,
        "lastApplied" JSONB,
        "sourceModifiedAt" TIMESTAMP(3),
        "synchronizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "integration_external_ids_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "integration_runs" (
        "id" TEXT NOT NULL,
        "organizationId" TEXT NOT NULL,
        "sourceId" TEXT NOT NULL,
        "profileId" TEXT NOT NULL,
        "initiatedBy" TEXT NOT NULL,
        "approvedBy" TEXT,
        "approvedAt" TIMESTAMP(3),
        "status" TEXT NOT NULL DEFAULT 'STAGING',
        "fileFingerprint" TEXT,
        "totalRows" INTEGER NOT NULL DEFAULT 0,
        "summary" JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        "completedAt" TIMESTAMP(3),

        CONSTRAINT "integration_runs_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "integration_run_items" (
        "id" TEXT NOT NULL,
        "organizationId" TEXT NOT NULL,
        "runId" TEXT NOT NULL,
        "rowNumber" INTEGER NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'STAGED',
        "proposedAction" TEXT,
        "targetId" TEXT,
        "targetVersion" TEXT,
        "normalizedData" JSONB,
        "changes" JSONB,
        "issues" JSONB,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "processedAt" TIMESTAMP(3),

        CONSTRAINT "integration_run_items_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX "integration_sources_organizationId_id_key" ON "integration_sources"("organizationId", "id");
    CREATE UNIQUE INDEX "integration_sources_organizationId_name_key" ON "integration_sources"("organizationId", "name");
    CREATE UNIQUE INDEX "integration_profiles_organizationId_sourceId_id_key" ON "integration_profiles"("organizationId", "sourceId", "id");
    CREATE UNIQUE INDEX "integration_profile_version_key" ON "integration_profiles"("organizationId", "sourceId", "name", "version");
    CREATE INDEX "integration_external_ids_organizationId_assetId_idx" ON "integration_external_ids"("organizationId", "assetId");
    CREATE UNIQUE INDEX "integration_identity_key" ON "integration_external_ids"("organizationId", "sourceId", "recordType", "namespace", "externalId");
    CREATE INDEX "integration_runs_organizationId_sourceId_createdAt_idx" ON "integration_runs"("organizationId", "sourceId", "createdAt");
    CREATE UNIQUE INDEX "integration_runs_organizationId_id_key" ON "integration_runs"("organizationId", "id");
    CREATE INDEX "integration_run_items_organizationId_runId_status_idx" ON "integration_run_items"("organizationId", "runId", "status");
    CREATE INDEX "integration_run_items_expiresAt_idx" ON "integration_run_items"("expiresAt");
    CREATE UNIQUE INDEX "integration_run_items_organizationId_runId_rowNumber_key" ON "integration_run_items"("organizationId", "runId", "rowNumber");
    CREATE UNIQUE INDEX "assets_organizationId_id_key" ON "assets"("organizationId", "id");
    CREATE UNIQUE INDEX "inspections_assetId_id_key" ON "inspections"("assetId", "id");
    CREATE UNIQUE INDEX "failure_events_assetId_id_key" ON "failure_events"("assetId", "id");

    ALTER TABLE "integration_sources" ADD CONSTRAINT "integration_sources_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_profiles" ADD CONSTRAINT "integration_profiles_organizationId_sourceId_fkey" FOREIGN KEY ("organizationId", "sourceId") REFERENCES "integration_sources"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_external_ids" ADD CONSTRAINT "integration_external_ids_organizationId_sourceId_fkey" FOREIGN KEY ("organizationId", "sourceId") REFERENCES "integration_sources"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_external_ids" ADD CONSTRAINT "integration_external_ids_organizationId_assetId_fkey" FOREIGN KEY ("organizationId", "assetId") REFERENCES "assets"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_external_ids" ADD CONSTRAINT "integration_external_ids_assetId_inspectionId_fkey" FOREIGN KEY ("assetId", "inspectionId") REFERENCES "inspections"("assetId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_external_ids" ADD CONSTRAINT "integration_external_ids_assetId_failureId_fkey" FOREIGN KEY ("assetId", "failureId") REFERENCES "failure_events"("assetId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_runs" ADD CONSTRAINT "integration_runs_organizationId_sourceId_profileId_fkey" FOREIGN KEY ("organizationId", "sourceId", "profileId") REFERENCES "integration_profiles"("organizationId", "sourceId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_run_items" ADD CONSTRAINT "integration_run_items_organizationId_runId_fkey" FOREIGN KEY ("organizationId", "runId") REFERENCES "integration_runs"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

    ALTER TABLE "integration_profiles" ADD CONSTRAINT integration_profile_valid CHECK (
        version > 0 AND jsonb_typeof(mapping) = 'object'
        AND "recordType" IN ('ASSET','GEOMETRY','INSPECTION','FAILURE','MAINTENANCE')
    );

    -- The owner asset is mandatory even for event targets. Maintenance links
    -- need the future history migration. Bound the composite B-tree key in bytes.
    ALTER TABLE "integration_external_ids" ADD CONSTRAINT integration_target_valid CHECK (
        btrim(namespace) <> '' AND btrim("externalId") <> ''
        AND octet_length("organizationId") + octet_length("sourceId")
            + octet_length(namespace) + octet_length("externalId") <= 2400
        AND (
            ("recordType" IN ('ASSET','GEOMETRY') AND "inspectionId" IS NULL AND "failureId" IS NULL)
            OR ("recordType" = 'INSPECTION' AND "inspectionId" IS NOT NULL AND "failureId" IS NULL)
            OR ("recordType" = 'FAILURE' AND "failureId" IS NOT NULL AND "inspectionId" IS NULL)
        )
    );

    ALTER TABLE "integration_runs" ADD CONSTRAINT integration_run_valid CHECK (
        "totalRows" >= 0 AND ("approvedAt" IS NULL) = ("approvedBy" IS NULL)
        AND status IN ('STAGING','REVIEW','BLOCKED','APPROVED','RUNNING','COMPLETED','FAILED','CANCELLED')
        AND (status NOT IN ('APPROVED','RUNNING','COMPLETED') OR "approvedAt" IS NOT NULL)
    );

    ALTER TABLE "integration_run_items" ADD CONSTRAINT integration_item_valid CHECK (
        "rowNumber" > 0 AND status IN ('STAGED','VALID','CONFLICT','INVALID','APPLIED','SKIPPED','FAILED')
        AND "proposedAction" IN ('CREATE','UPDATE','LINK','UNCHANGED','IGNORE')
    );
  END IF;
END
$install$;

-- A run references one immutable profile revision. Create a new revision to edit it.
CREATE OR REPLACE FUNCTION integration_profile_readonly() RETURNS trigger
LANGUAGE plpgsql AS $body$
BEGIN
  RAISE EXCEPTION 'Integration profiles are immutable. Create a new version.';
END
$body$;

CREATE OR REPLACE TRIGGER integration_profile_immutable
BEFORE UPDATE OR DELETE ON integration_profiles
FOR EACH ROW EXECUTE FUNCTION integration_profile_readonly();

DO $verify$
DECLARE
  expected record;
  idx text;
BEGIN
  FOR expected IN SELECT * FROM (VALUES
    ('integration_sources', 'id,organizationId,name,systemType,enabled,createdBy,createdAt,updatedAt'),
    ('integration_profiles', 'id,organizationId,sourceId,name,version,recordType,mapping,createdBy,createdAt'),
    ('integration_external_ids', 'id,organizationId,sourceId,recordType,namespace,externalId,assetId,inspectionId,failureId,lastApplied,sourceModifiedAt,synchronizedAt'),
    ('integration_runs', 'id,organizationId,sourceId,profileId,initiatedBy,approvedBy,approvedAt,status,fileFingerprint,totalRows,summary,createdAt,updatedAt,completedAt'),
    ('integration_run_items', 'id,organizationId,runId,rowNumber,status,proposedAction,targetId,targetVersion,normalizedData,changes,issues,expiresAt,processedAt')
  ) AS requirements(tbl, columns_csv) LOOP
    IF EXISTS (
      SELECT unnest(string_to_array(expected.columns_csv, ','))
      EXCEPT SELECT column_name::text FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = expected.tbl
    ) THEN
      RAISE EXCEPTION 'Incomplete integration table %', expected.tbl;
    END IF;
  END LOOP;

  FOR expected IN SELECT * FROM (VALUES
    ('integration_sources', 'integration_sources_organizationId_fkey'),
    ('integration_profiles', 'integration_profiles_organizationId_sourceId_fkey'),
    ('integration_external_ids', 'integration_external_ids_organizationId_sourceId_fkey'),
    ('integration_external_ids', 'integration_external_ids_organizationId_assetId_fkey'),
    ('integration_external_ids', 'integration_external_ids_assetId_inspectionId_fkey'),
    ('integration_external_ids', 'integration_external_ids_assetId_failureId_fkey'),
    ('integration_runs', 'integration_runs_organizationId_sourceId_profileId_fkey'),
    ('integration_run_items', 'integration_run_items_organizationId_runId_fkey'),
    ('integration_profiles', 'integration_profile_valid'),
    ('integration_external_ids', 'integration_target_valid'),
    ('integration_runs', 'integration_run_valid'),
    ('integration_run_items', 'integration_item_valid')
  ) AS requirements(tbl, constraint_name) LOOP
    IF NOT EXISTS (SELECT FROM pg_constraint
      WHERE conrelid = to_regclass(expected.tbl) AND conname = expected.constraint_name AND convalidated) THEN
      RAISE EXCEPTION 'Missing integration constraint %', expected.constraint_name;
    END IF;
  END LOOP;

  FOREACH idx IN ARRAY ARRAY[
    'integration_sources_organizationId_id_key',
    'integration_sources_organizationId_name_key',
    'integration_profiles_organizationId_sourceId_id_key',
    'integration_profile_version_key',
    'integration_external_ids_organizationId_assetId_idx',
    'integration_identity_key',
    'integration_runs_organizationId_sourceId_createdAt_idx',
    'integration_runs_organizationId_id_key',
    'integration_run_items_organizationId_runId_status_idx',
    'integration_run_items_expiresAt_idx',
    'integration_run_items_organizationId_runId_rowNumber_key',
    'assets_organizationId_id_key',
    'inspections_assetId_id_key',
    'failure_events_assetId_id_key'
  ] LOOP
    IF NOT EXISTS (SELECT FROM pg_index WHERE indexrelid = to_regclass(quote_ident(idx))
      AND indisvalid AND (right(idx, 4) <> '_key' OR indisunique)) THEN
      RAISE EXCEPTION 'Missing integration index %', idx;
    END IF;
  END LOOP;
END
$verify$;
COMMIT;
