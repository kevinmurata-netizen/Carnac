-- Prerequisite: 20261222120000_integration_foundation
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS maintenance_events (
  id text PRIMARY KEY,
  "organizationId" text NOT NULL,
  "sourceId" text NOT NULL,
  namespace varchar(512) NOT NULL,
  "externalId" varchar(512) NOT NULL,
  "workOrder" text,
  activity text NOT NULL,
  category text,
  "reportedAt" timestamp(3),
  "completedAt" timestamp(3) NOT NULL,
  "labourCost" decimal(16,2),
  "materialCost" decimal(16,2),
  "contractorCost" decimal(16,2),
  "totalCost" decimal(16,2),
  "downtimeHours" double precision,
  notes text,
  "createdBy" text NOT NULL,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "maintenance_events_organizationId_sourceId_fkey"
    FOREIGN KEY ("organizationId","sourceId") REFERENCES integration_sources("organizationId",id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT maintenance_valid CHECK (
    btrim(namespace) <> '' AND btrim("externalId") <> '' AND btrim(activity) <> ''
    AND octet_length("organizationId") + octet_length("sourceId") + octet_length(namespace) + octet_length("externalId") <= 2400
    AND ("reportedAt" IS NULL OR "reportedAt" <= "completedAt")
    AND least("labourCost","materialCost","contractorCost","totalCost","downtimeHours",0) >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS maintenance_owner ON maintenance_events("organizationId",id);
CREATE UNIQUE INDEX IF NOT EXISTS maintenance_identity ON maintenance_events("organizationId","sourceId",namespace,"externalId");

CREATE TABLE IF NOT EXISTS maintenance_event_assets (
  "organizationId" text NOT NULL,
  "eventId" text NOT NULL,
  "assetId" text NOT NULL,
  PRIMARY KEY ("organizationId","eventId","assetId"),
  CONSTRAINT "maintenance_event_assets_organizationId_eventId_fkey"
    FOREIGN KEY ("organizationId","eventId") REFERENCES maintenance_events("organizationId",id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "maintenance_event_assets_organizationId_assetId_fkey"
    FOREIGN KEY ("organizationId","assetId") REFERENCES assets("organizationId",id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX IF NOT EXISTS maintenance_by_asset ON maintenance_event_assets("organizationId","assetId");

DO $$
BEGIN
  PERFORM id,"organizationId","sourceId",namespace,"externalId","workOrder",activity,category,
    "reportedAt","completedAt","labourCost","materialCost","contractorCost","totalCost",
    "downtimeHours",notes,"createdBy","createdAt" FROM maintenance_events LIMIT 0;
  IF (SELECT count(*) FROM pg_constraint WHERE convalidated AND (
    (conrelid = 'maintenance_events'::regclass AND conname IN
      ('maintenance_events_pkey','maintenance_valid','maintenance_events_organizationId_sourceId_fkey'))
    OR (conrelid = 'maintenance_event_assets'::regclass AND conname IN
      ('maintenance_event_assets_pkey','maintenance_event_assets_organizationId_eventId_fkey',
       'maintenance_event_assets_organizationId_assetId_fkey')))) <> 6
    OR (SELECT count(*) FROM pg_index WHERE indrelid = 'maintenance_events'::regclass
      AND indexrelid IN ('maintenance_owner'::regclass,'maintenance_identity'::regclass)
      AND indisvalid AND indisunique) <> 2
    OR NOT EXISTS (SELECT FROM pg_index WHERE indrelid = 'maintenance_event_assets'::regclass
      AND indexrelid = 'maintenance_by_asset'::regclass AND indisvalid)
  THEN RAISE EXCEPTION 'Incomplete maintenance history schema'; END IF;
END $$;
COMMIT;
