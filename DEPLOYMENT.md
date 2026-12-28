# Deploying CARNAC for review

Goal: a URL a coworker can log into and give feedback on, while you keep
developing locally exactly as before.

**Your local setup does not change.** `npm run dev` against local Docker
Postgres stays the same. The deployed copy is separate and only updates when
you push.

Two accounts are needed: [Neon](https://neon.tech) (Postgres) and
[Vercel](https://vercel.com). Both have free tiers that comfortably fit this
app. You will need to create these yourself.

---

## 1. Put the code on GitHub

The repo is already initialized with an initial commit. Create an **empty
private** repository on GitHub, then:

```bash
git remote add origin https://github.com/<you>/carnac.git
```

```bash
git push -u origin main
```

`.env` is gitignored, so no secrets are pushed. `.env.example` is committed as
documentation.

---

## 2. Create the database (Neon)

1. Create a Neon project. Any region near you is fine.
2. Copy the **pooled** connection string — it looks like
   `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require`.

PostGIS does not need enabling by hand: the initial migration runs
`CREATE EXTENSION IF NOT EXISTS "postgis"` and Neon permits it.

---

## 3. Load the schema and demo data

Run these from your machine, pointing at Neon for just these commands. This
does **not** touch your local database — the variable is set for that one
command only.

You are on Windows, so set it the PowerShell way. Open a **new** PowerShell
window, then **cd into the project first** — every command below depends on it:

```powershell
cd C:\Users\KevinMurata\Desktop\carnac
```

This matters more than it looks. Run `npx prisma` from anywhere else and npm
downloads the *latest* Prisma (7.x) instead of the 6.19.3 this project pins,
and it fails with "Could not find Prisma Schema". Confirm you have the right
one — it must print 6.19.3:

```powershell
npx prisma --version
```

Then paste the connection string once:

```powershell
$env:DATABASE_URL = "<neon-pooled-url>"
```

Everything in this section then runs against Neon. **Close that window when you
are done** so later commands go back to your local database.

```powershell
npx prisma migrate deploy
```

```powershell
npm run db:seed
```

The seed creates the organization, roles, 260 waterline assets, inspections,
condition scores, risk assessments, treatments and baseline scenarios.

---

## 4. Deploy (Vercel)

1. **Add New → Project**, import the GitHub repo. Vercel detects Next.js; leave
   the build settings alone. The `vercel-build` script in `package.json` is
   picked up automatically and runs `prisma generate && next build`. It does **not**
   touch the database — see Schema changes below for why.
2. Add the **Environment Variables**:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the Neon pooled connection string |
   | `AUTH_SECRET` | a new random value (below) |
   | `NEXTAUTH_URL` | your deployed URL, e.g. `https://carnac.vercel.app` |
   | `PRODUCT_NAME` | the product's name, e.g. `Hydrocore` |
   | `PRODUCT_LOGO` | `droplets`, `zap`, `flame` or `network` |

   Generate the secret:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Set each for **Production only**: preview builds are skipped (`vercel.json`),
   and a preview must never reach the production database.

   `NEXTAUTH_URL` is a chicken-and-egg: deploy once, copy the URL Vercel
   assigns, set the variable, then redeploy.

3. Deploy.

---

## 5. Give your coworker a login

The seeded accounts (`admin@carnac.local` and friends) share a password that is
**committed to this repo**. Do not hand that out for a public URL. Create a
fresh account instead:

```powershell
$env:DATABASE_URL = "<neon-pooled-url>"; npm run user:password -- reviewer@example.com --name "Their Name" --role AssetManager
```

It prints a strong generated password once. Roles:

| Role | Can do |
| --- | --- |
| `Administrator` | Everything, including Settings and Administration |
| `AssetManager` | Record data, run scenarios, generate work plans |
| `Inspector` | Record inspections and failures |
| `Executive` | Read-only — dashboards and reports |

`AssetManager` is the useful default for feedback: they can exercise the app
without being able to reconfigure the models underneath it.

While you are there, rotate the seeded admin account too:

```powershell
$env:DATABASE_URL = "<neon-pooled-url>"; npm run user:password -- admin@carnac.local
```

---

## A new customer

Each customer gets its own Neon database and its own Vercel project, built from
this same repository. Their data cannot mix with anyone else's, and each site
carries its own name, logo and words. The product's **name and logo** belong to
the site and are set in Vercel before it ships (`PRODUCT_NAME`,
`PRODUCT_LOGO`); the customer's Administrator can change the tagline and what
the assets are called under Settings › Branding, but not those. Every site runs the
same code: merging to `main` deploys all of them at once, and what differs
between customers is what is in their database.

**Do not run `npm run db:seed` on a customer's database.** The seed is the water
demo: it deletes everything first, then loads Meridian Falls.

1. **Database.** In Neon, **New Project**, named after the customer, in
   **AWS US West 2 (Oregon)** like the others: every site's functions run in
   Vercel's `pdx1` (Portland) beside it (`vercel.json`), and a database
   anywhere else puts a long round trip under every query. Copy its **pooled** connection string (Connect,
   with connection pooling on). Note its endpoint ID, the `ep-…` part of the
   host, and add the site to [Sites](#sites) below and to `scripts/sites.ts`.

2. **Schema.** In a **new** PowerShell window:

   ```powershell
   cd C:\Users\KevinMurata\Desktop\carnac
   ```

   ```powershell
   $env:DATABASE_URL = "<their-neon-pooled-url>"
   ```

   Check the window points at their database before running anything. It
   must print `True`:

   ```powershell
   $env:DATABASE_URL -match "<their ep- ID>"
   ```

   ```powershell
   npx prisma migrate deploy
   ```

   Keep each window to one database. A window still set to another customer's
   string is how a migration lands on the wrong database.

3. **Organization and first login.** In the same window:

   ```powershell
   npm run org:new -- --name "Ridgeway Power Cooperative" --admin them@example.com --admin-name "Their Name" --tagline "Power Asset Management"
   ```

   It creates the organization, its branding and one Administrator, and prints
   that account's password **once**. Optional: `--tagline`, `--asset`/`--assets`
   (what the inventory is called, "Asset" by default) and `--item`/`--items`
   (what one is called in a sentence, "asset" by default). It refuses a database
   that already has an organization. Close the window when done.

4. **Site.** In Vercel:

   1. Make a new sign-in secret, never another site's:

      ```powershell
      node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
      ```

   2. **Add New → Project** and import the same GitHub repo under a new project
      name. The name sets the address, e.g. `https://ridgeway-ams.vercel.app`.
      Leave the framework and build settings alone.
   3. Add the **Environment Variables**, each for **Production only** (untick
      Preview and Development). Preview builds are skipped (`vercel.json`), and
      a preview must never be able to reach a customer's database.

      | Name | Value |
      | --- | --- |
      | `DATABASE_URL` | their pooled connection string |
      | `AUTH_SECRET` | the secret from step 1 |
      | `NEXTAUTH_URL` | the site's address, exactly, with no trailing slash |
      | `PRODUCT_NAME` | the product's name for this asset class, e.g. `Powercore` |
      | `PRODUCT_LOGO` | `droplets`, `zap`, `flame` or `network` |
      | `ANTHROPIC_API_KEY` | optional: turns on the AI Assistant |

   4. **Deploy.** Then check Settings › Domains. If Vercel gave a different
      address than the one in `NEXTAUTH_URL`, correct the variable and
      **Redeploy** the latest deployment.
   5. Open the site. The sign-in page shows the product name from
      `PRODUCT_NAME`, and the tagline from step 3, which shows it is reading
      their database.

5. **Set up their network** in the app, signed in as that Administrator:
   - Settings › Asset Types: **Add from a starter pack** where one fits (power
     distribution: poles, distribution transformers and overhead conductor).
     Each type arrives fully modelled with industry-typical figures to tune.
     Otherwise add the type by hand: its attributes and measures, then switch
     its modelling on (it creates a starter condition index and risk model).
   - Settings › Inspection Templates and Condition Index: the questions and
     their weights.
   - Data Import: the assets, then any inspection history. **Choose a CSV
     file**, validate, then commit; the page lists each type's columns.
   - Settings › Deterioration Models, Treatments, Treatment Costs: how it ages
     and what can be done to it.
   - Settings › Risk Models: recompute risk once the data is in.

   Until something is modelled, the dashboard and the condition, risk and
   forecast pages say so and point at these screens.

   **For a demo** rather than a live customer, Data Import offers each starter
   pack type's sample files: a made-up network to load in place of real data.
   Load each type's assets, then its inspections, oldest first.

A customer responsible for several kinds of asset — water mains and poles, say —
keeps them all in one site: each is an asset type, modelled side by side.

### Sites

Every site, so that no migration misses one. Connection strings and passwords
never go here: they live in Neon and in each Vercel project. The same list,
for scripts, is `scripts/sites.ts`: keep the two in step.

Old deployments pile up on every site. Prune them all once a deploy is Ready —
a dry run first, then for real; `--site <project>` limits it to one:

```powershell
npm run vercel:prune -- --keep-rollbacks 2
```

```powershell
npm run vercel:prune -- --keep-rollbacks 2 --yes
```

| Site | Product | Address | Vercel project | Neon project | Endpoint | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| Carnac | Hydrocore (`droplets`) | https://carnacms.vercel.app | `carnac_ms` | Carnac | `ep-tiny-shape` | Water demo |
| Carnac Power | Powercore (`zap`) | https://carnac-power.vercel.app | `carnac-power` | Carnac Power | `ep-divine-lake` | Test of the new-customer process |

**Every customer database takes every migration**, before the change is
merged — see Schema changes below.

---

## Schema changes

Builds deliberately do **not** run migrations. They used to, and it broke:
when a preview and a production build overlap, both run `prisma migrate
deploy` against the same database, the second waits on the first's advisory
lock and fails with `P1002` after 10 seconds. A deploy should not be able to
fail because another deploy was in flight, or because Neon was waking up.

So when you change `schema.prisma`, apply it yourself **before** merging, to
**every site** in [Sites](#sites), one PowerShell window per database:

```powershell
cd C:\Users\KevinMurata\Desktop\carnac
```

```powershell
$env:DATABASE_URL = "<that site's neon-pooled-url>"
```

```powershell
$env:DATABASE_URL -match "<that site's ep- ID>"
```

```powershell
npm run db:deploy
```

Then merge. Order matters: the new code expects the new columns, so migrating
after deploying leaves a window where the live site queries columns that do
not exist yet. Merging deploys every site, so a database that missed the
migration breaks its site.

Code-only changes — the vast majority — need none of this. Just push.

---

## Running locally

```bash
docker compose up -d
```

That starts two containers: Postgres, and a small WebSocket proxy.

The proxy exists because Prisma no longer carries its own database engine.
That engine was a 21MB native binary bundled into every route function and the
single largest thing in each deployment; it has been replaced by a 1.9MB
WebAssembly compiler plus a driver, which cut the client from 47MB to 5.7MB.
The driver speaks WebSocket rather than raw TCP, so locally something has to
translate — that is all the proxy does. Production talks to Neon directly and
never uses it.

The choice of driver is not free rein: node-postgres reaches for `net`, `dns`,
`tls` and `fs`, which cannot be bundled, and the build fails under both
Turbopack and webpack regardless of `serverExternalPackages`. The Neon driver
imports no Node built-ins, which is why it is the one that works — and using it
in both places means the database layer is identical everywhere rather than
differing between the machine you test on and the one that serves users.

`DATABASE_URL` is unchanged and still points at `localhost:5432`. The Prisma
CLI — `db:deploy`, `db:seed`, `migrate` — connects directly over TCP and does
not involve the proxy at all.

## Continuing to develop

Keep working locally as usual. To publish:

```bash
git push
```

Vercel rebuilds and redeploys. It does not migrate — see Schema changes above.

**Only `main` builds.** `vercel.json` carries an `ignoreCommand` that skips
every build except production, so a branch or pull request no longer produces
a preview deployment:

```json
"ignoreCommand": "if [ \"$VERCEL_ENV\" = \"production\" ]; then exit 1; else exit 0; fi"
```

(Exit 1 means build, exit 0 means skip. It reads backwards and it is correct.)

This exists because the free plan allows 10GB of function storage and each
deployment costs a few hundred megabytes; previews were half of them and
filled it in two days. They were also close to useless here — `NEXTAUTH_URL`
is shared with production, so signing in to a preview redirects to the live
site and its pages stay unreachable. A preview only ever confirmed that the
build compiled.

**So run the build yourself before opening a pull request**, because nothing
else will now:

```bash
npm run build
```

To restore previews, delete `vercel.json`.

**To avoid disrupting a review in progress**, work on a branch:

```bash
git checkout -b feature/whatever
```

```bash
git push -u origin feature/whatever
```

Vercel builds every branch to its own preview URL. `main` stays stable at the
URL your coworker uses; merge when you want them to see the change.

### Two databases

| | Local Docker | Neon |
| --- | --- | --- |
| Used by | `npm run dev` | the deployed site |
| Safe to wipe | yes | **no** — holds your coworker's session and any changes they make |

Re-running the **seed** against Neon is the destructive one: it would discard
anything they had changed.

---

## Notes and gotchas

- **Run every command from the project folder.** `npx prisma` outside it
  downloads Prisma 7 rather than the pinned 6.19.3 and cannot find the schema.

- **Setting `DATABASE_URL` inline (`DATABASE_URL="..." npm run ...`) does not
  work in PowerShell** — that is bash syntax. Use `$env:DATABASE_URL = "..."`
  first, in a window you then close.

- **Cold starts.** Neon's free tier suspends after inactivity; the first
  request can take a few seconds. Not a fault — worth warning your coworker.
- **`AUTH_SECRET` must differ from local**, and changing it later signs
  everyone out.
- **Sessions are JWTs, re-checked against the database at most once a minute
  per server.** Deactivating or deleting a user signs them out, and a role
  change reaches them, within a minute. A password reset does not sign anyone
  out.
- **Re-seeding invalidates nothing but data** — user ids change, so existing
  sessions break. Rotate passwords again if you re-seed.
- **The demo data is entirely synthetic** — a fictional utility, fictional
  addresses, no real people — so exposure risk is low. It is still a public URL:
  anyone who has it reaches the login page.

### Phase 0.2 integration storage

Migration [20261222120000_integration_foundation](prisma/migrations/20261222120000_integration_foundation/migration.sql)
is shared by Hydrocore and Powercore. The same atomic SQL supports owner-run
production installation and verified replay. Use the normal migration workflow
above on every site before merge. If applied manually, record it as applied
in Prisma after successful verification. No backfill, credentials or environment
changes are required. Schedule a quiet window because three unique indexes
on assets, inspections and failure events briefly block writes while building.
The five-second lock timeout limits lock acquisition only. On an error roll back
any open transaction, investigate the conflicting objects or locks and retry
only after resolving them. A partial installation requires review.

## GIS and history import prerequisites (Phases 1B–1E)

Before merging, the owner must verify each Hydrocore and Powercore database
and apply any missing reviewed migrations in order. Use the existing manual
migration procedure on each site.

1. prisma/migrations/20261222120000_integration_foundation/migration.sql
2. prisma/migrations/20261223120000_maintenance_history/migration.sql

Confirm maintenance_events, maintenance_event_assets and their tenant keys
exist before rollout. Asset detail reads these tables even without imports.
No backfill, credentials or deployment configuration changes are required.
After rollout verify the administrator import page and an asset Maintenance
tab on both products. For application rollback leave the additive tables intact.
