/**
 * The build log.
 *
 * Entries live in the repository rather than the database on purpose: a log
 * entry describes a change to the code, so it belongs in the commit that made
 * the change, gets reviewed with it, and can never drift out of step with what
 * is actually deployed. It also means no migration and nothing to run against
 * production when an entry is added.
 *
 * Add a new entry at the TOP of ENTRIES as part of the same commit as the work
 * it describes.
 */

export type BuildEntry = {
  /** ISO date the work merged. */
  date: string;
  title: string;
  /** Pull request number on GitHub, when there is one. */
  pr?: number;
  /** One or two sentences a non-developer can read. */
  summary: string;
  /** What changed, in the user's terms. */
  changes: string[];
  /** Bugs found and fixed along the way, worth calling out. */
  fixes?: string[];
  /** Anything that needs doing before or after deploying. */
  note?: string;
};

export const ENTRIES: BuildEntry[] = [
  {
    date: "2026-12-30",
    title: "Clearer asset tabs and remembered filters",
    summary: "Network and inventory each remember your last asset type and applied filters in this browser.",
    changes: [
      "Asset detail tabs have separate borders and a highlighted selection.",
      "Apply keeps the selected type and saved filter. Clear resets the view for that page.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-12-23",
    title: "Import GIS locations and asset history",
    summary: "Administrators can preview and approve GIS features, inspections, failures and completed maintenance in Integrations.",
    changes: ["Check mapped lengths against recorded values and review conflicts before applying a batch.", "See shared work on each linked asset’s Maintenance tab. Each activity stores its costs once."],
    note: "Apply the integration foundation and maintenance history migrations on every site before rollout.",
  },
  {
    date: "2026-12-22",
    title: "Synchronize assets from CSV",
    summary: "Administrators can map CSV columns, review changes and approve inventory updates under Settings → Administration → Integrations.",
    changes: ["Save mappings for repeat uploads, confirm new links and keep local edits safe. Imports never delete assets or rerun plans."],
    note: "Requires the integration foundation migration. No further migration.",
  },
  {
    date: "2026-12-22",
    title: "Review integration dry runs",
    summary: "Administrators can save mapping versions, preview sample rows and approve a dry run under Settings → Administration → Integrations.",
    changes: ["Review proposed differences and conflicts, cancel a run or verify it against current data. Dry runs skip all operational changes."],
    note: "No additional migration. Requires the integration foundation migration.",
  },
  {
    date: "2026-12-22",
    title: "Check incoming records for conflicts",
    summary: "Added internal checks for repeated identifiers, local edits and conflicting asset matches before future imports.",
    changes: ["Mapping rules can translate dates, units and codes. Existing Data Import and planning calculations are unchanged."],
    note: "No migration.",
  },
  {
    date: "2026-12-22",
    title: "Register integration sources",
    summary: "Administrators can register GIS and maintenance systems under Settings → Administration → Integrations.",
    changes: ["Add, rename, enable or disable sources. Registration stores a name and system type without connecting to the external system."],
    note: "No additional migration. Requires the integration foundation migration.",
  },
  {
    date: "2026-12-22",
    title: "Prepare storage for repeat imports",
    summary: "Added the database design for connecting utility records to their source and tracking import reviews.",
    changes: ["New sources start disabled. Existing imports and planning calculations stay unchanged."],
    note: "Apply 20261222120000_integration_foundation on every site before merging.",
  },
  {
    date: "2026-12-22",
    title: "Prepare for repeat imports from utility systems",
    summary: "Added internal checks for records from asset registers, GIS and maintenance systems.",
    changes: ["Sample water and power records check how duplicate identifiers and invalid data are handled. Existing Data Import works as before."],
    note: "No migration.",
  },
  {
    date: "2026-11-13",
    title: "Print and share scenario reports",
    summary: "Scenario Run Summary can now be printed or saved as a PDF for managers and administration teams.",
    changes: ["A Print / Save as PDF action opens the browser print dialog.", "The printed report includes forecasts, top projects and the full funded program, with repeating table headings and readable score factors.", "Filter project lists by paid year, treatment or combination, funding, search text and minimum Priority Score. The printed report records the active filters, project count and included cost."],
    note: "No migration.",
  },
  {
    date: "2026-11-06",
    title: "Scenario Run Summary report",
    summary: "Reports now shows what a scenario funded, how the network is forecast to change, and how funded projects scored.",
    changes: [
      "Choose a scenario to see spending, condition, backlog and expected failures over time.",
      "Review top-ranked projects and browse the full funded program. New runs save the score and its inputs for each ranked project.",
    ],
    note: "No migration. Older runs show their saved program and outcomes. Run the scenario again to capture project scores.",
  },
  {
    date: "2026-11-05",
    title: "Handover notes brought up to date",
    summary:
      "The handover notes now describe how sessions work since deactivated users are signed out, and warn about a leftover local settings file that stops the app building on the developer's machine.",
    changes: [
      "The project notes and the deployment runbook say sessions are re-checked at most once a minute, no longer only at sign-in, and no longer list that work as open.",
      "The coding-agent instructions say every page gets the signed-in session through the one guard.",
      "The handover steps say to delete a stale .env.production.local, which makes local builds fail.",
    ],
    note: "No migration. Documentation only.",
  },
  {
    date: "2026-11-05",
    title: "Ended sessions leave without an error",
    summary:
      "When a deactivated user's session ended, the page they were opening hit an error before the sign-out redirect took over. Each page now checks for the session itself and goes straight to the sign-in page.",
    changes: [
      "Every page and the app layout ask for the signed-in session through one guard, which sends an ended session to be signed out instead of carrying on without one.",
      "Nothing changes for anyone still signed in.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-11-05",
    title: "Deactivated users are signed out",
    summary:
      "Deactivating or deleting a user now ends their session on their next click, instead of leaving them signed in for up to 30 days. A change to someone's role reaches them the same way, without signing out.",
    changes: [
      "Every signed-in request re-checks the account behind it, at most once a minute per server. A deactivated or deleted account is sent to the sign-in page with a note that the session has ended.",
      "Moving someone to another role, or renaming their role, applies on their next request rather than the next time they sign in.",
      "Changes made under Administration apply immediately on the server that made them; elsewhere they take up to a minute.",
    ],
    note: "A password reset still does not sign anyone out — only deactivation does.",
  },
  {
    date: "2026-11-05",
    title: "Handover notes for a new development team",
    summary:
      "Everything needed to keep developing Carnac now lives in the repository itself: how to run, check, ship and deploy it, the rules that keep production safe, and the decisions and history behind the product.",
    changes: [
      "AGENTS.md gives a coding agent the day-to-day rules: running locally, the checks before a pull request, migrations on every site, deploying and pruning.",
      "docs/PROJECT-KNOWLEDGE.md records the sites and accounts, past incidents and the rules they led to, product decisions, and the open items.",
      "HANDOFF.md walks through moving development to OpenAI's Codex, step by step.",
      "The README describes Carnac and points to the guides.",
    ],
    note: "No migration. Documentation only.",
  },
  {
    date: "2026-10-29",
    title: "A sample scenario set for the power starter pack",
    summary:
      "The power starter pack's sample data now ends with a scenario set: six ways of funding the sample network over twenty years, made and run so Scenario Planning has something to compare from the start.",
    changes: [
      "Sample Distribution Scenarios compares Current Funding ($75,000 a year), Reduced and Increased Funding, Worst Condition First, Corridor Bundling, and Reach Condition 80, which works out what a year it costs to bring average condition to 80 within ten years.",
      "Its budgets are sized for the sample network, which costs about $4M to replace in full.",
      "Load sample data adds the set after the network and risk. Where the sample network is already in, Settings › Asset Types › Add from a starter pack offers Load the sample scenario set on its own.",
      "The set is a Draft starting this year, made through Scenario Planning's own functions, so every scenario can be changed or copied like any other.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-29",
    title: "Line shapes in Data Import",
    summary:
      "Pipes, conductors and other line assets can now be imported along their real route, from an end point or from the line exactly as GIS software exports it, instead of a short stand-in line around one position.",
    changes: [
      "Importing a line asset type takes three new optional columns: End Latitude and End Longitude, which draw a straight line from the start, and Shape, which takes the whole line as WKT (LINESTRING) or GeoJSON.",
      "A row with a Shape needs no Latitude or Longitude; its start and end are read from the line. Rows with only a position are drawn as before.",
      "A Shape that can't be read — not a line, more than one separate part, a point off the map, or latitude written first — is reported against its row before anything is imported.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-28",
    title: "Servers beside the databases",
    summary:
      "Every site's server now runs in Portland, next to its database in Oregon, instead of Washington, D.C. Each database query no longer crosses the country, so pages answer faster and long jobs such as recomputing risk finish.",
    changes: [
      "Vercel runs the app's functions in pdx1 (Portland), the region beside Neon's AWS US West 2 where every site's database lives.",
      "The new-customer runbook says to create each database in that region.",
    ],
    fixes: [
      "Recomputing risk could stop partway on a hosted site: each batch of assessments is written in one database transaction, and at about 70 ms a query across the country a batch outlasted the transaction's 5-second limit. Loading Powercore's sample data hit this at its last step.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-27",
    title: "Loading a starter pack's sample network in one go",
    summary:
      "Settings › Asset Types › Add from a starter pack now has Load sample data: one button that fills a new site with the pack's made-up network — assets, inspection history and risk — for demonstrations.",
    changes: [
      "For power distribution: Ridgeway's 132 poles, 45 transformers and 33 conductor sections, 348 inspections from 2016 to 2025, then risk recomputed. Progress shows file by file.",
      "Every file goes through Data Import's own validation and import, one request each, just as a utility's own data would.",
      "Sample data only goes into the pack's types while they have no assets, so it never mixes with a live network.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-27",
    title: "Pruning old deployments on every site",
    summary:
      "`npm run vercel:prune` now clears old deployments from every site at once — Hydrocore and Powercore today — instead of the water site alone.",
    changes: [
      "The sites are listed for scripts in scripts/sites.ts, beside the Sites table in DEPLOYMENT.md; a new site is added to both.",
      "Each site's live deployment is found from its own address, so a rollback on one site is respected there. `--site` limits a run to one site, and one site's trouble is reported without stopping the rest.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-23",
    title: "The product name as a wordmark",
    summary:
      "The product's name — HYDROCORE, POWERCORE — now stands out as a wordmark: Orbitron, in capitals and spaced out, in the sidebar, on the sign-in page and on Settings › Branding.",
    changes: [
      "Orbitron is bundled with the app and used for the product's name only; everything else stays as it was.",
      "The browser tab keeps the name as written, \"Hydrocore | …\".",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-23",
    title: "Each site's product name and logo, set before it ships",
    summary:
      "The product's name and logo — Hydrocore for water, Powercore for power — are now set for each site where it is hosted, before it ships to a customer. A customer's Administrator still sets the tagline and what the assets are called, but no longer the name or logo.",
    changes: [
      "Two new site settings in Vercel, PRODUCT_NAME and PRODUCT_LOGO, name the product in the sidebar, the browser tab, the sign-in page and Excel exports. A site without them keeps the name and logo it had.",
      "Settings › Branding shows the name and logo as set for the site, and no longer offers to change them.",
      "`npm run org:new` no longer takes --product or --logo; the runbook sets them in Vercel instead.",
    ],
    fixes: [
      "Saving Settings › Branding failed every time with \"Say what one asset is called in a sentence\": the form's in-sentence words were never sent. They are now.",
    ],
    note: "No migration. After merging, set PRODUCT_NAME and PRODUCT_LOGO on each Vercel project, Production only, and redeploy.",
  },
  {
    date: "2026-10-21",
    title: "The new-customer runbook, from setting up Carnac Power",
    summary:
      "DEPLOYMENT.md's steps for a new customer site now follow what setting up the second site taught: checking which database a window points at, Production-only settings in Vercel, and the starter pack.",
    changes: [
      "Each database step checks the window points at the intended database before anything runs, one window per database.",
      "Vercel's steps in full: a new sign-in secret, Production-only environment variables, the address checked against NEXTAUTH_URL, and the sign-in page as proof the site reads its own database.",
      "Setting up a network starts from a starter pack where one fits, and Data Import's sample files are there for demos.",
      "A list of every site and its database, so that no migration misses one; schema changes now run on each before merging.",
    ],
    note: "No migration. Documentation only.",
  },
  {
    date: "2026-10-21",
    title: "Sample power network, and choosing a file in Data Import",
    summary:
      "The power distribution starter pack comes with sample data for trying the app out: a small made-up cooperative's poles, transformers and conductor, with inspection history, loaded through Data Import like anyone's real data.",
    changes: [
      "Data Import has a Choose a CSV file button: the file is read into the box, to check or edit before validating.",
      "For a type from a starter pack, Data Import offers the pack's sample files to load: Ridgeway's three feeders — 132 poles, 45 transformers and 33 conductor sections — then pole inspections from 2016 and 2024, transformer inspections and a line patrol. Each feeder was built in a different era, so the oldest is due for work and the newest is not.",
      "After adding types from the starter pack, the result says where the sample files are.",
      "The samples are for demonstrations, not a live setup. They are written by `npm run samples:power` from the pack's own column labels.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-16",
    title: "A power distribution starter pack",
    summary:
      "Settings › Asset Types can now add asset types from a starter pack, each created ready to model. The first pack is power distribution: poles, distribution transformers and overhead conductor.",
    changes: [
      "\"Add from a starter pack\" on Settings › Asset Types: pick the types, and each is created with its attributes and measures, inspection form, condition index, deterioration curves by material, treatments with what they do and typical prices, and failure costs — modelled and ready for Data Import.",
      "Poles: wood, steel, concrete and composite, by height and class; a Pole Condition Index from ground-line strength, pole top, hardware, lean and surface damage; replacement, reinforcement, pole-top rebuild, remedial treatment and inspection.",
      "Distribution transformers: pole- and pad-mounted, priced by kVA; a Transformer Condition Index from tank, leaks, bushings, loading and enclosure; replacement, refurbishment, repair and inspection.",
      "Overhead conductor: ACSR, AAC, AAAC and copper segments priced by length; a Conductor Condition Index from stranding, splices, clearance, corrosion and vegetation; reconductoring, splice repair and line patrol.",
      "Corridor savings between the pack's types — a pole replaced with the conductor on it shares one crew, for instance.",
      "Every figure is an industry-typical starting point to tune. A type the organization already has is left exactly as it is.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-16",
    title: "Fixes from a pass through the new screens",
    summary:
      "Small fixes found walking through budgets, corridor bundling and the scenario form in the browser.",
    changes: [
      "Settings › Corridor Bundling: each asset type's corridor attribute choice stays inside its box at narrower widths, and the save message points to the preview beside the form.",
      "Budgets: a budget set entirely by asset type opens on the first type with amounts rather than an empty Whole budget tab, and the whole-budget explanation shows only on that tab.",
      "The scenario form describes corridor bundling as it works: neighbours become cheaper as the year's work is bought, and compete for the rest of its money at that price.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-16",
    title: "Bundling neighbouring work by hand in a plan",
    summary:
      "In a work plan, a project can now be bundled by hand with work on neighbouring assets in the same year, for what doing it together saves — the last part of corridor bundling.",
    changes: [
      "A Bundle button beside Combine opens the projects that could join: same year, on a neighbouring asset by Settings › Corridor Bundling, not already in a bundle, and of a pair of asset types that saves something together. Each shows its price before and after.",
      "The project keeps its price; each one picked joins it at its bundled price — one mobilization at the larger of the two where the pair shares one, and the pair's percentage off the rest — and its explanation says so.",
      "An Unbundle link on any project in a corridor bundle takes it out: it, and any work that joined it, go back to their own prices.",
      "Moving, cancelling or removing hand-made bundles works as for bundles from a scenario.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-16",
    title: "Corridor bundles kept together in work plans",
    summary:
      "A work plan made from a scenario that bundles neighbouring work keeps each corridor bundle together, and says what moving, cancelling or removing one of its projects does to the others.",
    changes: [
      "Each project in a corridor bundle shows what it joined — \"corridor: with WL-0163, saving $2,729\" — or which work joined it.",
      "Moving a project takes its whole corridor bundle along by default, keeping the savings. Untick \"with its corridor bundle\" to move it alone: it leaves the bundle, and work that had joined it is priced on its own again. The Move control's tooltip says by how much before you do it.",
      "Cancelling, deferring or removing a project does the same: work bundled with it goes back to its own price, and each row's explanation says why.",
      "Fixed: where a combination of treatments joined a corridor bundle, its rows were stored at their full price while the project was bought at the bundled one. The rows now add up to what was paid.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-15",
    title: "Letting work wait for a neighbour's corridor bundle",
    summary:
      "On a scenario that bundles neighbouring work, work can now also be held back — once, for up to the corridor window — to join a neighbour's bundle in a later year, where that is expected to save more than waiting costs. Off unless chosen on the scenario.",
    changes: [
      "\"Also let work wait for a neighbour's bundle\" under the scenario's corridor bundling option.",
      "Only work the year actually funded on its own is considered — not work that anchors or joins a bundle that year, not high-risk work, not work already committed. It waits only for a neighbour coming due within the window that couldn't be brought forward instead, never past the end of the run, and only where the estimated saving beats the failures waiting is expected to cost on the asset's own curve.",
      "The year is then bought again without it, so its money goes elsewhere. Work that becomes too risky while waiting is released early.",
      "Both scenario engines. The Alternatives page gives the new reason; Funded Projects, the export and work plans say where work waited and for whom.",
      "On the sample network it rarely applies: most funded work is high-risk or already anchors a bundle, and bringing neighbours forward usually wins first.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-15",
    title: "Bringing work forward to join a corridor bundle",
    summary:
      "On a scenario that bundles neighbouring work, work that isn't due yet can now be brought forward to join a neighbour's bundle, up to the timing window set under Settings › Corridor Bundling (2 years to start).",
    changes: [
      "Each year, assets the strategy will look at within the window — by their own deterioration — have their options scored too, but only ever offered at their bundled price beside funded neighbouring work, never on their own.",
      "They are judged by what they do now, on the same scale as the year's other options, so work joins only when it is still worth its price that year. Nothing else's score moves.",
      "Both scenario engines bring work forward; with delivery lead times, only beside work built in the same year.",
      "Funded Projects, the export and work plans made from the scenario say when work was brought forward, and from which year.",
    ],
    note: "No migration. A window of 0 bundles only work due that year, exactly as before.",
  },
  {
    date: "2026-10-15",
    title: "Corridor bundling within a year",
    summary:
      "A budget-constrained scenario can now bundle neighbouring work: as each year's work is bought, an asset that gets work makes its neighbours cheaper — what doing them together saves comes off — so work beside it competes for the rest of the year's money on that price. Off unless chosen on the scenario.",
    changes: [
      "\"Bundle neighbouring work\" on the scenario form. Neighbours and what each pair of asset types saves come from Settings › Corridor Bundling; a pair with no saving set never bundles.",
      "Mobilization is charged once at the larger of the two, so sharing it saves the smaller; the pair's further percentage comes off the rest. Work funded first pays full price; work that joins pays less, and can itself make the next neighbour cheaper, so a bundle can run along a street.",
      "Both scenario engines bundle. With delivery lead times, only work built in the same year bundles.",
      "Funded Projects says what joined a bundle, beside which asset and for how much less, with a total for the run; the export gains Bundled With and Corridor Saving columns when anything bundled; work plans made from the scenario carry it in each row's explanation.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-15",
    title: "Corridor bundling settings",
    summary:
      "The first part of corridor bundling: Settings › Corridor Bundling says which assets are neighbours and what doing their work together saves. Scenarios don't bundle yet — this is the configuration they will read, with a preview of what it finds.",
    changes: [
      "Neighbours by distance — between the nearest points of two assets' lines or locations, 50 m to start — across any asset types.",
      "A corridor attribute per asset type, such as the street: where both assets' types record one, the same value makes them neighbours and a different value does not, whatever the distance.",
      "A savings table for every pair of modelled asset types, a type with itself included: whether the pair shares one mobilization, and a further percentage off each added member. A pair saving nothing never bundles.",
      "A timing window, 2 years to start, for how far work may later be moved to join a neighbour's bundle.",
      "A preview of how many assets have neighbours, and the neighbouring pairs by asset type.",
    ],
    note: "Migration: 20261015150000_corridor_settings (new corridor_settings and corridor_savings tables, and a nullable asset_types.corridorAttribute).",
  },
  {
    date: "2026-10-15",
    title: "Budgets by asset type, pooled or separate",
    summary:
      "Where several asset types are modelled, a budget can now set each type's own money year by year, with amounts per category within a type. A scenario over several types chooses whether they share the year's money or each spends only its own.",
    changes: [
      "The budget editor has a tab per modelled asset type beside the whole budget, each with its own years, totals and category amounts.",
      "On a scenario over several asset types that follows a budget, choose Pooled (the types share each year's money) or Separate (each type is held to its own amount, and to its category amounts within it). Money one type leaves unspent is not used by another.",
      "A year with no whole-budget total takes the types' amounts added up, so a budget can be set entirely by type.",
      "Both scenario engines follow it. An option held back by its type's money says so on the Alternatives page: \"Asset type's budget spent\".",
    ],
    note: "No migration: the per-type amounts use the budget lines added last time, and the choice is stored with the scenario's assumptions.",
  },
  {
    date: "2026-10-15",
    title: "Budgets set year by year",
    summary:
      "A scenario can now follow a budget: the money you expect to have, entered year by year in dollars, instead of one annual figure and a growth rate. Optional — a scenario with no budget runs exactly as before.",
    changes: [
      "Scenario Planning › Budgets: name a budget and enter each year's total, filled from a starting figure and growth rate if you like and edited year by year from there.",
      "Break the money out by category if you want: a dollar amount for Repair, Rehabilitate or Renew is the most that kind of work may take that year. Leave the total blank and it is the categories added up.",
      "On a budget-constrained scenario, choose the budget under Budget. Years it lists use its amounts; years it does not list use the scenario's annual budget and growth. A category funding plan's shares still hold alongside it — the lower limit wins.",
      "Both scenario engines follow it, with or without delivery lead times. A budget can't be deleted while a scenario follows it.",
    ],
    note: "Migration: 20261015140000_budget_plans (new budget_plans and budget_plan_lines tables, and a nullable scenarios.budgetPlanId).",
  },
  {
    date: "2026-10-15",
    title: "Each type's typical Priority Score, to set its weight against",
    summary:
      "Asset types' Priority Scores need not be on one scale: a length-based scale factor puts a water main's in the thousands where a pole's is 1. A scenario over several types now shows what each type's work typically scores, so its weight can be set knowing the gap.",
    changes: [
      "Each run records, for every type and year, the median Priority Score of the type's options before its weight.",
      "On the scenario form, each type's weight box shows its typical score from the first year of the last run, and \"Level the types\" fills in the weights that bring them level — offered, never applied on its own.",
      "The By Asset Type section gains a Typical priority column for the first year.",
      "A single-type scenario is unchanged and stores exactly what it did.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-15",
    title: "Asset type weights on a cross-asset scenario",
    summary:
      "A scenario over several asset types can now lean toward one of them. Each type gets a weight that multiplies the Priority Score of its work, beside the category weighting. Every weight starts at 1, so existing scenarios rank exactly as before.",
    changes: [
      "With more than one asset type ticked on a scenario, each type has a weight box beside it. Above 1 favours that type when the types compete for the same budget; below 1 holds it back. The range is 0.01 to 100.",
      "Both scenario engines apply it, and the Alternatives page shows it in the Priority Score breakdown where it is not 1.",
      "Weights are kept only for types the scenario covers, and a scenario over one type keeps none. Copies and scenario sets carry them with the other assumptions.",
    ],
    note: "No migration: the weights are stored with the scenario's assumptions.",
  },
  {
    date: "2026-10-15",
    title: "A suggested failure cost where a type has none",
    summary:
      "A modelled asset type with no failure cost now gets a starting figure to accept or change, worked out from its own treatments and assets. Nothing is applied until someone saves it.",
    changes: [
      "The repair is what the type's cheapest Repair treatment costs on a typical asset of the type — the median size and length of its assets — or its replacement where it has no Repair treatment. The interruption is a typical $145 per customer, offered where the type records customers served.",
      "Settings › Asset Types shows the suggestion under the type's measures, and the measures form has a \"Use suggestion\" button that fills it in, with where it came from.",
      "The modelling checklist says a starting figure is suggested when the failure cost is missing.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-14",
    title: "Scenario results for each asset type",
    summary:
      "A scenario over several asset types reported one network condition, averaging indexes that measure different things. It now also shows each type on its own: condition on its own index, work funded, backlog and failure cost. A single-type scenario is unchanged.",
    changes: [
      "A \"By Asset Type\" section on a scenario covering several types: each type's assets, its condition at the start and end on its own index, the work funded for it, its backlog and its failure cost, with a chart of each type's condition by year.",
      "Each year's figures are stored per type alongside the totals, for both scenario modes. A run over one type stores exactly what it did.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-14",
    title: "Each asset type says what a failure costs",
    summary:
      "Every failure was costed as a water main's — $18,000 repair scaled by pipe size, plus $145 per customer — whatever the asset was, so a 35 ft pole's failure cost about $55,000 and its life-cycle savings were inflated. Each asset type now sets its own. Water's costs are unchanged.",
    changes: [
      "Settings › Asset Types: \"Cost of a failure\" under a type's measures — the repair, and the cost per customer affected. The repair grows with size as the type's treatment prices do. The measures section states the figures.",
      "Life-cycle costs, recommendations, scenarios and work plans cost each asset's failures on its own type's figures.",
      "The modelling checklist shows whether a type's failure cost is set; without it, life-cycle savings count no failures avoided.",
      "The waterline keeps $18,000 and $145.",
    ],
    fixes: ["Three build log entries from earlier today were dated tomorrow."],
    note: "Migration: 20261014140000_failure_cost — adds the setting and fills it with today's figures for every modelled type.",
  },
  {
    date: "2026-10-14",
    title: "Asset type codes are each organization's own",
    summary:
      "An asset type's code was unique across the whole site, so a second organization could not add a POLE type once the first had one. Codes are now unique within each organization.",
    changes: [
      "Settings › Asset Types refuses a code only when your own organization already uses it.",
      "The facility seed and its SQL loader find and add types within their own organization.",
    ],
    note: "Migration: 20261015130000_asset_type_code_per_organization — swaps the unique index; no data changes.",
  },
  {
    date: "2026-10-14",
    title: "The SQL console reads only your organization",
    summary:
      "The Administrators' SQL console read the whole database, every organization's rows. Every query now sees only the signed-in organization's, however it is written. Nothing changes for a site with one organization.",
    changes: [
      "Each table a query names is answered from that organization's rows — directly, through its asset type or asset, or through the record it belongs to — including tables joined after a comma and a CTE that reuses a table's name.",
      "A query naming a schema (public., information_schema), a system catalog (pg_…) or a table the console doesn't offer is refused wherever the name appears; previously a table after a comma slipped past the check.",
      "Queries are still read-only and limited to 500 rows and 8 seconds.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-14",
    title: "Work plans belong to their organization",
    summary:
      "A work plan carried no organization, so a second organization on the same site saw — and could open, change and delete — the first's plans. Each plan now belongs to one, and every list and action is limited to it. Nothing changes for a site with one organization.",
    changes: [
      "The work plan list, a plan's page, running it, adding, combining, splitting, moving and re-statusing its work, importing into it and deleting it all keep to the signed-in organization.",
      "A scenario can lock only its own organization's plans, and the activity log lists only them.",
      "Plans made from a scenario run, by Generate, or by an import record their organization.",
    ],
    note: "Migration: 20261015120000_work_plan_organization — run it, then merge straight away: until the new code is live, running a scenario or making a plan fails.",
  },
  {
    date: "2026-10-14",
    title: "Start a new customer from nothing",
    summary:
      "A new customer — a power utility, say — can now be given their own site and database starting empty: one command creates their organization, branding and first Administrator, with none of the water demo. Until they model something, the pages built on the models say what to do first instead of failing.",
    changes: [
      "npm run org:new creates an organization, its branding (a neutral \"Asset\" platform unless told otherwise) and one Administrator whose password it prints once. It refuses a database that already has an organization unless told --alongside.",
      "DEPLOYMENT.md has \"A new customer\": a Neon database and Vercel project each, the schema, the first login, and the order to set up their network in.",
      "The dashboard, Condition, Risk, Deterioration Models and the Condition Index, Risk Models and Metrics settings show \"Nothing is modelled yet\" with the steps to take, and the Settings overview marks those cards \"Not set up\".",
      "The four system roles are defined once, for the demo seed and new customers alike.",
    ],
    note: "No migration. Every migration from now on runs on each customer's database too.",
  },
  {
    date: "2026-10-14",
    title: "Import inspection history",
    summary:
      "Data Import can now load inspections as well as assets: one row per inspection, a column per question on the asset type's inspection form. Each is scored by the type's condition index, exactly as if it had been typed in, so a new asset class can arrive with its condition history.",
    changes: [
      "Data Import has an Assets / Inspections choice. The Inspections columns are the asset ID, date, type, inspector, follow-up, notes and the questions on the type's form, headed by label or code.",
      "Every row is checked before anything is written: an asset ID that doesn't exist, a future date, an unknown inspector, a score outside 0–10 or an unlisted answer are each named by row and column, and the import waits until there are none.",
      "Rows are recorded oldest first, so each asset's current condition is its latest inspection's. A blank inspector is whoever imports the file.",
    ],
    note: "No migration. Risk scores follow on the next recompute (Settings › Risk Models), as for an inspection typed in.",
  },
  {
    date: "2026-10-14",
    title: "Each modelled type has its own inventory tab",
    summary:
      "With two modelled asset types, the inventory showed both in one grid and their tabs led to the same mixed list. Each modelled type now has its own tab, filters and download; the main network opens by default.",
    changes: [
      "Inventory tabs for modelled types show that type alone, with its own size and length headings. With no tab chosen, the type with the most assets shows — the waterline here.",
      "The download follows the tab.",
      "A size or length the type does not record is left out of its inventory columns and its assets' summary, instead of showing a column of zeros or a blank \"Length\" on a pole.",
      "An imported asset with Expected Life left blank takes its material curve's service life, falling back to 75 years only where there is no curve.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-14",
    title: "Size moves price only where a type says so",
    summary:
      "Every treatment price was scaled by pipe size — (size ÷ 8)^0.7 — whatever the asset was, so a 35 ft pole priced its work 2.8 times its rate. Each asset type now says whether its size moves price, and how. Water prices are unchanged.",
    changes: [
      "Settings › Asset Types: under a type's measures, \"Bigger assets cost more to treat\", with a reference size (priced at the rate) and an exponent. The measures section says which rule applies.",
      "The waterline keeps 8 and 0.7. A newly modelled type starts with no size scaling.",
      "Treatment Planning's note on costs points at the setting rather than at diameter.",
    ],
    fixes: ["A freshly seeded database now creates the waterline as a line type, as the map expects."],
    note: "Migration: 20261014120000_size_cost_scale — adds the setting and fills it with today's factor for every modelled type.",
  },
  {
    date: "2026-10-13",
    title: "Add a material's curve from Settings",
    summary:
      "Settings › Deterioration Models can now add a curve for a material, on any modelled asset type, and remove one added by mistake. A new asset class no longer has to age everything on the default 75-year curve.",
    changes: [
      "An \"Add a curve\" card under each type's curves lists the materials recorded on its assets that have no curve yet, starts from the default curve, and draws the new one beside it as it is edited.",
      "A material can have one curve per asset type; a second is refused, whatever its capitals.",
      "A curve can be removed until it has produced predictions. After that it is kept with them, and switching it off does the same job for later forecasts.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-13",
    title: "Sizes and lengths in the network's own units",
    summary:
      "Size and length headings and values come from the attributes that hold them, with those attributes' own labels and units — \"Diameter (in)\" for water, \"Height (m)\" for a network recorded that way. Nothing looks different for water.",
    changes: [
      "The inventory, its download, the asset page, the filter bar, map pop-ups, reports and treatment rule wording all name the size and length from the attribute the asset type uses for them (Settings › Asset Types).",
      "Values carry their unit: inches keep the inch mark, other units are written out. The network's total length shows feet as miles and metres as kilometres.",
      "The AI assistant is told the units the network is recorded in, instead of assuming inches and feet.",
      "Where modelled types record size or length differently, network-wide screens say \"Size\" and \"Length\" without a unit.",
    ],
    note: "No migration. This completes phase 3 of the asset-agnostic plan.",
  },
  {
    date: "2026-10-13",
    title: "Say what one asset is called",
    summary:
      "Settings › Branding gains a word for one asset mid-sentence — \"segment\" for water, \"pole\" or \"asset\" elsewhere. The counts, headings, sentences and downloads that said \"segment\" or \"waterline\" now use it and the asset words. Water reads as before.",
    changes: [
      "Branding has two new boxes, one and several in a sentence, defaulting to segment and segments.",
      "They fill the dashboard, condition, risk, network, inventory, model results, treatment planning, scenario, alternatives and work plan pages; the filter builder and AI assistant; treatment rule testing; map settings; reports; and the Excel downloads and import template.",
      "Where a page said \"waterline\", it now uses the asset word: the dashboard's network tile reads \"Water Network\", the inventory count \"226 segments\".",
      "The note on an unmodelled type's inventory now says that modelling is turned on under Settings › Asset Types.",
    ],
    note: "No migration. Units (\"Diameter (in)\", \"Length (ft)\") come next.",
  },
  {
    date: "2026-10-13",
    title: "The condition index names its own scores",
    summary:
      "Screens that said \"WCI\" now use the condition index's own name, set on Settings › Condition Index. A pole network scored by a \"Pole Condition Index (PCI)\" reads \"PCI 62\" everywhere. Nothing looks different for water.",
    changes: [
      "Settings › Condition Index has a Name box. The short form is whatever is in brackets — \"Waterline Condition Index (WCI)\" gives WCI — or else the name's initials.",
      "The short form labels scores, columns, chart lines, filters, map pop-ups, reports and spreadsheet downloads, and the reasons a recommendation gives. An asset's or inspection's page uses its own type's index; a scenario's pages use the index of the types it runs over.",
      "Where several indexes with different names are read together, the screens say \"CI\" rather than pick one.",
      "Treatment rules now read \"Condition score is less than 45\", and the Condition Improvement weight is described in condition points.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-13",
    title: "Branding in Settings",
    summary:
      "A new Settings › Branding card sets the product's name, tagline and logo, and what the network's assets are called. The same platform can present itself as a water system, a power system or neither. Nothing looks different until it is changed.",
    changes: [
      "The sidebar's name, logo and tagline, the browser tab and the login screen follow the branding. Before anyone signs in, a deployment with one organization shows that organization's.",
      "The asset words name the inventory page and its sidebar entry, the sidebar section above Inspections, ID columns and search boxes, and sentences that refer to an asset.",
      "A page or section renamed under Settings › Navigation keeps its own name whatever the branding says.",
      "Recommendation reasons speak of \"this asset\" rather than \"this water\".",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-13",
    title: "Model any asset type from Settings",
    summary:
      "Settings › Asset Types can now turn the engine's modelling on and off for each type, with a checklist of what the type needs to be worth modelling. Any asset class can be brought into scenarios, planning, risk and forecasts beside the water network.",
    changes: [
      "Each type shows whether it is modelled and how ready it is: its measures, condition index components, risk model, deterioration curves, a replacement treatment and an inspection form, each with a link to where it is set up.",
      "Modelling a type creates what its settings need where it has none: a condition index with no components yet, and a starter risk model rating condition, age, recent failures and criticality — nothing particular to water.",
      "Turning a type off is refused for the last modelled type, and for a type a scenario is narrowed to.",
      "A type first scored without a risk model gets the starter, never the waterline's; the waterline's own is seed data.",
    ],
    note: "No migration. This completes phase 2 of the asset-agnostic plan.",
  },
  {
    date: "2026-10-13",
    title: "Asset types drawn as lines or points",
    summary:
      "Each asset type now says whether its assets are lines or points. The map, imports and new assets follow it, rather than treating the waterline as the only line network. Nothing is drawn differently today.",
    changes: [
      "Settings › Asset Types shows how each type is drawn, with a Drawn as choice that is fixed once any of its assets has a position.",
      "The map's facilities layer is every point type, and its hover card reads material, diameter, length, customers served and criticality through each asset type's own measures.",
      "An import or a new asset is placed as its type says: a point, or for a line type a short line as long as the asset.",
      "Line types come in through Data Import; a point type can be added one asset at a time whether it is modelled or not.",
    ],
    note: "One migration: the geometry setting, filled from how each type's assets are already drawn.",
  },
  {
    date: "2026-10-12",
    title: "Import any asset type's inventory",
    summary:
      "Data Import now takes the chosen asset type's own columns rather than a fixed waterline layout, and the inventory spreadsheet lists each exported type's own attributes. Existing waterline files import exactly as before.",
    changes: [
      "Tabs for each asset type on Data Import. The columns are the type's attributes, required where the attribute is, checked as numbers, dates, yes/no or a list's own values, and headed by the attribute's label or its code.",
      "Condition is checked against the type's own condition scale, and only offered where the type has one.",
      "Optional Department and Expected Life columns. Imported assets no longer get the department \"Water Distribution\" whatever they are.",
      "The inventory spreadsheet's extra columns are each exported type's own attributes, rather than five fixed waterline fields.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-12",
    title: "Treatment roles instead of fixed names",
    summary:
      "Each asset type marks which of its treatments is its replacement — the baseline every life-cycle cost comparison is measured against — and which is offered when an asset's condition is unknown. These were found by the names Replacement and Inspection. Nothing changes for water today.",
    changes: [
      "A Role choice on each treatment, and badges in the library showing each type's life-cycle baseline and what is offered when condition is unknown. Choosing a role another treatment has moves it.",
      "A treatment can be renamed without losing its part.",
      "An asset type with no replacement has no life-cycle cost comparison, rather than borrowing the waterline's.",
    ],
    note: "One migration: the role column, filled for every treatment named Replacement or Inspection.",
  },
  {
    date: "2026-10-12",
    title: "The water defaults are the waterline's alone",
    summary:
      "The built-in water curves, treatment library and condition index components are now the waterline's seed data rather than fallbacks any asset type could pick up. Nothing changes for water today.",
    changes: [
      "An asset type with no curves of its own ages on the generic default curve, not on the waterline's curve for a material of the same name.",
      "A condition index with no components has none, rather than showing and scoring the waterline's eleven. Inspections of such a type record their answers without a misleading score of 0.",
      "With no treatments stored, there are none to offer, rather than the waterline's library.",
      "An asset's remaining life on its forecast now follows its curve as configured in Settings, where before it used the built-in curve of the same name.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-12",
    title: "Edit risk factors in Settings",
    summary:
      "Settings › Risk Models now lists each probability and consequence factor with what it rates and how it becomes 1–5, and lets an administrator add, change or remove factors. A new asset class's risk model can be set up without touching the database.",
    changes: [
      "A factor rates the asset's condition, its age against expected life, its failures in the last ten years, or any of its measures.",
      "Numbers are rated by four breakpoints; words by a rating table, which starts from the values actually recorded on that asset type.",
      "A new factor joins the weights form straight away at its built-in weight. Removing one takes its weight with it, and a group always keeps at least one factor.",
      "Changes apply from the next risk recompute. Past assessments keep the factors they were scored with.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-11",
    title: "Risk factors kept on each asset type's risk model",
    summary:
      "What probability and consequence of failure are rated on, and how each input maps to 1–5, now comes from each asset type's risk model rather than from code. Another asset class can be rated on its own factors. Nothing changes for water today.",
    changes: [
      "Each factor rates the asset's condition, its age against expected life, its recent failures, or one of its measures, by four breakpoints for a number or a table of ratings for a word.",
      "Risk recompute, Treatment Planning, work plans and scenarios rate every asset on its own type's factors, including the consequence used for benefit and the fallback criticality.",
      "The weights editor names each factor from the model, and saving weights keeps the factors they belong to.",
    ],
    note: "One migration: the waterline risk model's factors, stored exactly as the code had them.",
  },
  {
    date: "2026-10-10",
    title: "Measures set per asset type",
    summary:
      "The few facts the engine reads from an asset (material, size, length, customers served, criticality and customer type) now come from whichever attribute each asset type names for them, rather than from fixed waterline field codes. Nothing changes for water today.",
    changes: [
      "Settings › Asset Types shows each type's measures and which attribute holds each one, with an editor that offers only fields of a suitable kind: a number for size, length and customers served, text or a list for the others.",
      "Scenarios, Treatment Planning, work plans, risk, life-cycle cost, forecasts, reports and the inventory's filters, columns and totals all read measures through the asset's own type.",
      "A measure a type has no attribute for reads as unknown, as a blank field always has.",
    ],
    note: "One migration: a measures setting on asset types, filled for the waterline with the fields the engine already read.",
  },
  {
    date: "2026-10-10",
    title: "Scenarios over chosen asset types",
    summary:
      "Where several asset types are modelled, a scenario can run over some of them rather than all, and its treatment choices are kept apart by asset type. With one modelled type nothing looks different, and every existing scenario runs as before.",
    changes: [
      "An Asset types choice on the scenario form, shown only when more than one type is modelled. Its averages, backlog and condition target are then those types' alone. Ticking every type means all of them, so a type modelled later joins the scenario.",
      "Copying a scenario copies its asset types, and the read-only summary names them.",
      "A scenario's treatment choices are kept by treatment rather than by name, so two asset types can each have a \"Replacement\" without one standing in for the other. With several types, each treatment says which type it is for.",
    ],
    note: "One migration: a new scenario_asset_types table. Existing scenarios have no rows in it, which means every modelled type.",
  },
  {
    date: "2026-10-09",
    title: "Each asset type scored by its own condition, risk and Markov models",
    summary:
      "Groundwork for modelling several asset types side by side: condition, risk and the network forecast now read each modelled asset type's own models, rather than one type's for everything. Nothing changes for water today.",
    changes: [
      "Condition lists and summaries grade each asset with its own asset type's bands. Legends and network summaries use the main network's.",
      "Risk is recomputed once per asset type, each with its own risk model, weights and criticality formula. The risk views read every type's assessments.",
      "The Markov network forecast steps each asset type with its own matrix and combines them by asset count.",
      "A new or edited inspection is scored with its asset type's own condition index.",
      "The built-in water curves are only added to an asset type that has no deterioration models of its own.",
      "Condition Index, Metrics and Risk Models say so when an asset type has no such model, instead of failing.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-09",
    title: "One asset type's models at a time in Settings",
    summary:
      "Where several asset types are modelled, the model screens show one asset type at a time, with tabs to switch: Condition Index, Metrics, Risk Models, Deterioration Models, Failure Types and Fields. With one modelled type nothing looks different.",
    changes: [
      "Each tab shows and edits that asset type's own condition index, condition scale and bands, metrics, risk weights, material curves, Markov matrix, failure types, inspection fields and inventory fields. The tabs open on the type with the most assets.",
      "Anything added from a tab (a failure type, a metric, an index component, an inspection or inventory field) is created for that asset type.",
      "Recalculating condition scores replays only that asset type's inspections.",
      "The condition bands shown across the app now always come from the condition index, never from a metric, which shares the same storage.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-08",
    title: "One treatment library per asset type",
    summary:
      "Where several asset types are modelled, Settings › Treatments, Treatment Costs and Treatment Combinations show one asset type's library at a time, with tabs to switch. With one modelled type nothing looks different.",
    changes: [
      "Tabs for each modelled asset type on Treatments, Treatment Costs and Treatment Combinations. They open on the type with the most assets.",
      "A treatment added from a tab is created for that asset type, and its page says which.",
      "A combination's treatments must all be for one asset type, since a bundle is work done together on one asset.",
      "Rules and effects stay shared across asset types: a condition band or a reset to 100 means the same for any asset.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-08",
    title: "Each asset type ages, sizes and scores by its own models",
    summary:
      "Where several asset types are modelled, each now uses its own deterioration curves, its own size formula and its own criticality formula. Before, their curves were merged by material name, so one type's curve could age another's assets, and only one type's formulas were read. Nothing changes for water today.",
    changes: [
      "Scenarios, Treatment Planning, the dashboard's recommendations and work-plan generation age each asset on its own type's curves, falling back to the built-in curves only for a type with none.",
      "Size factors and criticality come from each asset type's own active formula. A formula chosen for a scenario or a ranking applies to the asset type it belongs to, and every other type keeps its own.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-07",
    title: "Each asset type's treatments stay on its own assets",
    summary:
      "The engine now knows which asset type each treatment and each asset belongs to, and only ever offers a treatment on assets of its own type. This is groundwork for modelling several asset types side by side; nothing changes for water today.",
    changes: [
      "Scenarios, treatment planning, work plans, plan imports and locked projects match a treatment to an asset's own type before anything else.",
      "Treatments found by name are found among the asset type's own, since two asset classes can each have a treatment with the same name.",
    ],
    fixes: [
      "Saving a scenario run's funded project list looked treatments up by name across every organization in the database. It now looks only at this organization's.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-07",
    title: "The modelled asset type is a setting, not a code",
    summary:
      "The first step toward an asset-agnostic Carnac. Which asset type the engine models (water lines, today) is now a setting on the asset type, and no code names an asset class any more. Nothing changes in what the app does.",
    changes: [
      "Scenarios, treatment planning, condition, risk, deterioration, metrics, reports, work plans, import and the treatment settings all find their asset type through the new setting, not the WATERLINE code.",
      "The Assets list, New asset, the Network map and Inspection Templates decide which type is the line network by the same setting.",
      "One modelled asset type per organization for now. Modelling several side by side comes next.",
    ],
    note: "One migration: 20261007120000_modelled_asset_type adds isModelled to asset types and marks the water line type. It stops with an error if an organization with assets would be left with no modelled type.",
  },
  {
    date: "2026-10-07",
    title: "Export a target run's Annual Spend to Excel",
    summary: "The Annual Spend card on a target scenario has an Export to Excel button, like Funded Projects.",
    changes: [
      "The workbook has every year of the run with its phase (Ramp, Target year, Hold or No new work), spend, average condition and segments below the target. These are the same rows and labels as the card.",
      "A line above the table says what the run answered: the target and its year, the year aimed for if the asked one was out of reach, the yearly amount, what happens after the target year, and when the run was made.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-07",
    title: "Lead-time targets held straight after a locked programme",
    summary:
      "A target scenario with lead times that locked a programme already reaching its target fell 1-4 points short for several years after the target year. It had decided nothing in the meantime for those years. Now work that holds the target after the target year is decided when its lead time needs it to be.",
    changes: [
      "Before the target year, the solved amount pays only for work that lands by the target year. Work landing after it is there to hold the target, so the target decides how much of it to buy, in whichever year its lead time requires: a renewal for six years after the target year is decided in the ramp.",
      "When a year is short and only work built in that year can still lift it, that work may carry the years after up to 1.5 points over the target, instead of 0.5.",
      "The solved amount is rounded up to the nearest $1,000 only when the rounded amount still reaches the target. Otherwise the exact amount found is used.",
    ],
    note: "No migration. Re-run target scenarios with lead times to pick it up.",
  },
  {
    date: "2026-10-06",
    title: "Lead-time targets held to the end of the run",
    summary:
      "A target scenario with delivery lead times could fall just below its target in the last few years of the run, spending nothing. Near the end, slow work can't be built in time any more, and quick work that would have lifted the short year was refused for edging a later year over the ceiling. Now the target wins there.",
    changes: [
      "In the last years of a run, when the slowest work would land after it ends, quick work that lifts a year that is short is bought, even if it carries later years over the half-point ceiling.",
      "Upgrading a project to a bigger one built later is refused if it would leave a year below the target that was at or above it.",
    ],
    note: "No migration. Re-run target scenarios with lead times to pick it up.",
  },
  {
    date: "2026-10-06",
    title: "Lead-time targets held within half a point, and every decided project built",
    summary:
      "A target scenario with delivery lead times now holds within about half a point above its target, not drifting two to three points over. Getting there turned up two bugs in the lead-time engine that left decided work unbuilt, in every lead-time scenario, not only target ones.",
    changes: [
      "Held years can't be carried more than half a point over the target. That ceiling now looks to the end of the run, not just the next six years, so work landing late can't push later years up unnoticed.",
    ],
    fixes: [
      "Work with no build lead (a repair decided, paid for and built in the same year) wasn't built in the pass of the run that decided it. Every later year of that pass judged the segment as worse than it was.",
      "A segment given more than one project over a run (protection now, a repair later) had only its last project built in later passes of the run, though every project's money was spent. In Current Funding, 124 of 328 decided projects were never built. Now every decided project is built, or reported as still in progress at the end.",
    ],
    note: "No migration. Every scenario with delivery lead times gives different, more favourable results the next time it runs; re-run them. Scenarios without lead times are unchanged.",
  },
  {
    date: "2026-10-06",
    title: "Target runs with lead times hold the target where work lands",
    summary:
      "With delivery lead times, a target scenario now keeps the network just above its target in the years work is built, paying for it in the years the money falls. Before, it kept committing the solved amount, and a target out of reach on time made it buy everything allowed, so condition overshot to the mid-80s once that work landed.",
    changes: [
      "After the target year, each year decides only enough work to keep the years it can still affect at the target, judged in the year that work will be built, and never carries a year more than a point above it.",
      "Before the target year, the solved amount is still the limit, but work that would overshoot the target once built is no longer bought.",
      "When the target year comes too soon for the work to be built by it, the run aims for the earliest year it can be reached instead and says so, rather than reporting the most the rules allow.",
      "Without lead times nothing changes.",
    ],
    note: "No migration. Target scenarios with lead times give different results the next time they run, and take longer to run.",
  },
  {
    date: "2026-10-06",
    title: "Delete several scenarios in a set at once",
    summary:
      "A scenario set's table has a checkbox on each scenario for deleting several at once, like the other lists.",
    changes: [
      "Tick scenarios, or use Select all, then Delete selected. The confirmation names them and says what goes with them.",
      "Only the set's own scenarios can be deleted from its page.",
    ],
    fixes: [
      "Deleting a scenario used to delete every work plan made from it under Plan from a scenario, edits and all. If another scenario locked one of those plans, the delete failed with a database error. Those plans are now kept, unlinked from the scenario. Only the run's own funded project list goes with it.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-06",
    title: "Reach a target, then let the network deteriorate",
    summary:
      "A target scenario can stop after its target year instead of holding the target: it finds the programme that reaches the target, then shows the rest of the period with no further work. A work plan made from it holds just that programme, ready to lock into the next scenario.",
    changes: [
      "After the target year, on a target scenario: Hold the target (as before) or Do nothing — let it deteriorate. With delivery lead times, work decided by the target year is still paid for and built.",
      "Plan from a scenario takes an optional Only the first (yr), to keep just the work decided in the run's first years.",
      "A plan made from a target scenario records the annual amount the scenario solved for, not the unused budget figure stored on it.",
    ],
    note: "No migration. Every existing target scenario holds its target, as before.",
  },
  {
    date: "2026-10-06",
    title: "Copy a scenario within its set",
    summary:
      "A scenario can be copied into the set it is in, to try a variant beside the original: same settings, then change one thing and run it.",
    changes: [
      "Copy on each scenario in a set's table, and on the scenario's own page. The copy opens straight away.",
      "The copy is named after the original — “Current Funding (copy)”, then “(copy 2)” — and keeps every setting: assumptions, weightings, the assets it runs over, lead times, the work plan it locks and the treatments it may consider. It has no results until it runs.",
      "Not offered in an archived set, which takes no new scenarios.",
    ],
    fixes: [
      "Copying a whole scenario set now keeps each scenario's asset filter, lead times and locked work plan. Before, the copies ran over the whole network with the default lead times and nothing locked.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-06",
    title: "Delete several work plans at once",
    summary:
      "The Work Plans list has a checkbox on each row, like the treatment lists in Settings, for deleting several plans at once.",
    changes: [
      "Tick plans, or use Select all, then Delete selected. The confirmation names the plans and how many projects go with them.",
      "A plan a scenario locks is kept, and the confirmation and result say which scenario locks it. The list marks those plans 'locked by a scenario'.",
      "Deleting a plan from its own page works as before.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-05",
    title: "The rule editor's buttons stay in view",
    summary:
      "In the rule pop-up, Save, Save & close and Cancel now sit pinned at the bottom like every other pop-up editor's, instead of at the top beside the rule's name.",
    changes: [
      "Delete, Unsaved changes, Cancel, Save and Save & close sit in a row along the bottom of the rule pop-up, and stay there while the rule scrolls.",
      "A saved or refused message appears in that row too, next to the button that was pressed.",
      "The rules page itself is unchanged.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-05",
    title: "Resizable pop-up editors, with Save always in view",
    summary:
      "Pop-up editors (importing a work plan, editing a component, an effect, a rule and the rest) can be made bigger or smaller by dragging any corner. Their Save or Import buttons stay pinned to the bottom while the rest scrolls.",
    changes: [
      "Drag any corner of a pop-up editor to resize it. It stays centred, can grow up to the size of the window, and opens at its usual size each time.",
      "The content scrolls inside the pop-up. The row of buttons stays at the bottom, so a long import preview no longer hides the Import button.",
      "Small confirmation pop-ups, like Delete, are unchanged.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-05",
    title: "Sample import spreadsheet fixed for production",
    summary:
      "The sample work plan import that is meant to have no errors showed five on production. It named a combination production doesn't have, and two segments that aren't active there. Both sample files now use only what production has.",
    changes: [
      "Rows 9, 15 and 21 are Spot Repair on the same segments, in place of the Dig-once repair combination, which existed only locally.",
      "Row 20 uses WL-0067 instead of WL-0206 (inactive on production), and row 31 uses WL-0076 instead of WL-0253 (planned on production). Each replacement comes from the same condition band.",
      "Every other row is unchanged, and the errors file still has just its five deliberate errors.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-05",
    title: "Start a work plan from a spreadsheet",
    summary:
      "The Work Plan page can create a plan straight from an import spreadsheet — empty apart from the file's projects — instead of first making a plan from a scenario and importing into it.",
    changes: [
      "Plan from a spreadsheet, on the Work Plan page: name the plan, optionally give its start and end years and an annual budget, choose the file. Left blank, the years come from the spreadsheet's earliest and latest Year.",
      "The file is checked exactly as an import into an existing plan is, and the preview says the plan it will create. Nothing is created until you import, and then the plan and its projects are written together — a refused file leaves no empty plan behind.",
      "After importing, the page opens the new plan.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-05",
    title: "Run a scenario with a work plan's projects locked in",
    summary:
      "A scenario can lock in the projects of a work plan — committed work it takes as given rather than deciding. Each is paid for in its year, built in its build year with its treatment's effect, and its asset is left alone by the model from the year it was programmed until it is built. Results show programmed work apart from what the annual allocation bought.",
    changes: [
      "The scenario form has Lock projects from, choosing any editable work plan (not a scenario run's own programme), and Programmed work is: paid from the annual budget, so the run spends what is left, or funded on top, so the run keeps the whole budget.",
      "Every project in the plan is locked except Cancelled and Deferred ones. A combination locks as one project. Projects on assets outside the scenario's filter are left out and counted.",
      "Both engines honour the lock — the usual one and the one with delivery lead times — and so does a target-constrained run, which then solves for the allocation with the programme fixed.",
      "The Spending vs Budget chart stacks Programmed work under Annual allocation spending against the budget line; the yearly table and Total Spend split the two; a note says what was locked and how it was funded.",
      "Locked projects appear in the run's funded projects marked Programmed, with their status from the plan.",
      "A work plan a scenario locks cannot be deleted until the scenario stops locking it.",
    ],
    note: "One migration: 20261005120000_scenario_locked_work_plan — a nullable lockedWorkPlanId on scenarios. A scenario that locks nothing runs exactly as before.",
  },
  {
    date: "2026-10-05",
    title: "Programmed and build years in the work plan import, and a sample file",
    summary:
      "The work plan import takes the year a project was decided and the year it is built, not only the year it is paid for, so multi-year work arrives as it is programmed. Two sample files test the import on the sample network.",
    changes: [
      "The template has two optional columns, Programmed Year and Build Year, either side of Year (the year the money is spent). Blank means the same as Year. A project programmed after it is paid for, or built before, is an error.",
      "Work built after the plan ends imports with a note saying so.",
      "The import preview shows the programmed and build years where they differ from Year.",
      "prisma/sample-data/work-plan-import-2026-2030.xlsx: 30 projects over 2026–2030 on the sample network — replacements and rehabilitations decided a year ahead and built the year after they are paid for, dig-once repairs, lining and spot repairs — that import into any 2026–2030 plan. The …-with-errors copy adds five rows each wrong in one way, so nothing imports.",
    ],
    note: "No migration. Regenerate the samples with npm run db:sample:work-plan-import.",
  },
  {
    date: "2026-10-02",
    title: "Breadcrumbs name the sample facilities",
    summary:
      "The breadcrumb on a sample reservoir, well or pump station's page showed a long run of letters and numbers instead of the asset's code. It now reads RSV-02, and likewise on its inspections.",
    changes: [
      "Records loaded by the production SQL files have a different style of id from those the app creates, and the breadcrumb didn't recognise it as a record. It does now, so the name the page gives it is shown: the asset code, or \"Inspection — RSV-02\" on a visit.",
      "The Record Failure page names its asset in the breadcrumb too, rather than showing an ellipsis.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-10-02",
    title: "Deterioration curves for components",
    summary:
      "Each component of a reservoir, well or pump station now has its own deterioration curve, and a facility's Deterioration tab forecasts every part and the asset they make up — so it shows which part will fail first and when the asset crosses the intervention line.",
    changes: [
      "Settings › Deterioration Models has a Component curves section: one curve per component on each kind of asset (Coating System — Reservoir, Pump — Well…), edited, previewed and switched off like the material curves. They start from typical service lives — shell 80 years, floor 70, roof 45, coating and cathodic protection 20, pump 20, motor 25, well casing 60, screen 40, piping 50, controls 15.",
      "A component's forecast starts from its last inspection and is aged by the years since, so a coating rated 48 in 2019 is forecast from 2019, not as if measured today.",
      "A facility's Deterioration tab shows each component's line, the asset's condition rolled up from them year by year under its roll-up strategy, and when each part and the asset reach 25.",
      "Weighted worst case now breaks a tie in risk toward the component in worse condition. Before, the first-listed won: as a reservoir shell aged into the same risk as a failed cathodic protection system, the asset read as healthy as its shell.",
    ],
    fixes: [
      "The tie rule changes two current scores: BPS-03 28.3 → 27.5 and BPS-05 67.0 → 48.2, each now driven by its controls, which tied the piping or pump on risk but were in worse condition.",
    ],
    note: "No migration. Component curves are created the first time the Deterioration Models settings or a facility's page is opened.",
  },
  {
    date: "2026-10-01",
    title: "Correct a component's inspection findings",
    summary:
      "What was recorded for each component on a visit — its condition rating, its readings and notes — can now be corrected on the inspection's page, and a part the visit's form skipped can be recorded afterwards.",
    changes: [
      "Each component on an inspection's page has an edit button. It opens that part's form with what was entered, and saving it replaces the readings and notes.",
      "A changed rating changes the component's condition and its risk (scored with the consequence it was recorded under), its current score if this is its latest visit, and the asset's rolled-up score.",
      "Parts the visit has nothing for are listed under Not inspected on this visit, each with a button to record its findings, dated with the visit.",
      "Changing a visit's date now moves its component records, their condition readings and their risk scores with it. Before, they stayed on the old date.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-30",
    title: "Filter inspections by asset type",
    summary:
      "Now that reservoirs, wells and pump stations are inspected too, the Inspections page can be narrowed to one kind of asset, and says which kind each inspection was of.",
    changes: [
      "An Asset type filter beside the ID search: all asset types, or Waterline, Reservoir, Well, Booster Pump Station and any type added since.",
      "An Asset Type column on the grid, sortable, and in the Excel export; the export's note names the asset type it was filtered to.",
      "The column that said Type now says Inspection Type, so the two can't be confused.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-30",
    title: "The sample inspections SQL no longer skips silently",
    summary:
      "inspections.sql quietly did nothing on a database whose facilities predate their inspection forms. It now creates the missing site forms itself, and stops with a clear error if the facilities aren't there at all.",
    changes: [
      "facilities.sql only gained the reservoir, well and pump station inspection forms on 28 September; a database that took it before then has the facilities but no forms. inspections.sql skipped every type in that case with a notice the SQL console doesn't show, so it reported success and added nothing.",
      "It now creates any missing site form exactly as facilities.sql does, then records the visits.",
      "A missing asset type — facilities.sql never run — stops the whole file with an error saying so, rather than skipping.",
    ],
    note: "No migration. Re-run prisma/sql/inspections.sql in Neon's SQL editor; on production it will now add the forms and the 51 visits.",
  },
  {
    date: "2026-09-30",
    title: "Sample inspection history for the facilities",
    summary:
      "The 18 sample reservoirs, wells and pump stations now have up to three site visits each — their latest and ones five and ten years before — with the site form answered and readings for every component, so their history can be read as it would be for real.",
    changes: [
      "51 visits and 224 component findings, each with readings that agree with the rating beside them: a coating rated poor has thin film, a large failed area and poor adhesion; a failing cathodic protection system sits well short of −850 mV.",
      "The visits explain the scores rather than change them: a finding on a date a component's history already held is attached to that reading, so every current score and roll-up is exactly what it was. Older visits add earlier readings, showing each part getting worse.",
      "Each component's consequence of failure is set for the sample facility types, so component inspections on them produce risk.",
      "For production, prisma/sql/inspections.sql does the same in one transaction, after facilities.sql and components.sql. components.sql now also sets consequences on fresh installs.",
    ],
    note: "No migration. Run inspections.sql in Neon's SQL editor to load the history into production.",
  },
  {
    date: "2026-09-30",
    title: "Inspect each component on a site visit",
    summary:
      "Inspecting a reservoir, well or pump station now covers its components too: one visit, with a section for each part the asset has, recording a condition rating and the readings behind it — film thickness, CP potential, pump flow, motor insulation and so on.",
    changes: [
      "The inspection form for a facility adds a section per component after the site questions. Each has a condition rating (0–10) and that part's own readings; a part the visit didn't reach is marked not inspected and left alone.",
      "Every component type has an inspection form: tank shell, roof, floor, coating, cathodic protection, well casing and screen, pump, motor, station piping and controls. A component type added under Settings gets the condition rating alone.",
      "A part's rating becomes its condition score, and its risk is the probability that implies times the part's consequence of failure — a new setting beside its share on Settings › Asset Types (e.g. Reservoir shell 5, coating 2).",
      "The visit's page lists what was found on each component: condition, risk, readings and notes.",
      "On the asset's page each component shows its latest readings and the date, linked to the visit.",
      "Lists of inspections, the activity feed, reports and filters count a visit once, not once per component.",
    ],
    note:
      "One migration: 20260930120000_component_inspections — a nullable consequence on each asset type's components, and a link from a component's findings to their visit. Consequences reach production with the sample-data SQL in the next change; until then component inspections there record condition only.",
  },
  {
    date: "2026-09-30",
    title: "Add assets, and choose which components each one has",
    summary:
      "A reservoir, well or pump station can now be added from its tab on the inventory, and each asset's components are recorded per asset — added, described and removed on its page — because not every asset of a type has every part.",
    changes: [
      "New Reservoir (or Well, or Booster Pump Station) on that type's inventory tab opens a form built from the type: its details, a position for the map, and a checklist of the components it is made of — tick only the ones this asset has.",
      "Waterline segments are not added this way: a segment needs its geometry, which comes through Data Import.",
      "On an asset's page the Components card can add a component, edit it and remove it. A second of the same part is numbered (Pump 2) unless given its own label.",
      "Each component now records when it was installed, what it would cost to replace, and what its type describes — material, make, horsepower, coating system and so on — shown beneath its name.",
      "Removing a component says first how many condition and risk readings go with it, and the asset's score is then rolled up from the rest.",
      "The card lists the parts of the type this asset doesn't have, so a missing one is a visible choice rather than an oversight.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-29",
    title: "Sample components as a SQL file",
    summary:
      "The sample facilities' components can now be loaded into a database this machine can't reach, by pasting one generated SQL file into its console.",
    changes: [
      "prisma/sql/components.sql adds the three roll-up strategies, the 11 component types, which parts each facility type is made of with their shares, and the 79 components of the sample facilities with their condition and risk history.",
      "It is generated from the same plan the seeder uses, so the two produce identical components and scores. Regenerate with npm run db:seed:components:sql.",
      "It only adds what is missing, and leaves any facility that already has components alone, so it is safe to run twice.",
    ],
    note: "No migration. Run facilities.sql first — components attach to those facilities.",
  },
  {
    date: "2026-09-29",
    title: "Add components to an asset type",
    summary:
      "Each asset type on Settings › Asset Types now has a Components section: the parts that kind of asset is made of, with each part's share of its value, and a way to add, edit, reorder and remove them.",
    changes: [
      "Add a component to an asset type by picking one already defined (a Pump is part of a well and a pump station alike) or by describing a new one, with what it records — text, a number, a whole number, yes/no, or a choice from a list.",
      "Each component's share of the asset's value is set per asset type. The section says what the shares add up to, and warns when one is missing, because the roll-up then counts that asset's components equally.",
      "Removing a component is refused while any asset of the type has one. A component type nothing uses any more is deleted with it; one still used elsewhere is kept.",
      "Removing an attribute is refused while any component has a value for it.",
      "When a save on the Asset Types page is refused, the reason now shows inside the dialog rather than behind it.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-29",
    title: "Components, and how they roll up into an asset score",
    summary:
      "A reservoir, well or pump station can now be recorded as its parts — shell, roof, pump, motor and so on — each with its own condition and risk, and the asset's score is rolled up from them by a strategy you choose and can preview before changing.",
    changes: [
      "Component types (Tank Shell, Roof, Floor, Coating System, Cathodic Protection; Well Casing, Pump, Motor, Well Screen; Piping, Controls) are linked to Reservoir, Well and Booster Pump Station, each link with a default share of the asset's value.",
      "Components keep their own history: condition measurements, risk assessments and inspections can belong to one component. Everything that reads an asset's own condition or risk — dashboards, scenarios, the work plan, reports, the map, filters — ignores component rows, so no existing number moves.",
      "Settings › Component Roll-up picks how components become one asset score: weighted worst case (the default — the highest-risk component governs outright once it is 25% of the asset, a figure you can change), replacement-cost weighted average, or simple average. The organization has a default and an asset type can override it.",
      "Every change there is previewed first: which assets would score differently, before and after, largest change first. Nothing is saved until you apply it.",
      "The facility tables on Assets show the rolled-up condition and risk with the strategy that produced them, and each asset's page has a Components card showing each part's share and score and which one drove the result.",
      "Sample components for the 18 facilities, with a failing cathodic protection system, a corroded shell and a tired roof so the three strategies visibly disagree.",
    ],
    note:
      "Two migrations: 20260929120000_asset_components and 20260929130000_rollup_strategies. Both only add tables and nullable columns. Sample components are not loaded into production by the deploy.",
  },
  {
    date: "2026-09-29",
    title: "One condition target on a scenario, and none if you don't want one",
    summary:
      "A scenario had a Condition Target and, in target mode, a separate Target Condition — the same idea twice, doing different things. It now has one, and a budget scenario can have none.",
    changes: [
      "One Condition Target field. On a target-constrained scenario it is the goal, with Reach it within beside it. On a budget-constrained one it is optional — tick Show a condition target to draw it on the chart and count the segments below it.",
      "On a budget scenario the target is only a reference now: moving it moves the line and the Below Target count, never what the money buys. It used to also decide which segments the strategy looked at and what counted as enough work, so changing a line on a chart quietly changed the funding.",
      "In its place, a budget run's treatment rules judge work against 70, the start of the Good band — what every budget scenario used by default already.",
      "A target scenario saved while there were two fields keeps the goal it was aiming at.",
    ],
    note:
      "No migration. Budget scenarios with the default Condition Target of 70 give identical results. A budget scenario whose Condition Target was set to something else will fund differently when next run, because its rules now use 70.",
  },
  {
    date: "2026-09-28",
    title: "Hold a target once it is reached, and say plainly what the ramp spends",
    summary:
      "A target-constrained run no longer slides away from its target after reaching it, and its spend card no longer implies the full solved amount is spent in years where the work ran out.",
    changes: [
      "In a target run, a treatment also counts if it lifts its segment by at least 5 condition points. Holding an average means working on segments just under it, and almost nothing lands one of those all the way on the target in a single visit — so the run reached its target and then slid, with money available and nothing it was allowed to buy. On the sample network, a target of 80 now holds at 80.0 for a decade where it used to fall to 78 within five years, and ends at 78.6 rather than 75.5.",
      "Budget runs keep the old rule unchanged. It stops a fully committed budget re-patching the same pipes every year, which a target run cannot do: it stops buying as soon as the target is met.",
      "The spend card says which years spend the solved amount in full, and that the rest run out of work the rules allow — “Reaching 80 by 2030 needs $37.2M a year in 2026–2027 … 2028–2030 spend only $3.0M–$10.1M” — rather than “$37.2M a year to 2030” over years that spent a tenth of it.",
      "It also says when the target is reached earlier than asked.",
    ],
    note: "No migration. Target runs produce different results after this change — re-run them to see it. Budget runs are unaffected.",
  },
  {
    date: "2026-09-28",
    title: "See what a target costs each year",
    summary:
      "A target-constrained scenario now shows its spend year by year in its own card near the top of the page, instead of leaving it to a column in a table below the settings.",
    changes: [
      "An Annual Spend to Reach card on every target run: what it takes to reach the target, what holding it costs a year afterwards, and the whole run's total.",
      "A bar per year, coloured by phase — up to the target year, and after it — with a table beneath giving each year's exact spend, condition and how many segments are still below the target.",
      "The condition chart's target line is the target the run solved for, rather than the per-segment Condition Target, where the two differ.",
      "The Spending vs Budget chart is no longer shown on a target run, which had no budget to compare its spend against.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-28",
    title: "Ask what a target costs, instead of what a budget buys",
    summary:
      "A scenario can now be constrained by a target rather than a budget: name the condition and the year it has to be reached, and the run works out what that takes a year.",
    changes: [
      "A Constrained by choice on every scenario. A budget is what it has always done. A target asks the question the other way round — reach WCI 70 by year five — and the annual amount becomes the answer instead of the input.",
      "The amount is found by running the scenario repeatedly and halving in on it, because what a budget buys depends on what it bought last year. Dividing the cost of doing it in one year by five is wrong in both directions at once, and by a lot: on the sample network, hitting 60 in five years costs $5.0M a year, where that division would have said $3.3M.",
      "Spending is flat up to the target year. Without delivery lead times, the years after it spend only what deterioration takes back — on the sample network, about a twentieth of the ramp — so the target is held rather than overshot.",
      "A target the treatment rules cannot reach is reported as unreachable, with the best the network could do and what that would have cost. No rule is bypassed to make a target.",
      "With delivery lead times, the amount solved for is what has to be committed each year, and the run keeps to it after the target year rather than easing off — holding a target through a delivery pipeline means committing money years before the shortfall it answers is visible.",
      "The lead times choice now names the organization's default rather than claiming no delay, which is what it meant only when there was no default to follow.",
    ],
    note: "No migration. Existing scenarios are budget-constrained, which is what they have always been.",
  },
  {
    date: "2026-09-28",
    title: "A scenario can be run over part of the network",
    summary:
      "A scenario can now name a saved filter, and then covers only the assets that filter matches — with every condition, backlog and risk figure being that group's rather than the whole network's.",
    changes: [
      "An Assets choice at the top of a scenario's settings, offering the filters saved under Settings → Filters. Leaving it on “The whole network” is what every scenario did before, so nothing already saved changes.",
      "The scenario page says which filter a run covered, above the numbers it produced, and the comparison grid marks a scenario that only covers part of the network — two such scenarios are not comparable on condition without knowing it.",
      "A filter a scenario runs over cannot be deleted; the refusal names the scenarios using it. Deleting it would quietly widen them back to the whole network and change what their stored results mean.",
      "A filter that matches nothing is refused at run time with that said plainly, rather than producing a run over no assets.",
    ],
    note: "One migration. Existing scenarios are unaffected — no filter means the whole network, exactly as before.",
  },
  {
    date: "2026-09-28",
    title: "Reservoirs, wells and pump stations can be inspected",
    summary:
      "Each facility type now has its own inspection form, and the inspection screen asks the questions belonging to whatever is being inspected rather than always asking a pipe's.",
    changes: [
      "Three new forms, with the questions each kind of asset is actually walked through: a reservoir's roof, coating, vents and sediment; a well's column, casing, sanitary seal and specific capacity; a pump station's pumps, power, surge protection and standby generator.",
      "Recording an inspection now starts by choosing what is being inspected — every kind of asset, grouped by type — and then asks that type's questions. The picker offered only waterline segments before, which is why the other forms could not be reached.",
      "A type with no form says so and links to where one is added, rather than showing a form that does not belong to it.",
      "An inspection of a reservoir is labelled a reservoir rather than a segment.",
    ],
    fixes: [
      "An inspection recorded against anything other than a waterline would have been scored on waterline weights and filed under the waterline condition index. The score now comes from the model belonging to the asset's own type; a type with no model records the answers and says plainly that no condition score is derived from them.",
    ],
    note: "No migration. The facility forms are part of the sample facilities, so an instance that already loaded those can re-run the same script or SQL to pick them up.",
  },
  {
    date: "2026-09-26",
    title: "Asset types, with their attributes and forms in one place",
    summary:
      "Settings → Configuration is now two cards, Asset Types and Inspection Templates. An asset type shows what it records and what is inspected on it, and both can be added from the type itself.",
    changes: [
      "Two cards on Settings → General instead of one. Asset types and inspection forms are different jobs, and the single screen meant scrolling past every type to reach a form.",
      "The section is called Asset Types rather than Water Types, and a type is a type rather than a class.",
      "Adding a type happens in a pop-up from the button at the top, instead of a form sitting under the list. It says what is required, and saving closes it.",
      "Each type lists the attributes recorded against it — label, code, data type, unit, whether it is required, and how many assets have a value — with Add, Edit and Delete beside them. Deleting is refused while values are recorded, and says how many.",
      "Each type also lists its inspection forms, with a button to add one and the active toggle in place.",
      "Attributes for anything other than a waterline could be seeded but never seen: the Fields screen lists the waterline's and nothing else, so a reservoir's capacity had no screen at all. It does now, on the type itself.",
    ],
    note: "No migration. A role's existing permission for Configuration carries over to both new cards until it is set on them directly.",
  },
  {
    date: "2026-09-22",
    title: "Say what is missing, close when saved, and spin when opening",
    summary:
      "Three fixes from using the app: the lead times editor is now a pop-up that closes when you save, it says what is stopping you saving, and clicking a work plan shows the spinner straight away.",
    changes: [
      "Editing lead times happens in a pop-up, like treatments and rules. Saving closes it, so the list behind it is what you are left looking at — before, the form stayed open with what you had just saved still in it, which read as nothing having happened.",
      "The name is marked required, and anything stopping the save is listed beside the button rather than leaving a disabled button with no explanation.",
      "Clicking a work plan, a scenario, a segment, an inspection, a report or a scenario set now shows the spinner within a second. The indicator existed but never appeared on these pages, because a loading state has to sit in the folder whose page is being waited for.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-22",
    title: "Show when work is paid for and when it is built",
    summary:
      "A plan made from a scenario with delivery lead times now says, for every project, the year it was decided, the year it is paid for and the year it is built — and the money and the work are charted separately.",
    changes: [
      "Two new columns on a work plan, Decided and Built, shown only on a plan whose work is not all done in the year it is paid for. A project built after the plan's last funded year is marked.",
      "Two charts instead of one: Spending by Year, when the money leaves the budget, beside Work Built by Year, when the network actually improves. The gap between them is the delivery time.",
      "Running a plan takes each project's money in the year the plan pays for it and applies the work in the year it is built, then carries on past the last funded year so work still under way is counted rather than lost.",
      "Moving a project moves its whole schedule — decided, paid and built shift together, because the lead time is a fact about delivery rather than about the year.",
      "A cost spread over years is now spread on the plan too: the row says “$71K in 2026, $644K in 2031”, and each year's total is the money that actually leaves it. Before this a year could be flagged over budget for money it did not spend.",
      "A scenario's funded projects list, and its export, carry the same three years.",
      "Fixed: making an editable plan from a scenario ignored its delivery lead times, so the plan disagreed with the run it came from about when work happens.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-22",
    title: "Scenarios can programme work years before it is built",
    summary:
      "A scenario can now be given delivery lead times, and then it decides work in one year, pays for it in another and improves the network in a third — judging every option against the segment it will meet in the year it would be built.",
    changes: [
      "Choose a lead time set on a scenario. Without one, nothing changes: a scenario decides, pays for and builds in the same year, exactly as before, and every existing scenario still does.",
      "With one, a renewal decided in 2026 can draw its money in 2028 and improve the network in 2032. Each year's budget is held to, whichever year's decision spends it.",
      "Work is judged against the future it will meet. A replacement is scored on the condition its segment is forecast to have in the year it would be built, which is what lets the model programme one before the pipe needs it.",
      "A segment holds one project at a time, from the year it is decided until the year it is built. A larger project can replace one not yet built, and the money it had reserved goes back to the years it came from.",
      "The run then goes round again to spend what came back, and says how many times it went round and whether the last pass was still finding work.",
      "Every project records all three years, and a scenario's work plan says so: “Programmed in 2026, paid for in 2031, built in 2032.”",
      "Work paid for inside the run but built after it ends is reported rather than dropped — a line under the results says how much.",
    ],
    note: "One migration: a lead time set on a scenario, and a programmed year and build year on work plan rows. Both are optional and nothing existing changes.",
  },
  {
    date: "2026-09-22",
    title: "Write down how long work takes to deliver",
    summary:
      "A new Settings card, Delivery Lead Times: how many years after work is decided its money leaves the budget, and how many more before it is built. Nothing runs against it yet — this is the first piece of teaching scenarios that a replacement is programmed years before anyone digs.",
    changes: [
      "Named sets, like the weightings: a default per category and an exception for any treatment that differs. Both figures count from the year a scenario decides to do the work, so Repair 0 and 0 means decided, paid for and built in the same year.",
      "Each row says what it means in plain years — “Decided in 2026: paid in 2028, built in 2032” — so a set can be checked against how your own projects actually run.",
      "A category's cost can be split across years where that is how it is really paid, such as 10% for design now and 90% at construction.",
      "One set can be the default, and the default can be cleared to go back to everything happening in the year it is decided.",
      "Nothing uses these yet: scenarios still decide, pay for and build in one year. The engine that spends by them is the next piece of work.",
    ],
    note: "One migration: two new tables, lead_time_sets and lead_time_overrides. Nothing existing changes.",
  },
  {
    date: "2026-09-22",
    title: "Import programmed work into a work plan from a spreadsheet",
    summary:
      "Work that is already committed — a main under next summer's road scheme, a job out to tender — can now come into a work plan in bulk from an Excel or CSV file, checked row by row before anything is written.",
    changes: [
      "An Import button on any editable work plan, beside Add work. Choose a file and every row is checked against the plan and the treatment library; the preview shows what would be imported, what is already there, and anything wrong, with nothing written until you press Import.",
      "One row per project: Asset ID, Treatment and Year are required; Cost, Status, Funding and Notes are optional. A blank cost is priced from the library, a given one is used as it is.",
      "The Treatment column takes a treatment or a treatment combination by its library name. A combination imports as one project; two rows on the same segment and year stay two projects. A name the library does not know is an error — create it in Settings first.",
      "Work already in the plan is kept. Only an exact repeat — the same work on the same segment in the same year — is skipped, so importing the same file twice adds nothing the second time.",
      "Treatments the rules refuse on a segment are imported anyway and marked, as with Add work. Imported rows carry an “imported” label, and their reasons name the file, the row and any notes.",
      "Download the template from the Import window: the columns, how to fill each one in, and every treatment and combination name the library accepts.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-21",
    title: "Show combined treatments as one project",
    summary:
      "Treatments combined on a segment now appear on a work plan as a single project — “WL-0058 - Leak Repair, Spot Repair” — instead of one row per treatment under the same asset. Click the project to see the treatments inside it.",
    changes: [
      "One line per project, with its total cost. Click the project name to twirl it open and see each treatment's share of the cost, its benefit and its status.",
      "Move, Status and Remove on a project act on all of its treatments together, so a project cannot be pulled apart by accident. To change one treatment on its own, Split the project first.",
      "The buttons now say just Combine and Split, and the plan talks about projects rather than visits.",
      "Project counts — on the plan list, the plan's summary and each year's heading — count a combined project once.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-21",
    title: "Say when something is loading, and label Combine and Split",
    summary:
      "Every page now shows a spinner while it loads, and slow buttons say what they are doing. On a work plan, Combine and Split are labelled buttons beside the treatment instead of an unlabelled icon at the far edge of the table.",
    changes: [
      "Clicking into a page that takes a moment — a work plan, a scenario, the alternatives table — shows a spinner and “Loading…” in the page area while the sidebar stays put. A page that loads quickly shows nothing, so there is no flicker.",
      "Buttons that start slow work say so while it runs and cannot be pressed twice: Run this plan (“Running the plan…”), Create plan (“Running the scenario…”), Make an editable plan and Generate Work Plan.",
      "A work plan's new Visit column, right after Treatment, holds Combine… for work that can join a visit and Split visit for work already in one — both visible without scrolling the table.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-18",
    title: "A scenario run's own plan says why it cannot be edited",
    summary:
      "The plan a scenario writes for itself is rebuilt on every run, so nothing edited there survives. It now says so at the top and offers to make the editable copy, instead of leaving you hunting for buttons that are not there.",
    changes: [
      "A “— Funded Program” plan opens with a note naming the scenario that rewrites it, and a Make an editable plan button that creates the copy and opens it.",
      "Its table is read-only to match: no Move, Status, Combine or Remove, and no Add work.",
    ],
    fixes: [
      "Combine appeared on those plans and failed with an error when used, and Add work was simply missing with nothing to explain the absence.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-18",
    title: "Combine scheduled work on a segment into one visit",
    summary:
      "Work a plan holds on the same segment — even years apart — can be put into a single visit. Mobilization is charged once, so the visit costs less than the same jobs done separately, and the page shows the saving before you commit to it.",
    changes: [
      "Combine on any row lists the segment's other scheduled work, whatever year it sits in. Pick what joins the visit and which year it all happens in.",
      "Before anything changes, it shows the visit's cost against the cost apart, what each job contributes, and what the visit does to condition and risk.",
      "Where your library already defines a combination with exactly those treatments, the visit takes that combination's name and its own mobilization figure — so the plan and the model describe the same job the same way.",
      "A visit can be split back into separate jobs, each priced on its own again and returned to the year it came from.",
      "A treatment whose rules refuse it on that segment can still be part of a visit, and the rows say so.",
    ],
    note: "No migration. Rows still name one treatment each; a visit is rows sharing a bundle, which is how a funded combination has always been stored.",
  },
  {
    date: "2026-09-18",
    title: "Add work to a plan the model did not choose",
    summary:
      "A work plan gains Add work: pick a segment, a treatment and a year, and it goes in — priced from that treatment's own rates for that segment. For jobs already committed for reasons the model knows nothing about.",
    changes: [
      "Before anything is written, the page shows what it would cost and what it would do to condition and risk, and says whether the treatment's rules allow it there.",
      "Work the rules refuse can still be added. The warning names the rule that refuses it, the button reads Add anyway, and the row is marked “forced” with the rule recorded against it. Work the rules allow is marked “added”.",
      "Rows can be removed, with a confirmation that says whether anything would bring them back.",
      "Added work counts in everything: run the plan and it appears in that year's spend, in the segments treated, and in what the network does. A year pushed over its budget is marked rather than prevented.",
      "Only segments the model actually runs — active ones — can be chosen, so work cannot be scheduled where no run would ever carry it out.",
      "A scenario run's own plan takes no additions, since it is rebuilt on every run; make a plan from the scenario and add to that.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-18",
    title: "Run a work plan and see what your edits did",
    summary:
      "A work plan can now be run as it stands: the work happens in the years it is scheduled, the network ages around it, and the page reports condition, failures and spend against the scenario the plan came from. Moving a job later now has a visible price.",
    changes: [
      "“Run this plan” on a work plan applies each scheduled visit in its year — treatments bundled on one segment mobilize once, as they did when funded — then reports each year's spend against that year's budget, segments treated, average condition and expected failures.",
      "Where the plan came from a scenario, the scenario's own figures sit beside it: final condition, failures and spend, and a per-year condition column. An unedited plan reproduces its scenario exactly, which is the check that the two agree.",
      "A year scheduled over its budget is marked rather than prevented — the schedule is yours, and the overspend is something to argue for.",
      "Anything that cannot be carried out — a segment that has left the network, a treatment removed from the library, work with no price — is listed rather than quietly dropped.",
      "A plan measures itself against the budget it was created with, rather than today's organization-wide figure.",
    ],
    note: "No migration. Running a plan changes nothing: it reports.",
  },
  {
    date: "2026-09-18",
    title: "Money charts had an axis of zeroes",
    summary:
      "Allocation by Year on a work plan, and Cost by Treatment on Treatment Planning, drew their vertical axis as 0, 0, 0, 0 — the real figures were there but cut off.",
    changes: [
      "The axis now reads the way the tooltip does — $0, $2.0M, $4.0M — and is given as much room as its labels need.",
      "Charts that count things are unchanged.",
    ],
    fixes: [
      "The axis had a fixed 40-pixel gutter and no formatting, so a value like 4,000,000 was drawn into a space that could not hold it and lost its leading digits, leaving what looked like a column of zeroes.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-18",
    title: "Make a work plan from a scenario, and keep your edits",
    summary:
      "Work Plan gains “Plan from a scenario”: it takes what that scenario funds, year by year, as a plan you can change. The scenario decides what is worth doing; the plan is where the work is moved about.",
    changes: [
      "Choose a scenario and a name. The plan holds the run's funded work, with each row saying why it was chosen and what it was scored — nothing is worked out a second time.",
      "The plan keeps the scenario's budget and growth as they were when it was made, so a year can be shown as over or under its money once work has been moved.",
      "Re-running a scenario no longer touches plans made this way. The plan a run writes for its own record is still replaced each time, and is now marked “run's own” in the list so the two are not confused.",
      "Generating a plan without a scenario is unchanged and still available underneath.",
    ],
    note: "1 migration, adding three columns to work plans. Existing plans linked to a scenario are marked as that run's own record, which is what they were.",
  },
  {
    date: "2026-09-18",
    title: "Copy a scenario set from Scenario Planning, choosing its scenarios",
    summary:
      "A Copy Scenario Set button sits beside New Scenario Set. Pick the set to copy from a dropdown, then pick which of its scenarios come with it — all ticked to start with.",
    changes: [
      "Each set in the dropdown shows its years and how many scenarios it holds, so the right one is picked without opening it first.",
      "Select all and Clear are there for a long list. Unticking everything copies the set by itself, and the button says so: it reads “Copy set and 3 scenarios”, or “Copy set only”.",
      "The copy keeps the window and everything each scenario is set to consider, but none of their results — it has not run. It starts as a Draft whatever the original was, and opens as soon as it is made.",
      "Copying from a set's own page is unchanged and still takes everything in it.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-17",
    title: "Work plans buy work the same way scenarios do",
    summary:
      "Work plan generation now uses the same rule scenarios were moved to last week: every option on every segment is scored, and each year buys the best next step up anywhere on the network. On the seed network, the same five years and the same $4M a year fund 187 segments instead of 121 and leave the network 4.6 WCI points higher.",
    changes: [
      "A plan used to pick one treatment per segment up front — whichever saved the most over the asset's life — and then rank those against each other. A segment's cheaper options were never on the list, so a relining or a dig-once bundle could be the right answer and never get compared with the replacement that beat it on paper.",
      "Every applicable option on every segment is now scored the same way Treatment Planning ranks and scenarios buy: criticality × scale × category weight × expected benefit ÷ cost. The plan buys the best next step up anywhere on the network, whether that is a first fix on one segment or a move from a patch to a relining on another, until each year's money runs out.",
      "Measured on the seed network over five years at $4M a year: 187 segments funded rather than 121 for slightly less money, 3,608 condition points restored rather than 2,612, $15.1M of life-cycle saving rather than $7.7M, and the network 56.6 WCI at the end rather than 52.0. 48 of the 187 projects were an upgrade over a cheaper option on the same segment — something the old rule could not express.",
      "The Generate a Work Plan form gains a Category weighting, chosen beside the objective weighting instead of silently taken from the organization's default. It decides both how far the plan leans toward each kind of work and the most of any year one kind may take, and the plan now records which set it used.",
      "Each item's Why now reads in the terms it was actually chosen by — the five numbers behind its priority, and, where the plan bought an upgrade, which cheaper option it was chosen over and what it added per extra dollar.",
      "Work that pays for itself no longer goes first as a tier; life-cycle saving still counts through Expected Benefit, as it does for scenarios.",
    ],
    fixes: [
      "A plan generated for a scenario would have been silently deleted by that scenario's next run, which rebuilds its own funded programme. Generating from a scenario was never reachable from any screen and is now gone: the work plan a scenario produces is the run's own selection, year for year.",
      "The category weighting a plan was generated with was never recorded, so Settings always showed nothing using it and would have let it be deleted without warning.",
      "A freshly set up demo never got its 5-Year Capital Work Plan, though the setup said it had. The step before it runs the funding scenarios, and each of those leaves a programme of its own behind, which was enough to convince the next step that a work plan already existed. A scenario's programme is a 20-year forecast rebuilt on every run; the capital work plan is the five years you would take to a board, and the only one whose Move and Status controls survive.",
    ],
    note: "No migration. Existing work plans were built by the old rule and are left exactly as they were — generate a new one to see the new one. The Priority figure on a plan's items is now the same Priority Score the rest of the system shows, so it is not comparable with the 0–100 figure older plans carry.",
  },
  {
    date: "2026-09-17",
    title: "Criticality is worked out again each year of a scenario",
    summary:
      "A scenario used to read each segment's criticality once and hold it for the whole run. A formula that reads condition, age or risk now follows the network as the run changes it, so a segment treated in year three stops scoring as the pipe that needed treating.",
    changes: [
      "Each year, before the year's work is chosen, every segment is rescored from its current condition, its age that year, and the risk the run computes for it. Relining a segment at WCI 23 now drops its criticality the following year instead of leaving it at its starting value for twenty years.",
      "A scenario that names its own criticality formula now runs its simulation with that formula. Previously the choice only affected work plans and the ranking, and the simulation quietly used the stored scores.",
      "Nothing changes for an asset type with no formula, or for a formula written only over what an asset serves: those scores do not move during a run, and results are identical.",
    ],
    note: "No migration. Scenario results already stored were calculated the old way — re-run scenarios to pick this up.",
  },
  {
    date: "2026-09-17",
    title: "Scenarios buy work by incremental benefit/cost",
    summary:
      "Scenarios now choose each year's work by what each step up adds for its extra cost, across every category at once, with a category funding plan's percentages acting only as limits. On the seed network, Current Funding ends 2.3 WCI points higher with 29 fewer segments below target and $19.6M less spent.",
    changes: [
      "Each segment's options are laid out cheapest first, and each is scored on the benefit it adds over the next cheaper one, divided by the extra it costs. The year buys the best next step anywhere on the network — a first fix on one segment, or an upgrade from a patch to a relining on another — until the money runs out.",
      "Previously each option was ranked on its own benefit ÷ cost, which almost always picked the cheapest option on a segment and rarely let a larger job that was well worth its extra cost compete.",
      "A category funding plan's percentages are now limits, not a spending order. No category takes more than its share; an upgrade that moves a segment into another category counts its whole cost there. The order categories are listed in no longer matters, so the Category Funding editor drops dragging and arrows.",
      "Combinations are no longer preferred automatically, and work that pays for itself no longer goes first as a tier. A combination is bought when what it adds is worth it; life-cycle saving still counts through Expected Benefit.",
      "The Alternatives page and its Excel export gain an Incremental score — what the option adds, and which option it is measured over. Two outcomes are new (“Larger option funded on this segment” and “Another option gives more for the money”) and two are gone (bundle chosen, segment already treated).",
      "Measured against each category funding plan applied to Current Funding, the new rule had the highest final WCI, fewest segments below target and fewest failures every time.",
    ],
    note: "No migration. Stored scenario results were calculated with the old rule — re-run scenarios to see the new ones. Work plans still use their own, older allocation and are unchanged.",
  },
  {
    date: "2026-09-17",
    title: "Copy or delete several prices at once",
    summary:
      "The Treatment Costs grid gains the same checkboxes, Select all, Copy selected and Delete selected as the other treatment lists, working across treatments.",
    changes: [
      "Deleting a price asks first and says what happens: assets it priced are charged by the next price down whose rule matches, ending at the treatment's fallback.",
      "A treatment's fallback — its one price with no rule — is never deleted or copied, since every treatment needs exactly one. The confirmation and the result list any that were kept and why, so Select all is safe.",
      "A copy is placed directly below its original with the same rule, named “(copy)”. Because the first matching price is charged, the copy is not used until you change its rule, so copying changes no price anyone pays.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-17",
    title: "Effects, rules and prices open in a pop-up",
    summary:
      "On the Treatment Effects and Treatment Rules pages, clicking an item or New opens the editor in a pop-up instead of a section further down the page. On Treatment Costs, clicking a treatment opens its prices in a pop-up rather than leaving for the treatment's page.",
    changes: [
      "Each pop-up has Cancel (or Close when nothing changed), Save, and Save & close. Delete is in the pop-up on the Effects and Rules pages.",
      "A new effect or rule written on its own page says Create & close; written from a treatment it still says Create & add, since it joins that treatment.",
      "The prices pop-up is the same editor as a treatment's What it costs section: add, reorder and remove prices, and write a rule without leaving — it appears in the price's rule list straight away.",
      "A role that can view prices but not change treatments gets a link that lands on the What it costs section of the treatment, not the top of the page. Any section can now be linked to this way.",
      "Old links that opened an effect or rule (…?effect= or …?rule=) now open it in the pop-up.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-17",
    title: "Copy several treatments, combinations, rules or effects at once",
    summary:
      "Every list with checkboxes (Treatments, Treatment Combinations, Treatment Rules and Treatment Effects) gains Copy selected beside Delete selected. Copies are named “(copy)”, then “(copy 2)” and so on.",
    changes: [
      "Rules and effects copy with everything they hold, attached to nothing — so a copy changes nothing until you use it. Copy a shared effect or rule, change the copy, and add it where it applies without touching the original.",
      "A treatment copies with its definition, rule arrangement and blocks, prices in order, and effects. Because it qualifies wherever the original does, it asks first and says so. Work plans, scenario option lists and combination memberships are not copied.",
      "A combination copies with its members, gating rules and mobilization, and starts disabled so the same bundle is not offered twice. Change it, then enable it.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-16",
    title: "Alternatives explain their outcomes, and say what is filtered",
    summary:
      "Every reason an alternative was not selected now comes with a plain description of what it means, and the filters on the Alternatives page are labelled so it is clear what each set of chips narrows and what is currently applied.",
    changes: [
      "Hover an outcome in the table, or a reason chip, to read what it means. “What each outcome means” opens a key listing every outcome in view with its description and count.",
      "Reasons are grouped by where in the year's run they stopped an option: ruled out before scoring, scored but would not achieve enough, or ranked but not funded.",
      "The filters sit in labelled rows (Outcome, Category, Why not selected), and every chip shows how many alternatives it covers.",
      "A summary line lists each active filter in words, for example “Category: Repair”, with an × to remove just that one, and Clear all.",
      "The Excel export gains a “What the Outcome Means” column.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-16",
    title: "Write and edit rules without leaving the treatment",
    summary:
      "On a treatment, clicking a rule or writing a new one now opens the rule editor in a pop-up over the treatment, the same way effects do. Cancel, Save, or Save & close put you back exactly where you were, with no need for the browser's back button.",
    changes: [
      "Click any rule's name under “When it can be used” to edit it in a pop-up, including the test against real segments.",
      "Each group, and the blocks, has a Write a new rule button. The rule you create is added where you started it, as an unsaved change like picking an existing rule. A rule written as a block always goes with the blocks.",
      "“Write a rule” under “What it costs” opens the same pop-up; the new rule is then offered in each price's rule list.",
      "Writing rules and effects follows their own permissions: a role that can edit treatments but not rules sees rule names as links to the Treatment Rules page instead of the editor.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-16",
    title: "Treatment effects, written once and shared",
    summary:
      "What a treatment does to condition, failure probability and remaining life is now a named Treatment Effect, kept in its own library like Treatment Rules and added to as many treatments as it applies to. A treatment can carry several, and they combine.",
    changes: [
      "A new Treatment Effects card on Settings › Modeling lists every effect, which treatments use it, and lets you write, edit or bulk delete them. An effect still in use cannot be deleted.",
      "A treatment's “What it does” section now mirrors “When it can be used”: add an existing effect by search or from the dropdown, remove one, or write a new one — and it shows the combined result the model uses.",
      "Writing or editing an effect from a treatment opens it in a pop-up over the treatment, with Cancel, Save, and Save & close, so you never lose your place. A new effect is added to the treatment as it is created.",
      "Several effects combine the way a treatment combination merges its members: the highest reset wins, point gains add, failure multipliers multiply, and the longest life extension wins.",
      "Every existing treatment's effect was turned into a named effect, named as its Effect column read on the Treatments grid (for example “resets to 100 · ×0.05”). Treatments with identical effects now share one — Replacement and Upsizing, for instance.",
    ],
    note: "1 migration (creates the effects tables and converts existing treatments). Model results are unchanged — checked by comparing the treatment definitions, 1,364 ranked options and a full Current Funding run before and after.",
  },
  {
    date: "2026-09-15",
    title: "Delete several treatment rules at once",
    summary:
      "The Treatment Rules page gains the same bulk delete as Treatments and Treatment Combinations: a checkbox on each row, Select all, and Delete selected, with a confirmation first.",
    changes: [
      "Tick rules, or use Select all, and press Delete selected. A rule still in use is kept, and the confirmation lists each kept rule with what it is still doing — so Select all is a safe way to clear out rules nothing uses.",
      "The Used by column now shows everything that relies on a rule: the treatments it gates, and also the combinations it gates and the prices it picks, which were not shown before.",
    ],
    fixes: [
      "Deleting a rule that gated a treatment combination used to succeed silently, quietly widening where that combination was offered — the exact harm the check on treatments exists to prevent. It is now refused in the same way, naming the combination.",
      "Deleting a rule that only a price used failed with a raw database error. It is now refused with a sentence saying which price still depends on it.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-15",
    title: "Delete several treatment combinations at once",
    summary:
      "The Treatment Combinations page gains the same bulk delete as Treatments: a checkbox on each row, Select all, and Delete selected, with a confirmation first.",
    changes: [
      "Tick any number of combinations, or use Select all (or the checkbox in the header), and press Delete selected. The count of what is ticked is shown beside the button.",
      "Nothing stops a combination being deleted, so the confirmation warns about what does happen: any scenario that chose it in its option list loses it without saying so, and the dialog names those combinations and how many scenarios chose each.",
      "It also says what does not change: the combination's treatments stay in the library and are still offered on their own, and work plans already generated keep their rows.",
      "Treatments and Treatment Combinations now share one implementation of selecting and bulk deleting, so the two behave identically.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-15",
    title: "Delete several treatments at once, and every delete now asks first",
    summary:
      "The Treatments page gains a checkbox on each row, Select all, and Delete selected. And across the whole application, every delete button now asks for confirmation before anything is deleted.",
    changes: [
      "Treatments: tick any number of treatments and press Delete selected, or use Select all (or the checkbox in the header). The count of what is ticked is shown beside the button.",
      "The confirmation names what will go and what will not. A treatment a work plan still uses cannot be deleted, so the dialog lists those separately as kept, and says which combinations lose a member.",
      "Anything that could be deleted is; anything that could not stays, and the message afterwards names it and says why — so a partial result is never mistaken for a complete one.",
      "Every other delete now asks too: treatments one at a time, combinations, rules, criticality formulas, scale factors, benefit and category weightings, funding plans, metrics, failure types, Condition Index components, inspection and inventory fields, saved filters, wishlist items, scenarios, scenario sets and work plans.",
      "Each confirmation says what is being deleted and anything it takes with it, or why the delete will be refused. Keyboard focus starts on Cancel, so a stray Enter backs out rather than deletes; Escape also cancels.",
      "Roles already asked before deleting, and keep their own confirmation step.",
      "Removing a row inside an editor that still needs saving — a price, a condition, a filter chip — does not ask, because nothing is deleted until Save, and Discard puts it back.",
    ],
    note:
      "No migration. Checked on the seed network: ticking two disposable treatments with Coating deleted the two and kept Coating, naming the 190 work plan projects that use it; with Select all the dialog split 4 deletable from 9 in use, and cancelling left all 13.",
  },
  {
    date: "2026-09-15",
    title: "Follow one segment through every year of a scenario",
    summary:
      "The Alternatives page gains an All years view, for one segment at a time: every option the run weighed on it, year by year, showing when it was funded, when it was passed over, and what had changed by then.",
    changes: [
      "An All years chip beside the year picker, and a small calendar link on every row — so the way in is from the segment you are already looking at.",
      "A Year column, oldest year first, with the options inside each year still in Priority Score order. On the seed network, WL-0197 weighs 111 alternatives over twenty years and is funded in 7 of them.",
      "Reading down a segment's rows is the point: WL-0197 sits at WCI 32.8 in 2026 and takes a dig-once bundle; by 2027 it is at 42.1 and its cheap repairs no longer do enough; in 2032 it takes the bundle again, and by 2042 a leak repair is the best thing on the whole network.",
      "A segment picker for choosing another one, and Export for just that segment across every year.",
      "Search, the filters and the sorting work the same as in a year view. All of a segment's rows are shown rather than the first hundred.",
      "All years is offered one segment at a time on purpose: the whole run is over twenty thousand rows, which is what Export all years is for.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-15",
    title: "Funded bundles were missing from a scenario's project list",
    summary:
      "When a scenario funded a treatment combination, the combination never reached its Funded Projects list — though its cost was still counted in the yearly spend. Bundles are now stored as one row per treatment, with the cost divided between them.",
    fixes: [
      "A project row names one treatment, and a bundle is named after none of them — so matching the bundle's name against the treatment list found nothing and the row was quietly dropped. On the seed network's Current Funding scenario that was 780 of 1,596 rows: every bundle the twenty-year run bought, absent from the list while its money appeared in the totals.",
      "The list was therefore short of work the scenario had paid for, and the costs in it did not add up to the run's spend. They do now: 1,596 rows totalling $107,032,693, which is the run's total spend to the dollar.",
    ],
    changes: [
      "A funded bundle is stored the way the work plan generator already stored one: a row per treatment in it, each labelled “part of Dig-once repair”, sharing the visit's condition and risk figures.",
      "The bundle's cost is divided between its treatments — each member's own unit cost, with the single mobilization charge going to the member whose rate set it — so the rows add up to exactly what the bundle cost.",
      "Funded Projects and its Excel export both show which bundle a row belongs to.",
    ],
    note:
      "No migration. Existing scenario results keep their short project lists until the scenario is re-run; re-running rebuilds the list from the same figures. Nothing about what a scenario funds or what it costs has changed — only what was recorded about it.",
  },
  {
    date: "2026-09-15",
    title: "See every alternative a scenario weighed, year by year",
    summary:
      "A scenario now has an Alternatives page: every treatment and combination it considered in each year, in Priority Score order, marked selected or not with a few words saying what stopped it.",
    changes: [
      "One year at a time, with a year picker showing how many options each year funded. A year on the seed network is around 1,400 alternatives across 215 segments.",
      "Search as you type, filter by category, by outcome, or to just the selected or just the passed-over, and sort on any column. Priority Score order is the default, because that is the order the year's money was offered to them.",
      "Options ruled out before scoring are included rather than hidden — locked out by a retreatment interval, on a segment the strategy passed over, not in the scenario's chosen options. They have no Priority Score, and sort last either way.",
      "The outcomes in a few words: Selected · Better option on this segment · Bundle chosen on this segment · Segment already treated this year · Year's budget spent · Category budget full · Within its retreatment interval · Would not do enough · Below the effectiveness floor · Segment not eligible this year · Assess and Retire are not funded here · Not in this scenario's options · Category not in the funding plan · Could not be priced.",
      "Export the year, or the whole run, to Excel.",
      "Each year is built on what the year before left: a segment treated in 2026 shows its improved condition and a different score in 2027, and one left alone shows a year of deterioration. On the seed network, WL-0197 is at WCI 32.8 in 2026, is funded a dig-once bundle, and appears at 42.1 in 2027.",
    ],
    note:
      "No migration. The page runs the scenario again with the current library rather than storing the trace — a row per option per segment per year is over twenty thousand rows for one scenario, and it would be stale the moment a cost changed. It takes a few seconds to load. Checked against the stored run: every treatment the scenario funded appears in the trace as Selected, and every row carries an outcome.",
  },
  {
    date: "2026-09-15",
    title: "Duplicate a scenario set",
    summary:
      "A Duplicate button on a scenario set copies the set and every scenario in it, so a variant can be made by changing one thing rather than rebuilding the whole comparison.",
    changes: [
      "Duplicate is at the top of a set's page, beside Run all. It copies the description, base year and planning period, and every scenario in the set — each with its budget, strategy, weightings, funding plan and the treatments it may consider.",
      "Results are not copied. The copies have never run, and carrying the original's numbers across would be a lie that lasts until someone notices the figures never change. The copy opens with its scenarios marked Not run.",
      "The copy is a Draft whatever the original's status, because it has not been reviewed or approved.",
      "Names number themselves: “2027 Capital Plan (copy)”, then “(copy 2)”. A copy of a copy numbers from the original name rather than stacking the word.",
      "The original set and its scenarios are untouched.",
    ],
    note:
      "No migration. On the seed network, running a copy reproduced the original's figures exactly — 70.3 WCI and 78 failures against the same window — which is what says the copy carried every setting across.",
  },
  {
    date: "2026-09-14",
    title: "Model Results describes the run a scenario actually made",
    summary:
      "Model Results re-runs a scenario to trace each segment from its starting band to its ending one, but it was re-running a simpler version of the scenario. It now uses exactly the same inputs as the scenario's own run, so the two agree.",
    fixes: [
      "Model Results used only the treatment library. It ignored the scenario's treatment combinations, benefit weighting, category weighting, funding plan, which treatments it may consider, and the configured deterioration curves — so its condition flow could describe a quite different plan from the one on the scenario's page.",
      "On the seed network the gap was large: Current Funding showed an average WCI ending at 75.0 on Model Results against 72.3 on the scenario, and Reduced Funding showed 61.1 against 72.0. Both now match to the decimal.",
    ],
    changes: [
      "The inputs to a run are now gathered in one place, used both when a scenario runs and when Model Results traces it, so they cannot drift apart again.",
      "Scenarios whose stored results predate recent engine changes (never re-run since they were seeded) will still show different numbers on the two pages until they are run again. That is the stored results being old, not the two pages disagreeing.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-14",
    title: "Scenario Sets come first",
    summary:
      "Scenario Planning now opens with Scenario Sets, and scenarios are created inside a set rather than on their own. Create a set, then add its scenarios from the set.",
    changes: [
      "Scenario Sets are the first thing on Scenario Planning, as cards: each shows its status, its years, its scenarios with their final condition, which one ends highest, and whether any need running.",
      "The header button is now New Scenario Set. Add Scenario lives on each set's card and at the top of the set's own page — there is no longer a way to create a scenario outside a set.",
      "A new scenario shows the set it is being created in, rather than offering a choice, and its analysis period starts at the set's.",
      "With no sets yet, the page says to start with one and offers the button.",
      "A scenario in a set can be moved to another set — from the set's page or from the scenario's own form — but not taken out of sets altogether. Remove is replaced by Move to.",
      "A set can only be deleted once it is empty. Delete stays visible but disabled while the set has scenarios, and says why.",
      "Scenarios created before sets existed are listed under Not in a set, with the way to bring each into a set: Add an existing scenario on the set's page.",
      "Archived sets are tucked into a collapsed list and take no new scenarios.",
      "The separate Scenario Sets list page now goes straight to Scenario Planning, where the sets are.",
    ],
    note: "No migration. Existing scenarios are untouched; the ones outside any set stay where they are until someone adds them to one.",
  },
  {
    date: "2026-09-14",
    title: "A future base year starts from the network as it will be",
    summary:
      "A scenario set with a base year after this one used to start from the network as last measured. The network is now aged forward to the base year first, with no work done in between, so a plan for 2028 plans for the pipes as they will be in 2028.",
    changes: [
      "Between this year and the base year, every segment moves down its deterioration curve exactly as it would in an unfunded year. Nothing is funded in the gap.",
      "The scenario's page says so, next to the set it belongs to: how many years were aged, from when, and what that did to average condition. On the seed network, two years takes it from WCI 47.5 to 44.6 before 2028 begins.",
      "The set's page and its edit form say what the next run will do before it runs.",
      "A base year earlier than this one is not aged backwards — condition cannot be wound back — so such a run starts from the network as it is now, and the form says that too.",
      "Model Results now starts its condition flow from the set's base year as well, so it agrees with the stored run about where the network started.",
      "Scenarios outside a set, and sets whose base year is this year, run exactly as before.",
    ],
    note:
      "No migration. Scenarios already in a set with a future base year keep their un-aged results until they are run again. Checked by running the engine with no budget: a run starting two years late matched the last years of a run starting on time, to the decimal. On the seed network, Current Funding for 2028–2037 ends at WCI 67.5 with 86 expected failures, against 70.3 and 78 without ageing.",
  },
  {
    date: "2026-09-14",
    title: "Group scenarios into Scenario Sets",
    summary:
      "A Scenario Set groups scenarios meant to be compared, with a name, description, base year, planning period and status. Every scenario in a set runs from the set's base year for its planning period, so they compare year for year.",
    changes: [
      "Scenario Planning › New Scenario Set. A set has a name, a description, a base year, a planning period and a status: Draft, In review, Approved or Archived.",
      "Each set has its own page: the scenarios in it, a chart and comparison table of just those scenarios, and Run all scenarios to run every one of them back to back.",
      "Add a scenario to a set from the set's page, or choose the set on the scenario itself. A scenario belongs to one set at most; adding one that is already in another set moves it.",
      "The set decides the years. A scenario in a set starts in the set's base year, not the current year, and runs for the set's planning period instead of its own. Its own analysis period is shown greyed out with the set's window beside it.",
      "The scenario's own analysis period is kept, not overwritten. Take it out of the set and it runs over what it had before.",
      "Changing a set's window, or moving a scenario into or out of a set, does not run anything. Instead, any scenario whose stored results cover different years is marked “out of window” — on the set's page, on the scenario's page and in the comparison table — until it is run again.",
      "Scenario Planning shows the sets above the comparison, and the comparison gains a Set column. A scenario in a set shows its calendar years (2027–2036) as its period.",
      "Deleting a set keeps its scenarios. They go back to running over their own analysis periods.",
      "Status is a label and locks nothing. An approved set can still be re-run after a correction to the treatment library.",
    ],
    note:
      "Needs one migration, and it only adds: a new scenario_sets table and a nullable column on scenarios. Every existing scenario starts outside any set and runs exactly as before. A scenario in a set always starts from the network's latest measured condition, whatever the base year — a base year in the future does not age the network forward to it first.",
  },
  {
    date: "2026-09-14",
    title: "Choose the parameters Treatment Planning ranks by",
    summary:
      "Treatment Planning always ranked by the organization's defaults. You can now pick the criticality formula, scale factor, category weighting and scenario weighting from dropdowns at the top of the page and press Recalculate to see the Priority Scores they produce.",
    changes: [
      "Four dropdowns — Criticality, Scale factor, Category weight, Scenario weight. Leaving one blank uses the default, and each blank says which default that is.",
      "Nothing recalculates until you press Recalculate. A dropdown you have changed but not applied is outlined, and the bar says the rankings below still reflect the previous selection, so a ranking is never read against selections that did not produce it.",
      "The selection lives in the page address, so a particular ranking survives a refresh and can be sent to someone. Back to defaults clears it.",
      "Nothing is saved. This asks “what if” — the organization's defaults, and every scenario, are exactly as they were.",
      "Both Excel exports carry the selection, so a download matches what is on screen. The Ranked Options line names the criticality formula it used alongside the weightings and scale factor.",
      "Choosing a criticality formula scores every asset live with it, instead of using each asset's stored score.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-12",
    title: "Search, filter and sort the ranked options",
    summary:
      "The Ranked Options list on Treatment Planning showed the top 25 and nothing else. It is now a grid you can search as you type, filter by category, and sort on any column.",
    changes: [
      "A search box that filters as you type. It matches the segment, the option, and the treatments inside a bundle — so searching “cathodic” finds every bundle containing it, not only the ones whose name mentions it.",
      "Several words narrow rather than widen: “WL-0197 repair” finds options that match both.",
      "Category chips and a Combinations-only toggle, which combine with the search.",
      "Every column sorts, either direction. Numbers open largest-first and text A–Z. Options that could not be priced sort last whichever way a column points — unknown is not the same as worst.",
      "A count line says how many matched out of how many there are, so a narrow search cannot be mistaken for an empty list.",
      "Treatment Combinations gains a Mobilization column, showing either the figure set on the bundle or the one inferred from its members, labelled so the two cannot be confused.",
    ],
    note:
      "No migration. Filtering happens in the browser so it can keep up with typing, which means the fundable options travel with the page — about a thousand rows here. That is comfortable at this size and would not be on a network many times larger, where this would need to move behind the server.",
  },
  {
    date: "2026-09-12",
    title: "The funding plan called “Even-handed” was not",
    summary:
      "It is now called “Repair first, uncapped”, which is what it does. Only the name changed — the shares are exactly as they were.",
    changes: [
      "A funding plan is worked through in order, and a category left at 100% takes whatever it can before the next is reached. A plan with every category at 100% is therefore not even-handed: it is the first category, exhaustively. On the seed network that meant 85% rehabilitation and 2% renewal, against 56% renewal with no plan at all.",
      "Reordering would not have fixed it. Whichever category goes first gets first refusal on the whole year, so a different order only changes which one takes everything.",
      "If you want genuinely even-handed, choose no category order at all on the scenario — one pass down the ranked list, with category playing no part. That option was always there.",
      "The category weighting also called Even-handed keeps its name, and rightly: on a weighting every category counts the same, so nothing leans. The word is accurate there and was never accurate on the plan.",
    ],
    note:
      "Needs one migration, and it only changes a name and a description. Nothing that any scenario funds moves.",
  },
  {
    date: "2026-09-12",
    title: "Save a scenario from the top of the page",
    summary:
      "Save & Re-run sat at the foot of a form two screens down, so the button that mattered was the one you had to go looking for. It is now at the top, where Re-run is.",
    changes: [
      "Change anything on a scenario and Re-run becomes Save & Re-run, with the unsaved-changes count beside it and a Discard button.",
      "Change nothing and it stays Re-run, exactly as before.",
      "The two swap rather than sitting side by side. With unsaved edits waiting, Re-run is not something anyone means — it would run the old parameters and discard the edit in all but name. Saving re-runs anyway, so nothing is lost by taking it away.",
      "The progress bar still draws from the top button, and the foot of the form now says where the button went rather than looking unfinished.",
    ],
    note:
      "No migration. The form and the button are at opposite ends of a long page, so the edit state moved to a shared place — which also means “changed” is defined once and the badge at the top cannot disagree with the marks on the fields.",
  },
  {
    date: "2026-09-12",
    title: "Set what it costs to mobilize for a bundle",
    summary:
      "A combination can now carry its own mobilization cost instead of the model guessing it. Because total cost is what the Priority Score divides by, a bundle that mobilizes once for less than its parts would separately now ranks higher — which is the real-world reason to bundle at all.",
    changes: [
      "A Mobilization field on each Treatment Combination. Leave it empty and nothing changes; the box shows what would be charged instead.",
      "Enter a lower figure and the page says how much cheaper the bundle is than mobilizing for its largest member alone, and that this makes it rank higher.",
      "A higher figure works too, for a bundle that genuinely costs more to set up than any of its parts — a bigger crew, a longer road closure.",
      "Zero is a real answer, for work folded into a job already mobilized for, and is not mistaken for an empty box.",
    ],
    fixes: [
      "Worth knowing, because it is the opposite of what it looks like: mobilization was never being summed across a bundle. It has always been charged once, at the largest of the members' rates. What was missing was any way to say what the figure actually is.",
    ],
    note:
      "Needs one migration. Nothing moves until a figure is entered — every existing combination prices exactly as before. Setting Dig-once repair to $500 against its inferred $2,500 took its best instance from $12,110 to $10,110, its Priority Score from 176.0 to 210.9, and moved combinations in the top 20 of the ranking from 11 to 14.",
  },
  {
    date: "2026-09-12",
    title: "Treatment Rules lives at an address that says so",
    summary:
      "The page has been called Treatment Rules since rules became first-class, while its address still said decision-trees — what it was called before. The address now matches the name.",
    changes: [
      "Settings › Modeling › Treatment Rules is at /settings/treatment-rules.",
      "The old address still works and always will. It answers with a permanent redirect, and a link to a specific rule still opens that rule rather than dropping you on the list.",
      "Role restrictions on this card, and any renaming of the page title, move with it. Both are stored against the address, so a rename that did not carry them would have quietly handed the page back to roles that had been kept out of it — and quietly taken it away from roles that had been given it.",
    ],
    fixes: [
      "The page's own files still named the old address, including the two calls that decide who may open it. Nothing would have failed loudly: the permission check would simply have asked about a card that no longer existed.",
    ],
    note:
      "Needs one migration. The local database had nothing stored against the old address, so the migration would have appeared to work while doing nothing — a restriction and a renamed title were planted first, and both came back intact on the new address.",
  },
  {
    date: "2026-09-11",
    title: "Filter the build log by date, and choose the order",
    summary:
      "The log is long enough now that reading it end to end is no longer how anyone uses it. Bound it to a date range, and read it forwards or backwards.",
    changes: [
      "From and To boxes, both inclusive. Leave either empty for no bound on that end; the page says what range actually exists so you cannot ask for a date the log never had.",
      "Order: newest first, or oldest first. Oldest first is what you want when reading a stretch of work in the sequence it happened.",
      "The filter lives in the address, so a filtered log can be sent to someone and arrives as the same view. It also survives a refresh and renders on the server, with no flash of the full list first.",
      "Enter the dates the wrong way round and they are swapped rather than refused — with a line saying so, because silently showing a different range than the one typed would be worse than either.",
      "A range with nothing in it says so plainly and offers a way back, rather than looking like a page that failed to load.",
    ],
    note: "No migration. Entries are written in the repository alongside the change they describe, so nothing here is stored.",
  },
  {
    date: "2026-09-11",
    title: "Phase 6b: remove what the treatment model rebuild replaced",
    summary:
      "The columns and tables superseded during the rebuild are gone. Nothing had read them for several releases; they were kept so the earlier phases could be reverted, and this is the release that gives that up.",
    changes: [
      "Dropped the condition window, the material and diameter limits, and the any/all switch from each treatment. Rules decide what a treatment applies to, and have since the rules feature shipped.",
      "Dropped the price columns from each treatment. Cost rates have owned the price since they arrived; the treatment form stopped asking about it then, and nothing has written those columns since.",
      "Dropped the two superseded tables behind them.",
      "The Treatments library now sorts by name. It sorted by the condition window, which no longer exists — category was the alternative and would have grouped Repair together while scattering the alphabet inside it.",
    ],
    fixes: [
      "The plan for this was written three days ago and most of it had already been done. Re-surveying first meant the change was a quarter the size it looked — worth the hour it cost.",
    ],
    note:
      "Needs one migration, and it is the irreversible one. On the seed network it discarded 24 superseded cost rows and cleared the old window and price values from 12 of 13 treatments. Nothing reads any of it, and the replacements have been live for several releases — but from here the earlier phases cannot be rolled back. The Treatment Rules page is still at its old address; moving it needs its own release because two tables key on that URL.",
  },
  {
    date: "2026-09-11",
    title: "Stop the model buying the same work twice, and spend the surplus",
    summary:
      "Two problems from the last change, fixed together. A treatment can no longer be repeated on the same segment for a set number of years, and work that does not pay for itself is now ranked last rather than refused outright.",
    changes: [
      "Every treatment gains “Repeat no sooner than” — the shortest time before it can be applied again to the same segment. Blank means five years, so nothing needs editing to get the protection.",
      "It is per treatment, not per segment. A lockout on relining does not forbid a spot repair next year, which is the whole point: you might well want something else done in the meantime.",
      "A combination counts as all of its parts. Applying one locks every treatment in it, and any locked part blocks the whole bundle — otherwise relining a segment and then buying a bundle containing relining gets the same work done twice under a different name.",
      "It is a backstop, and the field says so. What should really stop a treatment being repeated is its own effect: a treatment that lifts a segment out of the window its rules test will not re-qualify until the segment decays back.",
      "Paying for itself is now a tier rather than a gate. Work that pays back is bought first; work that does not stays on the list, so a budget bigger than the paying work spends the surplus on the next best thing instead of leaving it idle.",
    ],
    fixes: [
      "A combination could beat a single treatment across that tier, not just within it. On one segment the model kept buying a $336,012 bundle that lost $277,402 over its life while passing over a $9,880 valve replacement that saved $81,403 — because the bundle was a bundle and got looked at first.",
      "Work plans silently dropped every segment whose best option did not pay for itself. Those segments were not scheduled and not counted as backlog either; they simply vanished from the plan. They are now ranked last and show up as backlog if the money runs out.",
      "The funding plan editor warns when a category left at 100% is not last. An ordered plan with everything at 100% is not even-handed — it is the first category, exhaustively, and on the seed network that meant 85% rehabilitation and 2% renewal.",
    ],
    note:
      "Needs one migration. Scenarios separate again on what they cost rather than what they reach: all four land near 72 WCI because that is roughly the condition target, but failures run 102 under Increased Funding against 146 under Reduced, and backlog $0 against $6.5M. Re-run your scenarios after deploying.",
  },
  {
    date: "2026-09-11",
    title: "Scenarios now choose their work by Priority Score",
    summary:
      "A scenario used to pick one treatment per segment by risk reduction per dollar, then rank the segments by its strategy. It now ranks every treatment and every combination by Priority Score and funds down that list, category by category, in the order the funding plan sets.",
    changes: [
      "Every year is rebuilt from scratch: options are enumerated from the network's condition that year, scored, chosen, applied, and then everything deteriorates a year before the next pass. Work bought in year 3 changes what is worth buying in year 4.",
      "Categories spend in the funding plan's order. The first takes what it can up to its share, then the second.",
      "On one segment, the best option in a category wins and its alternatives are passed over — and a combination beats a single treatment even when it scores lower, provided it fits. Doing two things in one visit saves a second excavation and a second shutdown, which the score does not measure.",
      "One treatment per segment per year, across every category. A segment is not relined in March and replaced in September.",
      "A treatment must now pay for itself over the horizon to be funded. Without that test the model bought $336,012 of lining on the same segment every year for eighteen years to hold it at 70 — a 1.5-point gain each time.",
    ],
    fixes: [
      "Treatment Planning's ranking and what a scenario actually funded were arrived at two different ways. They are one way now.",
    ],
    note:
      "No migration, but every scenario's numbers move — re-run them. On the seed network the same four scenarios reach comparable condition for substantially less money: Worst-First spent $101M to reach 76.4 WCI and now spends $49M to reach 71.4. Worth knowing before reading too much into that: the four scenarios have also converged, because the constraint is no longer the budget but the supply of work that pays for itself. Backlog reads $0 and spend reads under budget on all of them, which is the model saying so out loud.",
  },
  {
    date: "2026-09-11",
    title: "Category Funding: how the year is divided, and what spends first",
    summary:
      "The per-category budget caps have moved out of Category Weights onto their own card, and gained the thing they were missing — an order. Categories are now funded one at a time, in an order you set by dragging.",
    changes: [
      "Settings › Modeling › Category Funding. Name a plan, list the categories in the order they should spend, and give each a share of the year.",
      "The order is the new part and it changes what a budget buys. “Repair 20%, then Rehabilitate 50%, then Renew 100%” buys a fifth of a year of patching, then up to half a year of relining, then puts everything still unspent into replacement.",
      "Drag a row to reorder it, or use the arrows — a drag is unusable by keyboard and awkward on a touchpad, and reordering five rows is not worth making anyone fight for.",
      "Remove a category entirely and it is never funded. The list says so rather than leaving it to be worked out from an empty column.",
      "Shares are of the whole year, not of each other, so they need not total 100%. If they total less and none is 100%, the page says how much of every year cannot be spent by anything.",
      "Chosen on a scenario from its own dropdown, separately from the category weighting. The two look similar and do different jobs: a weighting changes what ranks first, a funding plan changes what the money buys.",
    ],
    note:
      "Needs one migration. The caps set on each category weighting are carried across into a plan of the same name, so nothing is lost — but none of them is made the default, because an ordered plan whose first category is uncapped would hand it the whole budget. Until a plan is chosen, a scenario makes one pass down the ranked list exactly as before. The caps still on the weightings are no longer read by anything.",
  },
  {
    date: "2026-09-10",
    title: "Export the planning tables to Excel",
    summary:
      "Three tables people work through offline now download as real spreadsheets, and the British spelling of “programme” is gone.",
    changes: [
      "Funded Projects on a scenario exports every funded project across every year, with condition and risk before and after.",
      "Recommended Treatments exports all 218 segments rather than the 25 on screen, including the three terms behind each benefit score so the figure can be checked rather than taken on trust.",
      "Ranked Options exports all 1,364 options with every term of the Priority Score in its own column — including the ones the effectiveness floor rules out, marked as not fundable. They are hidden on screen because they cannot be funded, but someone checking why a cheap option was passed over needs to find it rather than conclude it was never considered.",
      "Real .xlsx, not a CSV with a different extension: costs arrive as currency and scores as numbers, so a column sorts and sums properly instead of ordering 10 before 8.",
      "“Programme” is now “Program” everywhere it appears.",
    ],
    note:
      "No migration. A scenario's stored work plan is named after it — those still read “Funded Programme” until the scenario next runs, when the name is rewritten along with the results.",
  },
  {
    date: "2026-09-10",
    title: "Choose which treatments a scenario is allowed to consider",
    summary:
      "A scenario could only ever be run against the whole library. It can now be narrowed to a handful of treatments, or to one, so you can ask what a relining-only program would actually buy.",
    changes: [
      "Both the New Scenario page and a scenario's own page gain a \"What this scenario considers\" section. Off by default — the whole library stays on the table until you say otherwise.",
      "Turning it on reveals both lists already fully ticked, so narrowing is a matter of unticking rather than starting from an empty screen. Select all and Clear on each list.",
      "A combination can be selected on its own. Its members do not also have to be, so \"this bundle and nothing else\" is a question you can ask.",
      "Untick everything and the page says plainly that the scenario will fund nothing and the budget will go unspent, rather than quietly falling back to the full library.",
      "The scope shows on the scenario for anyone who cannot edit it — a scenario funding nothing but relining looks like a badly performing scenario until you know that is what it was asked to do.",
      "A disabled combination cannot be ticked, and Select all skips it: the run would not include it, so the box would be a promise the model does not keep.",
    ],
    note:
      "Needs one migration. Existing scenarios are unrestricted and stay that way. Restricting Current Funding to relining alone funds 152 relinings, moves final condition from 66.8 to 53.5, and drops the backlog to zero — only the segments relining applies to are candidates at all, and the budget covers them.",
  },
  {
    date: "2026-09-10",
    title: "Two guards on what gets funded: an effectiveness floor and category budget caps",
    summary:
      "Ranking by value for money reliably prefers cheap work, because cheap work really does remove more risk per dollar — it just never renews anything. Two separate guards now stop that becoming a plan that patches forever.",
    changes: [
      "The effectiveness floor is now shared. On a segment below WCI 50, a treatment must cut risk by at least 25% before anything will fund it. That rule already existed inside the per-segment recommendation; the new ranking and the work plan ignored it, so the same system would refuse to recommend a weak patch and then rank it first.",
      "An option below the floor keeps its score and stays visible as an alternative. It simply cannot be picked. On the seed network 333 of 1,364 options fall below it, and the top of the ranking shifts from 20%-effective spot repairs to 28%-effective dig-once bundles.",
      "Category budget caps are new: on each category weighting, set the most of one year's budget that category may take. Work that would breach its cap is passed over and stays in the backlog, still ranked, for a year with room.",
      "Renewal is normally left at 100%. A cap of 100% constrains nothing on its own, but it makes that category the one that absorbs whatever the capped categories leave — which is the point.",
      "Both apply to scenario runs and to generated work plans. Measured over a 10 year run, changing only the caps moved renewal from 54% of spend to 18%.",
      "Set every category below 100% and the editor warns you: nothing is left to absorb the rollover, so any shortfall simply goes unspent.",
    ],
    fixes: [
      "The 25% rule existed in three places with the number written out separately in each. It is one exported function now, so the recommendation, the ranking, the work plan and the scenario simulation cannot drift apart on what counts as effective.",
    ],
    note:
      "Needs one migration. Everything ships inert: the default category weighting caps nothing, so a scenario keeps behaving exactly as it did until someone lowers a cap. Worth knowing what the caps did and did not fix — the scenario simulation was already spending 54% on renewal, because it picks one treatment per segment and had its own effectiveness filter. The runaway patching was in the new ranking, which had not yet shipped.",
  },
  {
    date: "2026-09-10",
    title: "The new Priority Score, and every option ranked by it",
    summary:
      "The ranking formula now reads Criticality × Scale Factor × Category Weight × Expected Benefit ÷ Total Cost, and it is applied to every treatment and every combination on every segment rather than to one pre-chosen option per segment.",
    changes: [
      "Total cost replaces cost per foot. With Scale Factor in the numerator the arithmetic is the same, but the length assumption is now a formula someone chose rather than a step buried in the code.",
      "Scale Factor and Category Weight are read by the ranking for the first time. Both shipped neutral, so switching them on moves nothing until someone changes one.",
      "Treatment Planning gains a Ranked Options card: 1,364 options across 218 segments on the seed network, 191 of them combinations, scored in about two thirds of a second. Every score can be decomposed — hover it to see the five terms that produced it.",
      "A combination is now ranked against the treatments it is made of, on equal footing. Before, only whatever the segment's own recommendation had already picked carried a score, so a bundle that would have won never got the chance to.",
      "The segment's own recommendation is unchanged and still marked. It answers a different question and carries professional overrides — a patch may not headline on a failing main — that no arithmetic ranking should quietly discard.",
      "npm run qa:priority prints what the ranking actually contains: the category mix at the top, where each category first appears, and the median cost, benefit and score per category.",
    ],
    fixes: [
      "Both screens now compute what a treatment achieves through one shared function. They agreed before, but by coincidence rather than construction.",
    ],
    note:
      "No migration. Read the caveat: dividing by total cost hands the top of the ranking to the cheapest work — on the seed network the top 100 options are all repairs, and the first renewal is at rank 543. That is the cost spread showing through, not a finding about the network, and the card says so above the table. The fix is a shared effectiveness floor and is not built yet; docs/TREATMENT-MODEL-REBUILD.md §5.4 records the measurements.",
  },
  {
    date: "2026-09-10",
    title: "Category Weight: say which kinds of work a scenario leans toward",
    summary:
      "Scenario Weights is now two weightings, not one. Benefit Weight says what makes a treatment good; the new Category Weight says which kinds of work you want to do anyway.",
    changes: [
      "Settings › Scenario Weights splits into two cards on one page. The old Weightings section becomes Benefit Weight — the same condition / risk / life-cycle / criticality numbers, unchanged.",
      "Category Weight is new: a multiplier per treatment category — Assess, Repair, Rehabilitate, Renew, Retire. Named and saved the same way, with one default, and chosen from a dropdown on a scenario.",
      "These are multipliers, not shares. 1 leaves a category exactly where its merits put it, 1.5 makes it worth half again as much, 0 takes it off the table entirely. Benefit weights are normalized and these deliberately are not, because 1 has to keep meaning \"leave this alone\".",
      "A category at zero is called out in the editor and in the list — that is an exclusion, not a preference, and it should not be something you discover from an empty plan. A negative weight is refused: it would rank the best option in that category last.",
      "Ships with three category weightings: Even-handed (all ones, the default), Renewal Push, and Buy Time. The default reproduces exactly what the ranking did before, so installing this moves nothing.",
      "A bundle takes the category of its most committing member, so a combination containing a replacement is weighted as renewal — the same rule combinations already use everywhere else.",
    ],
    note:
      "Needs one migration. This is the second of four changes building the new Priority Score: Criticality × Scale Factor × Category Weight × Expected Benefit ÷ Total Cost. Both Scale Factor and Category Weight are now defined and stored, but neither is read by the ranking yet — the third change switches the formula on, and both ship neutral so nothing moves when it does.",
  },
  {
    date: "2026-09-10",
    title: "Scale Factor: say how big a piece of work each asset is",
    summary:
      "How much work an asset represents was assumed to be its length, buried in the ranking code. It is now a formula you write, on its own Settings card, alongside criticality.",
    changes: [
      "Settings › Modeling gains a Scale Factor card. Write a formula over any field on the asset type — LENGTH is the obvious one, but CUSTOMERS_SERVED, a diameter band, or a blend of several are all fair game — save it, and activate the one that should run.",
      "It uses the same editor as Criticality: click a field to insert it, the same if / min / max / clamp / round functions, and the same way of saying what each dropdown value is worth.",
      "Trying a formula out reports the smallest, median and largest factor across the real network, the spread between the extremes, and names the five assets at each end. The spread is the number that matters — a factor spanning 400× reorders the whole plan, one spanning 1.4× barely touches it.",
      "Unlike a criticality score, a scale factor is not squeezed onto 0–100. A segment 1,959 ft long scores 1,959, because it is a multiplier rather than a rating.",
      "An asset missing a field the formula reads falls back to a factor of 1 rather than 0, so a gap in the data never removes it from consideration. The preview counts how many assets that affects and suggests flooring the formula instead.",
    ],
    note:
      "Needs one migration. It ships with 'Segment length' (LENGTH) already active for Waterline, which is exactly what the ranking assumed before — so nothing moves on day one.",
  },
  {
    date: "2026-09-09",
    title: "Scenario runs show their progress, and say when they last ran",
    pr: 48,
    summary:
      "A scenario run gave no sign it was working. It now draws a progress bar against how long the last run actually took, and every scenario records when it was last computed.",
    changes: [
      "Re-run, Save & Re-run and Create & Run Scenario all show a bar while the run is in flight, with an estimate of the time left.",
      "The estimate is measured, not guessed: each successful run records its own duration and the next run is predicted from it. A scenario that has never run borrows the rate other scenarios achieved for comparable work, and says so.",
      "The bar stops short of the end while the estimate holds, because the run is finished when the page reloads rather than when the arithmetic runs out. If it overruns, it stops predicting, turns amber, and reports how long it has actually been waiting.",
      "Scenario Planning gains a Last Run column, and a scenario's own page shows when its results were produced and how long that took. Results are stored rather than recalculated on view, so this is what tells you whether two scenarios were computed against the same treatment library.",
      "Editing a scenario now marks each changed field in amber and counts them — \"2 unsaved changes\" — with a Discard changes button beside Save. Saving re-runs the simulation, so it is worth knowing what you changed before spending a run on it.",
    ],
    fixes: [
      "Making the scenario form track changes moved it to the browser, which broke both scenario pages until a shared helper was moved out of it. Caught by loading the page, not by the type checker.",
    ],
    note: "Needed two migrations. Scenarios that ran before this show a dash rather than a made-up date — the first figure any of them shows will be real.",
  },
  {
    date: "2026-09-09",
    title: "The dashboard map gets its hover card back",
    pr: 47,
    summary:
      "Hovering a segment on the dashboard map showed nothing, while the same map on the Network page showed a full card. Both now read the same setting.",
    changes: [
      "The dashboard map's hover card shows whatever Settings › Map is configured to show — the same fields, in the same order, as the Network page.",
      "On the Treatment Rules page, editing a rule now marks the fields you changed in amber and shows an Unsaved changes badge. A rule's conditions can sit several screens below its name, so knowing something changed is not much use without knowing what.",
    ],
    note: "No migration. The dashboard was asking the database for only the three fields it drew lines with, so the card had nothing to display.",
  },
  {
    date: "2026-09-09",
    title: "The Treatment Library reads the current model",
    pr: 46,
    summary:
      "The library table on Treatment Planning still described treatments using the old condition window and the old single price, both replaced months ago. It now shows the rules and rates that actually decide things.",
    changes: [
      "Condition Range and Materials are replaced by one When it can be used column naming the real rules — \"Condition 40-85 · Material - Cast Iron, Ductile Iron, Steel, Copper\" — plus a count of any blocking rules.",
      "There is deliberately no rule-derived condition range. A treatment gated by a condition rule and a material rule cannot be reduced to a span of numbers, and the old column quietly dropped the material and diameter gates entirely.",
      "Unit cost now comes from the treatment's fallback rate, and says when there are narrower rates behind it.",
      "The library sorts by name rather than by a condition window that no longer decides anything.",
    ],
    note: "No migration. The old columns still hold their data and nothing reads them any more — dropping them is a separate release, so this one can be reverted freely.",
  },
  {
    date: "2026-09-08",
    title: "Life-cycle saving was overstating every treatment",
    pr: 44,
    summary:
      "Doing nothing eventually forces an emergency replacement. The model charged for that replacement but never credited the new pipe it bought, so every treatment compared against it looked better than it was.",
    changes: [
      "A forced replacement now carries the value of the asset it installs, and its unused life at the end of the analysis period is credited back — exactly as a planned replacement's already was.",
      "The credit is based on the planned price rather than the emergency price, because the premium buys speed, not a better pipe.",
    ],
    note: "This moves real numbers. On the worst-condition main in the network, replacing it scored a $70,304 saving and now scores −$21,823, and its Costs tab names Do nothing as the cheapest option. That is the honest arithmetic: deferring a $1.31M job by ten years is worth roughly $440k at a 4% real rate, which the emergency premium and avoided failures do not quite offset. Recommendations themselves did not move, because the engine that picks them does not read life-cycle cost.",
  },
  {
    date: "2026-09-08",
    title: "Every recommendation now shows what it achieves and what the asset is worth",
    pr: 42,
    summary:
      "Treatment Planning gains an Expected Benefit score and a Criticality score for every segment, plus the value the two produce together.",
    changes: [
      "Expected Benefit is a 0–100 score combining condition improvement, risk reduction and life-cycle saving, weighted by the scenario weighting in use. Hover it to see the three figures behind it.",
      "Criticality is shown as its own column — the active formula's score, or the risk-based default where no formula is set.",
      "Both are deliberately separate. Criticality is removed from the benefit score entirely, including from the risk half of it, so that multiplying the two does not count the same thing twice.",
      "Scores are comparable within a run rather than across runs, because each is scaled against every other recommendation in the same run.",
    ],
    fixes: [
      "The benefit score and the value beside it were separated only by a margin, so screen readers and copied text ran them together as \"73.7value 11.03\".",
    ],
    note: "No migration, and nothing is ranked by this yet — it is shown, not applied. Worth looking at before it drives anything: dividing by cost per foot means a $13,500 patch currently outscores a $1.49M replacement twentyfold.",
  },
  {
    date: "2026-09-08",
    title: "Weightings have names, and scenarios are created on their own page",
    pr: 41,
    summary:
      "How much condition, risk and life-cycle cost each count was four numbers typed into the work plan form and stored nowhere. They are now named sets you pick from a list.",
    changes: [
      "New Settings › Scenario Weights card. A weighting has a name and a description — \"Risk First\", not 15/65/10/10 — and the editor shows each weight's share of the ranking as you type.",
      "Three are set up to begin with: Balanced (the weighting every work plan already used), Risk First, and Lowest Life-Cycle Cost. All three are ordinary rows you can edit or delete.",
      "The Generate Work Plan form and the scenario form both choose a weighting from a dropdown instead of asking for four numbers.",
      "A generated work plan now records which weighting produced it, and a copy of the values — so a saved plan can still explain its own ranking after the set is edited.",
      "Deleting a weighting still in use is refused, naming what uses it. The default cannot be deleted at all.",
      "Creating a scenario moved out of the bottom of Scenario Planning onto its own page, reached from Add New Scenario above the comparison grid.",
    ],
    note: "Needed a migration. Your existing weighting is seeded as Balanced, so nothing about how work plans rank changed.",
  },
  {
    date: "2026-09-08",
    title: "Cancel and Discard changes, on every page with a Save button",
    pr: 39,
    summary:
      "Leaving an edit page meant reaching for the sidebar, and a page holding unsaved work looked exactly like one that did not.",
    changes: [
      "Every page with a Save button now has a second button beside it. With nothing changed it is Cancel and goes back to the page named to its left in the breadcrumb; once something is changed it becomes Discard changes.",
      "One control rather than two, because a Cancel and a Discard side by side would leave you working out which one loses your work.",
      "Settings pages that had no notion of unsaved changes at all — role permissions, condition models, risk weights, deterioration curves, configuration, failure types — now show an Unsaved changes marker.",
    ],
    fixes: [
      "A refused save used to empty every field on the form, losing what you typed at exactly the moment the error asked you to fix it.",
      "The failure-type labels bar never noticed edits, because those fields live outside the form they save into.",
    ],
    note: "No migration. Asset and inspection records already worked this way and were left alone.",
  },
  {
    date: "2026-09-07",
    title: "Creating a treatment is its own page",
    pr: 38,
    summary:
      "The Treatments page ended in three empty sections that could only ever offer half of what a treatment needs. Creating one moved to a page of its own.",
    changes: [
      "Add new Treatment sits above the library and opens a page with the same four sections as an existing treatment: Treatment Definition, What it does, What it costs, and When it can be used.",
      "All four are saved together, so a new treatment arrives priced and gated rather than being considered for every inspected asset until someone goes back and finishes it.",
      "Everything is checked before anything is written, and the treatment is removed again if a later step fails — a half-built treatment would quietly change what the model recommends.",
      "Blocking rules are chosen from a searchable dropdown instead of a tick box beside every block ever written.",
      "Adding a rule now says so: the section header, the page and the button all show an Unsaved changes marker, and a section folded shut keeps its marker.",
    ],
    note: "No migration.",
  },
  {
    date: "2026-09-07",
    title: "Arrange the rules that decide when a treatment can be used",
    summary:
      "Rules on a treatment were a flat list with one switch: match all of them, or any of them. They can now be grouped, so \"the right condition, and either the right district or the right pressure zone\" is something you can actually say.",
    changes: [
      "When it can be used is now drawn as a flow chart. Groups hang off a rail, each set to Match all of or Match any of, with rules inside them — so the shape of the logic is visible rather than inferred.",
      "Rules are added from a searchable dropdown instead of a list of every rule with a tick box beside it.",
      "Click any rule in the chart to open the page where it is written.",
      "Blocking rules stay in their own list below, and still apply whatever the arrangement says. A block inside an \"any of\" group has no clear meaning — \"refuse this, or allow that\" does not resolve — so they are kept out of it deliberately.",
      "An empty group lets everything through, matching how an empty group of conditions inside a single rule already behaves. A rule that has been deleted is skipped rather than treated as failed, so removing a rule never silently narrows a treatment.",
    ],
    note: "Needs its migration run before deploying. Every treatment converts to a single group joined the way its old setting said — all becomes Match all, any becomes Match any — which is exactly equivalent, so which assets qualify does not move. That was checked across the whole network before and after.",
  },
  {
    date: "2026-09-07",
    title: "Treatment pages, rearranged",
    summary:
      "Costs get their own card, a treatment's page reads top to bottom in the order you would explain it, and every section folds away.",
    changes: [
      "Treatments and Costs is now two cards: Treatments, and Treatment Costs. The list of every price across the library moved to the new card, where it is grouped by treatment and shows the order each price is tried in.",
      "A treatment's page now runs Treatment Definition, then What it does, then What it costs, then When it can be used. Each section folds away, with a Show all / Hide all button at the top; everything starts open.",
      "Deleting a treatment moved to the bottom of its page, out of the middle of the sections you edit.",
      "On the Treatment Rules page, a long rule now wraps inside its column instead of running into the next one.",
    ],
    note: "No migration, and nothing about the model changed. Prices are still edited on the treatment they belong to; the new card is a second view of the same rates.",
  },
  {
    date: "2026-09-07",
    title: "Deployments are a fraction of the size they were",
    summary:
      "Vercel's function storage filled up because the database library shipped a 21MB program inside every page of the app. It has been replaced with a much smaller one that does the same job.",
    changes: [
      "The database layer went from 47MB to 5.7MB. It was being copied into 53 of the 58 pages that read data, so this is the difference between filling the storage allowance in days and not thinking about it.",
      "Nothing about how the app queries the database changed. Every recommendation, cost, qualification and map draws exactly as before — checked query by query, including the mapping and reporting queries that were most likely to shift.",
    ],
    note: "No migration. Running the app locally now needs one extra container, started the same way as the database: `docker compose up -d`. It translates between the new database driver and the local Postgres, and is not used in production.",
  },
  {
    date: "2026-09-07",
    title: "Groundwork for a much smaller deployment",
    summary:
      "Vercel's function storage filled up. Old deployments were cleared, and three things that were quietly making every deployment larger than it needed to be have been fixed.",
    changes: [
      "The sign-in check that runs on every request no longer loads the database layer. It only ever needed to read the session token, and pulling the whole database client along with it made every request carry code it never used.",
      "The AI assistant and filter builder screens no longer pull the database client into the browser. They only ever needed the list of comparison operators; they were dragging along everything behind it.",
      "The SQL console asks the database for its table and column names in a slightly more explicit way, which is unchanged in what it returns but survives a change of database driver.",
    ],
    note: "Nothing about this is visible on screen, and nothing was verified to have changed: every recommendation, cost and qualification came out identical afterwards. 24 old deployments were also removed, keeping the live one and the one before it for rollback.",
  },
  {
    date: "2026-09-05",
    title: "Treatments you would do together, priced as one job",
    summary:
      "Settings → Treatment Combinations lets you say which treatments you would apply to one segment in one year — relining and cathodic protection, say — so the model can weigh the bundle instead of only the parts.",
    changes: [
      "A combination adds a way of doing the work; it never takes one away. Every treatment in a bundle is still offered on its own exactly as before.",
      "Members qualify under their own rules, so a combination never re-states conditions its treatments already carry. A required member that does not qualify rules the bundle out; an optional one simply stays behind.",
      "A bundle is priced as one job: each treatment's own cost, but mobilization charged once at its largest — one crew, one traffic plan, one bypass. That saving is the reason to bundle at all.",
      "Condition takes the highest reset as a floor and adds any improvements on top; failure probabilities compound; added service life is the longest member's, not the sum, because a liner and anodes do not give fifty years plus fifteen.",
      "In a work plan a bundle appears as one row per treatment, marked as belonging together, with the cost divided between them so the rows still add up.",
      "The page warns when two members both reset condition, which usually means paying for both and counting only the better one.",
    ],
    note: "Needs its migration run before deploying. Nothing changes until you define a combination — with none, the model considers each treatment on its own exactly as it did before. Worth knowing before you define one: a bundle can change what is recommended a great deal, and on our test data it changed 80 of 222 recommendations. It does not currently affect generated work plans at all; the reason is written up in the plan document, and it is the next thing to settle.",
  },
  {
    date: "2026-09-05",
    title: "A treatment can cost different amounts in different places",
    summary:
      "Replacement can now cost $340 a foot in one district and $290 in another, without inventing a second Replacement. A treatment carries a list of prices, each with a rule saying when it applies.",
    changes: [
      "Each treatment's page has a \"What it costs\" section listing its prices. Prices are tried top to bottom and the first whose rule matches is charged, so a narrow price sits above the broad one it carves out of, and the arrows move them.",
      "One price on every treatment has no rule: the fallback, which covers anything the prices above it do not claim. It has to be last, and there has to be exactly one — the page refuses to save otherwise, because a price below the fallback would never be reached and a treatment with no fallback silently stops being offered for the assets its rules miss.",
      "Prices use the same rules as everything else, so \"District - Downtown\" written once can select a price on one treatment and gate a different treatment entirely.",
      "The reasoning behind a recommendation now names which price it used — \"Cost basis: Downtown ($185 per LF plus $30,000 mobilization)\" — whenever it is not the plain fallback.",
      "The Treatments page has a roll-up of every price across the library, so an annual rate review is one screen rather than thirteen.",
      "Mobilization and annual maintenance belong to the price too, not to the treatment, since work priced differently is generally set up and maintained differently.",
    ],
    note: "Needs its migration run before deploying. Every treatment starts with a single price named \"Standard\", holding exactly what it charged before, so nothing costs anything different until you add a second price. That was checked across the whole network: all 1,172 asset-and-treatment pairs came to the same total, to the dollar.",
  },
  {
    date: "2026-09-05",
    title: "Treatment rules are written once and shared",
    summary:
      "A rule is no longer buried inside one treatment. \"Condition 0-45\" is now a single named rule that Replacement and Upsizing both point at, so changing it changes both — and everything that decides when a treatment can be used is finally visible on a page.",
    changes: [
      "Settings → Treatment Rules lists every rule you have, what each one reads as in plain English, and which treatments use it. Edit one there and every treatment using it follows.",
      "The condition window, material list and diameter limits that used to be typed into each treatment have been converted into rules with those names — \"Condition 0-45\", \"Material - Cast Iron, Ductile Iron, Steel, Copper\", \"Diameter at least 6\". Identical ones were merged, so the material rule that three treatments shared is now one rule with three users.",
      "Three rules that were previously buried in the code, invisible and uneditable, are now ordinary rules you can see and change: inspections are skipped on segments already in Excellent condition, abandonment is refused above 25 customers, and emergency repair is only offered where a failure has actually been recorded.",
      "A rule can now allow or block. A block refuses a treatment whatever the other rules say — which is what the three above always meant, and is far safer than asking someone to write the opposite of a condition by hand.",
      "Each treatment's page now has \"When this treatment can be used\": tick the rules that apply, and choose whether an asset must match every rule or any one of them.",
      "Deleting a rule that treatments still depend on is refused, and the message names them.",
    ],
    note: "This one needs its migration run before deploying, as usual. Which assets qualify for which treatments is unchanged — that was checked segment by segment across the whole network, before and after. Adding a treatment with no rules attached now means it is considered for every inspected asset; the Treatments list flags that in red.",
  },
  {
    date: "2026-09-05",
    title: "Rules can test district, and Decision Trees is now Treatment Rules",
    summary:
      "Groundwork for a larger rebuild of how treatments, costs and rules fit together. A rule can now test which district a segment is in, which is what lets a treatment carry a different cost per district later on.",
    changes: [
      "District (service area) and pressure zone joined the fields a rule can test, alongside condition, material, diameter and the rest. Both offer the values your inventory actually holds, so a rule cannot be written against a district that does not exist.",
      "The Decision Trees card is now called Treatment Rules, and the page says rule wherever it used to say tree. Nothing moved and nothing was renamed in your data — the rules you have already written are untouched.",
      "The sample segments used to test a rule now show which district they are in.",
    ],
    fixes: [
      "Scenario runs were ignoring any rule written against criticality — the simulation never supplied that value, so such a rule quietly matched nothing. It now supplies it, so scenarios and work plans agree about which treatments are allowed.",
    ],
    note: "No schema migration. If you have a rule that tests criticality, the next scenario run may fund different work than the last one did — that is the fix above taking effect.",
  },
  {
    date: "2026-09-04",
    title: "Sign in the way browsers expect, so the password prompt appears",
    pr: 27,
    summary:
      "The previous attempt at this did not go far enough — the browser still never offered to save the password. Signing in is now a real form submission rather than a background request.",
    changes: [
      "The sign-in form posts directly to the authentication endpoint and the browser follows the redirect, which is the flow password managers were built to recognise. Before, the sign-in happened as a background request and the page moved itself afterwards, which a browser has to infer rather than observe.",
      "A wrong password comes back on the page as before, and being sent to sign in from somewhere else still returns you to where you were going.",
    ],
    note: "If your browser still does not ask, check its list of sites it was told never to save for — once dismissed with \"Never\", it will not ask again no matter what this page does. In Chrome that is under Password Manager, Settings, Declined sites. No schema migration.",
  },
  {
    date: "2026-09-04",
    title: "Stop retyping your email and password at sign-in",
    pr: 26,
    summary:
      "The sign-in page now remembers your email if you ask it to, and your browser will finally offer to save your password.",
    changes: [
      "A \"Remember my email on this device\" tick box. Your email comes back next time; unticking it forgets the address immediately.",
      "Your password is never stored by this application. Remembering it is the browser's password manager's job, which can encrypt it against your device's keychain and put a fingerprint or PIN in front of it — none of which anything this app saved could do.",
    ],
    fixes: [
      "The browser never offered to save your password, which is the actual reason you were typing it every time. Two causes: the email field was labelled as a contact address rather than as an account name, so password managers did not recognise the pair; and signing in navigated within the page rather than properly, which is the moment a browser decides whether to ask. Both fixed.",
    ],
    note: "Sessions already last 30 days and always did — you were not being signed out, only asked to type the password again because the browser had never been given the chance to remember it. No schema migration.",
  },
  {
    date: "2026-09-04",
    title: "Write your own criticality formula",
    pr: 25,
    summary:
      "Settings → Modeling → Criticality is a new screen for defining how much an asset matters, using that asset type's own fields and basic maths. Criticality is what ranks which projects a work plan funds first.",
    changes: [
      "Write a formula like clamp((CUSTOMERS_SERVED / 20) + CRITICALITY * 8, 0, 100). Click any field on the left to drop it in; brackets, + − × ÷ and min, max, clamp and round are all available.",
      "Conditions too: if(LENGTH > 20, 5, 10) gives one value when a test passes and another when it does not, and they nest, so a formula can step an asset through tiers rather than only scaling it smoothly.",
      "Tests compare with > < >= <= = and !=, and join with and / or — if(DIAMETER > 12 and CUSTOMERS_SERVED > 200, 90, 20). A comparison is worth 1 or 0 on its own, so (DIAMETER > 12) * 15 works as a way of adding a bonus.",
      "Dropdowns can be used too. Say what each value is worth — Institutional 6, Residential 1 — and only the dropdowns your formula actually mentions ask to be filled in.",
      "Try it on every asset before saving. You get the spread of scores, which segments would rank first and last, and a warning if any asset is missing a value the formula reads, which is how you catch a dropdown value nobody gave a number to.",
      "Formulas are per asset type, so pipes and pumps can be scored on entirely different things. Several can exist side by side and one is active — an alternative can be written and tried out without disturbing the one in use.",
      "Every score records which formula produced it and what went in, so a number on an asset can always be explained.",
      "Run the model now, on both the Criticality and Risk Models screens. Saved weights and formulas have always said they apply \"the next time the model runs\" — but nothing in the application ever ran it, so until now neither took effect outside a reseed.",
      "A scenario can name the criticality formula that ranks its work plans, so two scenarios can be compared on what they treat as important — one that funds hospitals first against one that funds the oldest pipe first — from the same budget and the same network.",
    ],
    fixes: [
      "Risk weights and criticality formulas were both inert. Saving either one said it would apply on the next model run, and there was no way to run the model — the recompute existed but was only ever called by the database seed.",
    ],
    note: "Needs a migration before deploying — it adds a criticality_models table and a column on scenarios. Nothing changes until a formula is made active: an asset type without one keeps the previous behaviour, where criticality is a rescale of the risk model's consequence-of-failure rating. A scenario's own formula ranks its work plans straight away; the stored score that asset pages show changes when the model runs.",
  },
  {
    date: "2026-09-04",
    title: "Set what each role can open, change and see",
    pr: 24,
    summary:
      "Users and Roles are now two separate cards, and Roles & Permissions is a real screen: a grid where an Administrator sets read, write and visible for every page and every Settings card, one role at a time.",
    changes: [
      "Three switches per row, because they answer three different questions. Read opens the page. Write allows changes. Visible only decides whether the entry shows in the sidebar or the Settings grid — a hidden page still opens from a bookmark, which is what hiding has always meant here.",
      "Write is enforced when a change is submitted, not by hiding buttons. Removing someone's write access while they have the form open means their next save is refused.",
      "Unticking Read greys out the other two and clears them — being allowed to change a page you cannot open is not a state worth being able to express.",
      "Per-section All / Read only / None buttons, so setting up a role does not mean forty individual clicks.",
      "Administrator is deliberately fixed at full access. Somebody has to be able to undo a mistake, and a screen that lets you remove your own access to the screen that grants access is a trap.",
      "A page closed to your role says so, names the page, and points at who can change it — rather than pretending the page does not exist.",
      "Settings cards are now defined in one list that the Settings page and this permissions grid both read, so a card added later cannot quietly ship without access control.",
      "Roles can be created, renamed and — for ones you added yourself — deleted. A new role can start from the defaults or as a copy of an existing role, which brings across exactly what that role can reach today.",
      "Any role can be renamed, including Administrator. Each role carries a fixed internal code that nothing displays and nothing can edit, and every decision the system makes reads that code rather than the name — so calling Administrator something else changes the label and nothing else.",
      "The four built-in roles can be renamed but not deleted, and a role with people still assigned to it cannot be deleted until they are moved.",
    ],
    fixes: [
      "The Map settings page had no card anywhere on the Settings screen, so the only way to reach it was to know the URL. It now has one, on the General tab.",
      "The breadcrumb's page-to-tab list was a second hand-maintained copy of the same information; it now derives from the card list, so a page can no longer be breadcrumbed into one tab while its card sits on another.",
      "Two roles whose names differed only in capitalisation could both be created — \"Field Supervisor\" and \"field supervisor\" would sit in the list looking like the same role twice. Names are now compared without regard to case.",
    ],
    note: "Needs a migration before deploying — it adds a role_permissions table and gives roles a code. The migration must run before this code goes live: every page reads the new role code, so deploying first would leave the site erroring until the column exists. Permissions themselves start empty, and empty means exactly the behaviour that was there before (everyone can read everything, only an Administrator changes settings, and everyone except Executive can still record field data). Permissions are stored only where they differ from that default, so unticking one box stores one row.",
  },
  {
    date: "2026-09-04",
    title: "Model Results: exports where the data is, and rows in the graph's order",
    pr: 23,
    summary:
      "The Export to Excel button moved into the Transitions section, each opened transition can be exported on its own, and the table now reads in the same order as the diagram above it.",
    changes: [
      "Export to Excel sits at the top of the Transitions section rather than the page header, so what a download contains is clear from where the button is.",
      "Opening a transition gives that grid its own Export these button — a file of just those segments, named for the path (for example current-funding-poor-to-excellent.xlsx).",
      "Transitions are sorted the way the diagram stacks them: From runs best band to worst, top to bottom, with To breaking the tie. A ribbon in the chart and a row in the table are now found in the same place.",
    ],
    note: "The whole-scenario export is unchanged — still two sheets, the transition summary and every segment behind it. No schema migration.",
  },
  {
    date: "2026-09-03",
    title: "A SQL console on the AI Assistant page",
    pr: 22,
    summary:
      "The AI Assistant now has a SQL toggle: see the query an answer is equivalent to, or write your own against a live schema browser.",
    changes: [
      "The AI never ran SQL to begin with — it fills in a filter (the same kind the Filters page builds), which is evaluated in memory. That was true before this change and still is; it is what keeps the AI from ever reaching a column it shouldn't.",
      "\"View as SQL\" on an answer opens a console showing the query that filter is equivalent to — labeled as an equivalence, not a transcript, since the AI itself never produced or ran it.",
      "\"Write your own\" clears the editor for a real query: a schema tree on the left lists every allowed table and column (read live from the database, so it can't go stale), and clicking one inserts it at the cursor.",
      "Run query executes against the actual database and shows results in a grid below — row count, elapsed time, and a note if a 500-row cap cut anything off.",
      "Available to Administrators only, the same bar as Decision Trees and the map settings, because this reads the database directly rather than through a curated grid.",
    ],
    note: "Read-only in a way enforced by Postgres itself, not just application code: every query runs inside a SET TRANSACTION READ ONLY block with an 8-second timeout, must be a single SELECT/WITH statement, and can only reference an allow-list of tables that excludes users entirely — asking for it, directly or through a join, is rejected before the database ever sees it. This is real protection against a mistaken or malicious query, not against a signed-in Administrator misusing credentials they already hold — that trust boundary is unchanged from before. No schema migration — new server logic and UI only.",
  },
  {
    date: "2026-09-02",
    title: "Export a grid to Excel",
    pr: 21,
    summary:
      "Water Inventory and Inspections each get an Export to Excel button. The file contains what is on screen — same filters, same sort.",
    changes: [
      "A real .xlsx, not a renamed CSV: numbers arrive as numbers and dates as dates, so a column of diameters sorts and sums properly instead of ordering 10 before 8.",
      "The header row is frozen and every column has a filter, because this is a sheet people will sort and slice.",
      "The sheet says what it is and which filters produced it, so an extract is never mistaken for the whole network.",
      "The spreadsheet carries more columns than the grid does — pressure class, joint type, manufacturer and the rest, which you would otherwise look up one segment at a time.",
      "Inspections export every numeric rating as its own column, discovered from the template, so adding a question to the form adds a column here.",
      "Model Results exports two sheets in one file: the transition summary, and every segment behind it — so a figure in the summary can be traced to its rows.",
      "The Filters page exports to Excel as well as CSV, including a filter you have built but not saved.",
    ],
    note: "The export button is disabled when the filters match nothing. Reports keep their existing CSV download.",
  },
  {
    date: "2026-09-02",
    title: "The network on the map now looks like a water system",
    pr: 20,
    summary:
      "Segments were scattered as unconnected lines at random angles over farmland. They now run along streets, joined into one network.",
    changes: [
      "Mains follow a street grid and share junctions, with a heavy backbone through the middle of town and smaller pipe out on the blocks.",
      "The largest diameters sit on the trunk mains, so the map reads the way a system diagram should.",
      "Service areas are contiguous parts of town rather than overlapping circles.",
      "Each segment's recorded length is the length of the run it occupies, so the mileage on the dashboard matches what is drawn.",
    ],
    note: "The data is still invented — no real utility's layout is reproduced. Run npm run db:reshape to re-lay an existing database; it changes geometry only and leaves inspections, wishlist items and users alone.",
  },
  {
    date: "2026-09-02",
    title: "Map filters actually redraw the map, plus wishlist tags and a hover-card setting",
    pr: 19,
    summary:
      "The map was ignoring your filters. That is fixed, the basemap no longer says API KEY REQUIRED across it, and the map and wishlist each gained a setting you asked for.",
    changes: [
      "Network Map has Condition as a standing filter, using your configured bands.",
      "Settings -> General -> Map chooses what the hover card shows, with a live preview built from a real segment. Only ticked fields are fetched, so a shorter card is also a smaller page.",
      "Wishlist items can be tagged with the page they are about, and filtered by it — the dropdown counts open ideas per page so you can see where requests are piling up.",
      "A tag stores the page address rather than its name, so renaming a page keeps every tag pointing at it.",
    ],
    fixes: [
      "Filtering the Network Map changed the count in the heading but not the map. Choosing a filter is a client-side navigation, which re-renders the page without rebuilding the map, and the map only ever read the data it was given on first load. It now redraws and re-frames on what is left.",
      "The basemap was stamped API KEY REQUIRED across every tile. CARTO began requiring a key after this was built; the map now uses OpenStreetMap's own tiles, which need none.",
    ],
    note: "Adds a location column to wishlist_items and a small organization_settings table, so this one needs a migration before deploying.",
  },
  {
    date: "2026-09-02",
    title: "Stop promising a development phase that already shipped",
    pr: 18,
    summary:
      "The Documents tab said document management would arrive in Phase 8. Phase 8 — reporting and administration — shipped some time ago, and document management was never part of it.",
    changes: [
      "The Documents tab on a segment now says what it will hold and that nothing is stored yet, without naming a phase or a date.",
      "Sidebar entries no longer carry a development phase. Every page is live, so the field fed a badge that never appeared.",
    ],
    note: "No schema change. The documents table still exists and is still unused — this is wording and dead configuration, not the feature itself.",
  },
  {
    date: "2026-09-01",
    title: "Hide pages, unsaved-change markers, a pinned save bar, and drillable model results",
    pr: 17,
    summary:
      "Four changes: tidy the sidebar, see at a glance what you have edited, save without scrolling, and open a model-results row into the segments behind it.",
    changes: [
      "Settings -> Navigation now has a Showing/Hidden toggle per page. Hiding removes it from the sidebar only — the page keeps working and its URL keeps resolving, and a page you are currently on stays visible so you cannot strand yourself.",
      "Editing a record marks each changed field with an amber dot and an amber border, and the footer counts them. Changing a value back to what was stored clears the marker.",
      "Save, Cancel and the lock state now sit in a bar pinned to the bottom of the window, so a change made at the top of a long record can be saved without scrolling to find the button.",
      "Save is disabled until something actually changes, and Cancel becomes Discard changes when there is something to discard.",
      "The Navigation page gets the same pinned bar and unsaved-change count, and marks the rows you changed — an amber dot beside the page name, an outline round the field or the Showing/Hidden toggle, whichever you touched.",
      "Ask is now called AI Assistant. Its address is unchanged, so existing links still work.",
      "On Model Results, clicking a transition row opens the segments behind it — worst final condition first, with start and end WCI, the change, treatments applied, and a link through to each segment.",
    ],
    fixes: [
      "The ten tabs on a segment page wrapped onto three rows but the row kept a one-line height, so on a phone they overlapped the card beneath. Found while checking the new footer on a narrow screen.",
    ],
    note: "Adds a hidden column to navigation_labels, so this one needs a migration before deploying.",
  },
  {
    date: "2026-09-01",
    title: "Ask — questions about the network in plain English",
    pr: 15,
    summary:
      "A new Ask page under Overview. Type a question, get the matching segments back in a grid with clickable Water IDs.",
    changes: [
      "Ask things like 'all 12\" waterlines in Highland Park' or 'cast iron in poor condition serving more than 200 customers'.",
      "Results come back as a grid; the Water ID on each row opens that segment.",
      "The criteria it used are shown above the results, so you can see how it read your question and correct it if it read it wrong.",
      "Questions that are not about the water network are declined rather than answered.",
      "There is no sorting yet, so \"the oldest\" or \"the largest\" is answered by filtering to that range — it tells you when it has done this.",
    ],
    note: "Needs an ANTHROPIC_API_KEY in the environment. Until one is set the page explains what it needs rather than erroring. The assistant never writes database queries — it fills in the same criteria the Filters page produces, over the same curated schema, so it can only reach fields already made filterable.",
  },
  {
    date: "2026-09-01",
    title: "Age is sortable on Water Inventory",
    pr: 14,
    summary: "The Age column now sorts, and shows a plain number rather than \"81 yr\".",
    changes: [
      "Click Age to sort youngest or oldest first, the same as any other column.",
      "The unit is dropped from each cell — the column heading already says Age.",
    ],
    note: "Age is not stored anywhere; it is today minus the installation date. Sorting by age is therefore the exact inverse of sorting by install date, which is how it is done rather than by adding a column that would go stale.",
  },
  {
    date: "2026-08-25",
    title: "Decision trees moved out of Treatments, and this build log",
    pr: 13,
    summary:
      "Decision trees are now their own page, rebuilt around grouped AND/OR conditions instead of a binary tree. This build log is the other half of the change.",
    changes: [
      "Decision Trees is its own card under Settings → Modeling. Pick a treatment, then add as many named rules to it as you need.",
      "A rule is a set of conditions joined by Match all or Match any, and groups can be nested, so precedence is something you can see rather than infer.",
      "Operators: is, is not, greater than, at least, less than, at most, between, is one of, is not one of, has no value, has a value.",
      "Values are chosen from a dropdown where the inventory has a fixed set — materials and criticality come from what your segments actually hold.",
      "Where a treatment has several rules, you choose whether an asset qualifies by matching any one of them or all of them.",
      "Every rule can be tested against five real segments spread across the condition range, with a trace showing which conditions passed and what the segment actually held.",
      "The decision tree section is gone from the Treatments page, which now links across to the new one.",
      "Build Log added under Settings → Administration — this page.",
    ],
    fixes: [
      "The existing Relining rule, written in the old binary format, is converted rather than dropped; it gates exactly the same segments as before.",
    ],
    note: "No database migration.",
  },
  {
    date: "2026-08-25",
    title: "Saved filters on the grids, column sorting, editable records",
    pr: 12,
    summary:
      "The filters saved on the Filters page become usable across the app, grids gained sorting, and records can now be edited in place.",
    changes: [
      "Saved filter dropdown on Water Inventory, Network and Inspections.",
      "Column sorting on every grid — click for ascending, again for descending, a third time to clear.",
      "Per-column filter dropdowns, with sort and filter both held in the URL so a view is a link you can send.",
      "Inspections gained the same add-a-field filter bar as the asset pages: inspector, date range, minimum quality, follow-up.",
      "Asset and inspection pages open read-only with an Unlock to edit toggle and a Save button. Executives stay read-only.",
      "Editing a condition rating recalculates the inspection's WCI rather than leaving the old score in place.",
    ],
    fixes: [
      "Dates were rendered in the server's timezone but stored as UTC, so every calendar date showed a day early on machines behind UTC.",
    ],
  },
  {
    date: "2026-08-25",
    title: "More filter fields, tab-aware breadcrumbs, and a Theme card",
    pr: 11,
    summary: "Filter bars gained an Add a filter dropdown, breadcrumbs learned which Settings tab a page belongs to, and the theme became configurable.",
    changes: [
      "Add a filter dropdown on the Assets and Network filter bars: criticality, customer type, pressure zone, and ranges for diameter, customers served and install year.",
      "Breadcrumbs now name the tab a page came from, so Settings → Modeling → Metrics goes back where you started.",
      "Theme card under Settings → General: light and dark mode plus accent colours.",
    ],
    fixes: [
      "Material and diameter filters were overwriting each other, so combining them silently dropped the material. Cast Iron plus 12–24″ returned 85 segments; it now returns 30.",
      "The same overwrite existed for pressure zone against service area.",
    ],
  },
  {
    date: "2026-08-25",
    title: "Settings reorganised into four tabs",
    pr: 10,
    summary: "Administration stopped being a separate page; everything it held moved into Settings.",
    changes: [
      "Four tabs: General, Administration, Database and Modeling, with General as the default.",
      "System in the sidebar is down to Reports and Settings.",
      "Sidebar items are indented under their section, and section titles can be renamed on the Navigation page.",
      "The tab is held in the URL, so it is linkable and survives a refresh.",
      "Old /administration links redirect rather than breaking.",
    ],
  },
  {
    date: "2026-08-25",
    title: "A filter builder, with saved filters",
    pr: 9,
    summary: "A Filters page for picking columns, setting criteria and saving the result under a name the team shares.",
    changes: [
      "Collapsible, searchable schema tree — tick a field or drag it into the column list.",
      "Drag to reorder columns, numbered so the output order is explicit.",
      "Eleven operators, with match all or match any.",
      "Run to see matching segments with a count, and export to CSV.",
      "Save, update and delete named filters, shared across the team and attributed.",
    ],
    note: "Built over a curated 48-field schema rather than the raw tables, which hold credentials and database plumbing.",
  },
];

export function entryCount(): number {
  return ENTRIES.length;
}

export function latestEntry(): BuildEntry | undefined {
  return ENTRIES[0];
}
