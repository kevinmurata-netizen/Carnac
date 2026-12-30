# Project knowledge

What a new developer — person or coding agent — needs to know about Carnac
that the code alone does not say: how the sites are run, what was decided and
why, and the mistakes that have already been made once. It was written at the
handoff from Claude Code to Codex (November 2026), from the notes kept during
development. Keep it current: when something here stops being true, change it
in the same pull request that made it untrue.

`AGENTS.md` holds the day-to-day rules. `DEPLOYMENT.md` is the runbook for
sites, migrations and new customers. `docs/SPEC.md` is the original product
specification.

---

## 1. What Carnac is

A web application for managing a utility's physical assets: what it owns, where,
in what condition, how fast it is deteriorating, what the risk is, what
treatments are possible and what they cost, and which work to fund under a
budget. It started as a water-main system and has been made **asset-agnostic**:
an asset class is configuration (asset types, attributes, condition indexes,
curves, treatments, costs), not code.

"Carnac" is the codebase's internal name. Customers see a product name set per
site — **Hydrocore** for water, **Powercore** for power.

### Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind, shadcn/ui.
  Next 16 differs from older versions; read `node_modules/next/dist/docs/`
  before using a Next API.
- Prisma 6.19.3 with the Neon driver adapter (`@prisma/adapter-neon`) — no Rust
  query engine. Locally a WebSocket proxy container lets that driver reach
  Docker Postgres.
- PostgreSQL with PostGIS (asset locations are real geometry).
- Auth.js (`next-auth`) credentials sign-in, JWT sessions.
- MapLibre for maps. Anthropic SDK for the optional AI Assistant
  (`ANTHROPIC_API_KEY`).
- Hosting: Vercel (team `mayvue`), databases on Neon. Functions run in `pdx1`
  beside the databases in AWS US West 2 (`vercel.json`).

---

## 2. Sites and accounts

One repository, one `main` branch, deployed as one Vercel project and one Neon
database per customer. Merging to `main` deploys every site at once. The list
lives in two places that must stay in step: the Sites table in `DEPLOYMENT.md`
and `scripts/sites.ts`.

| Site | Product | Address | Vercel project | Neon project | Endpoint | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| Carnac | Hydrocore | https://carnacms.vercel.app | `carnac_ms` | Carnac (`autumn-salad-22680630`) | `ep-tiny-shape` | Water demo |
| Carnac Power | Powercore | https://carnac-power.vercel.app | `carnac-power` | Carnac Power (`aged-sunset-84686472`) | `ep-divine-lake` | Test of the new-customer process |

- Both Neon projects are in organization `org-proud-term-65693134`, AWS US West 2,
  Postgres 18, autoscaling 0.25–2 CU, free plan.
- GitHub: `kevinmurata-netizen/Carnac`. **The repository is public.** Nothing
  secret is committed, but the seed accounts' password is (it is only for local
  and demo data).
- **Carnac Power is not a second product.** It exists to rehearse onboarding a
  new client with a different asset class. Do not build power-only features or
  maintain the two sites separately; anything a client needs goes into the core
  as configuration.
- Product name and logo per site come from Vercel env vars `PRODUCT_NAME` and
  `PRODUCT_LOGO` (`droplets`, `zap`, `flame`, `network`). They are deliberately
  not editable in the app; a customer's Administrator edits only the tagline and
  asset words under Settings › Branding. Do not add a developer/super-admin role
  to change them — each customer has their own database and that would be a
  standing back door.

### Tenancy

Default: a separate site and database per customer. A customer with several
asset classes keeps them in one organization as several modelled asset types —
that is not multi-tenancy. Keep a shared multi-customer site possible by
scoping every record to its organization. Done so far: work plans carry
`organizationId`, the SQL console is scoped per organization, asset type codes
are unique per organization. Roles are still global (deliberately deferred).

---

## 3. Production safety

These rules exist because each was broken once.

- **No one writes to a production database from an agent session.** Schema
  migrations and data loads are run by the owner, in their own PowerShell
  window or Neon's SQL editor. An agent prepares the SQL or the command and
  explains it; read-only checks are fine.
- **Check the target before any database command.** In the window that will
  run it: `$env:DATABASE_URL -match "ep-tiny-shape"` (Carnac) or
  `"ep-divine-lake"` (Carnac Power) must print `True`. One database per window,
  closed afterwards. A migration once ran on Carnac while meant for Carnac Power.
- **Never print, paste or ask for connection strings, passwords or tokens.** The
  owner copies them from Neon or Vercel themselves. A production password once
  appeared in a screenshot and had to be reset — and a Neon password reset
  breaks the site until Vercel's `DATABASE_URL` is updated and the project
  redeployed.
- **Never run `npm run db:seed` against a customer database.** The seed deletes
  everything, then loads the water demo.
- **Never give Prisma a real database as a shadow database**
  (`--shadow-database-url`). Prisma wipes the shadow. This erased the local dev
  database once. Use a throwaway database made for the purpose.
- **Migrations run on every site before the pull request merges** (the new code
  expects the new columns). Builds never migrate — two overlapping deploys
  once deadlocked on Prisma's advisory lock.
- **Give production SQL as idempotent statements** (`ADD COLUMN IF NOT EXISTS`,
  `CREATE … IF NOT EXISTS`, guarded constraints) **ending in a `DO $$ … RAISE
  EXCEPTION` check** that what should exist does. A migration once "ran" but left
  a column missing, and every page reading that table failed.
- **Never skip with `RAISE NOTICE` in SQL for Neon's editor.** It does not show
  notices, so a skipped block looks like success. Create the prerequisite in the
  same file, or `RAISE EXCEPTION`.
- **After a migration deploys**, check `vercel logs <site address> --since 30m`
  for `P2022` / "column … does not exist" on every site.
- `vercel env pull` cannot return secrets (it writes `[SENSITIVE]`), so scripts
  run from this folder hit the **local** database unless told otherwise. A
  script that must run against production announces its host first (see
  `whereAmI()` in `prisma/seed-facilities.ts`). One-off production loads are
  generated SQL pasted into Neon (`npm run db:seed:facilities:sql` is the
  worked example: one transaction, `ON CONFLICT DO NOTHING`, lookups by name,
  a final SELECT reporting what landed).

---

## 4. How work has been shipped

- One pull request at a time, branched from `main`.
- Each PR body states `Migrations: N` and `Scope:` — Universal, Configurable with
  default, Content, Tooling or Docs.
- Each PR adds an entry at the **top** of `ENTRIES` in
  `src/content/build-log.ts` (shown in the app). Plain language, user's terms;
  `note` says "No migration." or what must be run.
- Migration SQL is shown to the owner before it runs, locally too. Local
  apply: `npx prisma db execute --file … --schema prisma/schema.prisma`, then
  `npx prisma migrate resolve --applied <name>`, then stop the dev server,
  `npx prisma generate`, restart.
- A migration PR: the owner runs it on every site, says so, then it merges.
- Merge with a merge commit (`gh pr merge N --merge`), then `git pull`.
- There is no CI build: Vercel skips every non-production build
  (`vercel.json` `ignoreCommand`). Typecheck, lint and build locally before
  opening a PR.
- After a deploy is Ready on both sites, prune old deployments when asked:
  `npm run vercel:prune -- --keep-rollbacks 2` (dry run), then the same with
  `--yes`. Keeps the live deployment plus two rollbacks per site. When polling
  `vercel ls`, its table is on stderr (`2>&1`), and match rows with
  `grep https://` — `grep Production` hits the header first. For a CLI command
  on carnac-power from this folder, set `VERCEL_ORG_ID` (from
  `.vercel/project.json`) and `VERCEL_PROJECT_ID=prj_JHoJkCls4oJuSwjmNWlSGIc7qXg3`.

### Editing conventions

- Most files are CRLF in the working tree (`core.autocrlf=true`); keep each
  file's line endings.
- Do not run Prettier or `prisma format` over files — they reformat far more
  than the change.
- Match the surrounding code's comment density. Comments explain *why*, in plain
  English.
- User-facing wording is asset-agnostic: "Asset", not "Waterline"; screen words
  come from `getAssetWords`/`useAssetWords`, `getIndexWords`/`useIndexWords` and
  `getMeasureLabels`/`useMeasureLabels`. No new water hard-codes.

---

## 5. Local environment notes

- Windows 11, PowerShell, Node 24, Docker Desktop. Run every command from the
  project folder — `npx prisma` elsewhere downloads Prisma 7 and fails.
- PowerShell does not take `VAR=value command`; use `$env:VAR = "…"`.
- **Docker Desktop won't start** (since the 14–15 Oct 2026 Windows updates):
  Windows cannot delete stale AF_UNIX socket files, so Docker fails after any
  quit or crash. Fix: stop every Docker process, `wsl --shutdown`, rename
  `%LOCALAPPDATA%\Docker\run` and `%LOCALAPPDATA%\docker-secrets-engine` aside
  (e.g. `run.stale-<date>`; they can't be deleted), start Docker Desktop. The
  backend log is `%LOCALAPPDATA%\Docker\log\host\com.docker.backend.exe.log`.
- Pages failing locally with a Neon `ErrorEvent` mean Docker (the database or
  its WebSocket proxy) is down.
- A local backup from 2026-10-16 is `backups/carnac-local-2026-10-16.dump`
  (excluded from git). Restore:
  `docker exec -i carnac-db sh -c 'pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backups/carnac-local-2026-10-16.dump`
- **A stale `.env.production.local`** (from a `vercel env pull` on 25 Sept
  2026) breaks local `npm run build` with "Invalid URL": `next build` loads it,
  and its `DATABASE_URL` is Vercel's `[SENSITIVE]` placeholder. `next dev`
  doesn't read it. Delete it; nothing uses it. Don't recreate it with `vercel
  env pull` — Vercel never returns secret values.
- Local databases: `carnac` (dev), `carnac_shadow` (Prisma's shadow). Test with
  throwaway databases (`createdb` in `carnac-db`, `prisma migrate deploy` with
  `DATABASE_URL` pointed there), backing up `.env`/`.env.local` first and
  restoring after, and drop them when done.
- Local sign-in: the seed accounts in `prisma/seed.ts` (e.g.
  `admin@carnac.local`), or a test admin given the same seed password.

---

## 6. Product decisions worth knowing

### Asset-agnostic platform (phases 1–5, done)

Goal: a new asset class by configuration, not code. Modelled asset types side by
side (#139–145); measures, risk factors, curves, treatments and condition index
per type (#146–153); neutral branding and vocabulary (#154–157); a second asset
class proven through Settings and import (#158–161); new-customer bootstrap
`npm run org:new` and org-scoping (#162–165).

Deliberately still water-specific: stored outcome reasons on past runs, seeded
model and treatment names, the Ask page's example questions, Scale Factor
examples, the location depth column (feet), and the engine's diameter cost
factor (8" = 1.0).

### Cross-asset planning (phase 6, done #168–180)

- Ranking is the Priority Score (Criticality × Scale × Category weight ×
  Expected benefit ÷ Cost) times an optional **asset type weight**
  (0.01–100, assumption `assetTypeWeights`). Scale factors are not comparable
  across types (a main's is in the thousands, a pole's is 1); do not normalise
  them — the app shows each type's typical Priority Score and a "Level the
  types" suggestion instead.
- Failure cost is per type, with a suggested figure where missing.
- Budget plans (`budget_plans`/`budget_plan_lines`; `budgets` is a legacy
  table): money per year, per category, and per type, pooled or separate
  (`typeFunding`).
- Corridor bundling: neighbouring work (by distance, or a shared attribute such
  as street) done together for per-type-pair savings; bring-forward and
  deferral windows; kept in work plans.
- **Everything new is opt-in, so a single-type water scenario gives the same
  results as before.** Check that on every change to the engine.

### Power starter pack (#182–188, #191)

Settings › Asset Types › **Add from a starter pack** creates Poles, Distribution
Transformers and Overhead Conductor fully modelled (`src/config/starter-packs.ts`;
figures are industry-typical starting points). Optional **sample data**: a
made-up network in `public/samples/power-distribution/` (generated by
`npm run samples:power`), loaded through Data Import, then risk recomputed, then
a sample scenario set (six scenarios over twenty years) made and run. It only
loads into empty pack types. The sample network sits on McPherson, Kansas under
the made-up name "Ridgeway"; moving it is an optional open item.

### Data Import line shapes (#190)

Line asset types take End Latitude/End Longitude and a Shape column (WKT
`LINESTRING` or GeoJSON, longitude first). Length is not yet filled or checked
from the shape.

### Permissions

Role permissions cover `page:<href>` (sidebar pages) and `card:<href>` (Settings
cards; a card governs its sub-pages). A card without a stored row is
Administrator-only to write; a page without one follows the older rule that
everyone except Executive may record field data. **Any change to the defaults
must keep "default equals what the app did before".** New Settings cards go in
`src/config/settings-cards.ts`. Administrator is always full access.

### Sessions

Sessions are JWTs, re-checked against the database on every request (#166,
#167, merged 2026-11-05). `currentAccount()` in `src/lib/account-check.ts`
caches each answer for 60 seconds per server process, so a deactivated or
deleted user is signed out, and a role change reaches them, within a minute —
at once on the server that made the change, since the Administration actions
call `forgetAccount()`. An ended session goes to `/session-ended`, which clears
the cookie and lands on `/login?error=SessionEnded`. A password reset does not
sign anyone out. Pages get the session from `requireSession()` in
`src/server/guard.ts`, never `auth()` with `session!`; route handlers and server
actions use `auth()` and handle null themselves.

### Network and inventory filters

Network and inventory remember the last applied filters and asset type separately
in browser local storage, keyed by organization, user and page. This includes
search text. Bare page visits restore the query so exports match the view.
Explicit links take priority. Clear sends an empty search to forget the view.
Changing browser, site origin or device starts with fresh defaults.

### Record ids

App-created rows use cuids; rows loaded from `prisma/sql/*.sql` use UUIDs. Any
id check (regex, zod, routing) must accept both.

### Production Treatment Planning baseline

Carnac's Treatment Planning reads **$22.3M across 232 segments**, not the older
$40.9M. Two exploratory combinations are deliberately live and the owner wants
them kept: "Leak Repair, Spot Repair" and "Rehabilitation, Cathodic Protection
(optional), Coating" (the second trips the app's `conflictingResets` warning,
accepted for now). Check combinations before calling a total change a
regression.

### Deferred — do not start unprompted

- Custom dashboards (users choosing their own cards) — separate from permissions.
- Preview vs production separation: when a real preview site exists, separate
  the databases first (Neon branches), then add `VERCEL_ENV`-driven cues
  (banner, tab prefix, favicon, export mark).
- Neutralising the remaining water wording listed above.
- Client-specific features at scale: the recommendation was one trunk, features
  off by default and switched on per organization, and a site registry — not
  decided.

---

Reports › Scenario Run Summary offers Print / Save as PDF through the browser print dialog, with a landscape layout, fixed SVG forecasts and a paginated full program. Project filters (paid year, treatment or combination, funding, search and minimum score) apply to both project lists and print output. Forecasts and summary KPIs cover the whole run; the filtered project count and cost are reported separately.

Reports › Scenario Run Summary reads the latest saved results and the funded program for a selected scenario. New runs save their project ranking factors in the funded program's existing JSON field. Older results can be viewed as saved, with score details available after a new run.

## 7. Open items at handoff (2026-11-05)

- Load the sample scenario set on Powercore: Settings › Asset Types › Add from a
  starter pack › **Load the sample scenario set** (#191 is deployed).
- Data Import: fill or check Length from a line's shape.
- Optional: move the power sample network off McPherson, Kansas.
- Local clean-up: throwaway database `carnac_settest`, and test waterlines
  `LS-TEST-1`…`4` in the local dev database.

## 8. Integration framework

Phase 0.1 adds normalized inbound record contracts and synthetic checks for both products. Run `npm run qa:integrations` without a database. See [the integration design](INTEGRATIONS.md) for the proposed persistence and approval workflow. Existing Data Import is unchanged.

Phase 0.2 defines five integration tables in migration
`20261222120000_integration_foundation`. Sources default to disabled.
Phase 0.3 lets administrators manage source metadata under Settings → Administration → Integrations. Other roles cannot read or change sources, even through a saved permission override. Enabling a source does not initiate synchronization. The schema includes SQL-only
constraints and an immutable profile trigger. Preserve them in future migrations.

Phase 0.4 adds a pure mapping and reconciliation engine for the five record
kinds. It requires a trusted, organization-scoped snapshot and performs no
writes. Phase 0.5 connects the profile editor, snapshot loader and approval workflow for dry runs only.
See [preview contracts and an example](INTEGRATIONS.md#phase-04-preview-engine).

Phase 0.5 is under Settings → Administration → Integrations → Profiles & dry runs.
Approvals apply only to dry runs. Verification records skipped rows. The latest
50 summaries appear in history. Details expire after seven days and are cleared
when the organization next stages a preview. See the [dry-run guide](INTEGRATIONS.md#phase-05-dry-runs).

Phase 1A adds **Sync assets from CSV** beside Profiles & dry runs. This
administrator workflow can write inventory after explicit approval. It uses
the Phase 0.2 schema and separate asset-csv-v1 profile mappings. Keep dry-run
actions isolated. See [CSV synchronization](INTEGRATIONS.md#phase-1a-inventory-synchronization)
for limits, field policies, replay and regression checks. Geometry stays in
the existing workflows until Phase 1B.

## GIS and history synchronization (Phases 1B–1E)

Both products share /settings/integrations/history. The history-v1 profiles
and runs use the integration foundation. See docs/INTEGRATIONS.md for inputs
and approval rules. The history service recomputes each proposal at approval.
Inspection and failure imports add operational history, which can affect later
calculations. Maintenance is informational and uses a separate activity identity
plus tenant-scoped links to multiple assets. No import reruns saved scenarios
or modifies model formulas, treatment rules or risk configuration.
