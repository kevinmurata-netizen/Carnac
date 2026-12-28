import {
  Activity,
  Boxes,
  CalendarClock,
  ClipboardList,
  Compass,
  Database,
  DollarSign,
  FileUp,
  Filter,
  GitBranch,
  Gauge,
  KeyRound,
  Layers,
  Map as MapIcon,
  Palette,
  Plug,
  Route,
  Ruler,
  ListChecks,
  ListTodo,
  Scale,
  ListOrdered,
  ShieldAlert,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/**
 * Every card on the Settings tabs, in one list.
 *
 * This is the single source of truth for two things that used to be written out
 * separately: what the Settings page renders, and what an Administrator can
 * grant or withhold per role. Adding a card here makes it appear on its tab
 * *and* gives it a permissions row — so a new card can never quietly ship
 * without access control, which is exactly the failure mode a hand-maintained
 * second list invites.
 *
 * A card and the page behind it are one permission, not two. Every card links
 * to a page reachable only through it, so splitting them would mean two rows
 * that can contradict each other with no way to act on the contradiction.
 */

export const SETTINGS_TABS = [
  { key: "general", label: "General" },
  { key: "administration", label: "Administration" },
  { key: "database", label: "Database" },
  { key: "modeling", label: "Modeling" },
] as const;

export type SettingsTabKey = (typeof SETTINGS_TABS)[number]["key"];

export type SettingsCard = {
  /** Stable identity, used for the permission resource key and the summary
   * lookup. Never reuse one for a different card. */
  key: string;
  href: string;
  tab: SettingsTabKey;
  /** The name in code; a per-organization rename overrides it. */
  title: string;
  icon: LucideIcon;
  detail: string;
  /**
   * An older card's href whose stored permissions still speak for this one.
   *
   * Permissions are keyed by href, so splitting or moving a card would drop
   * every override an Administrator had set for it — silently granting read
   * where it had been withheld, or withholding write where it had been given.
   * Naming the predecessor here keeps the old answer until someone sets a new
   * one for this card specifically.
   */
  replaces?: string;
  /** Fixed access, excluded from the editable role matrix. */
  administratorOnly?: boolean;
};

export const SETTINGS_CARDS: SettingsCard[] = [
  // ---- General ----
  {
    key: "asset-types",
    href: "/settings/asset-types",
    tab: "general",
    title: "Asset Types",
    icon: Layers,
    detail:
      "The kinds of asset this utility holds and the attributes recorded against each one — a type cannot carry data until it has attributes.",
    replaces: "/settings/configuration",
  },
  {
    key: "inspection-templates",
    href: "/settings/inspection-templates",
    tab: "general",
    title: "Inspection Templates",
    icon: ClipboardList,
    detail: "The forms used in the field, and which asset type each one is for.",
    replaces: "/settings/configuration",
  },
  {
    key: "branding",
    href: "/settings/branding",
    tab: "general",
    title: "Branding",
    icon: Sparkles,
    detail:
      "The product's name, tagline and logo, and what the network's assets are called — water, power or anything else.",
  },
  {
    key: "navigation",
    href: "/settings/navigation",
    tab: "general",
    title: "Navigation",
    icon: Compass,
    detail:
      "Rename any page or sidebar section. The sidebar, breadcrumb trail and page heading all follow; URLs stay as they are.",
  },
  {
    key: "filters",
    href: "/filters",
    tab: "general",
    title: "Filters",
    icon: Filter,
    detail:
      "Pick columns from the schema, set criteria, and save the result as a named filter the team can reuse.",
  },
  {
    key: "theme",
    href: "/settings/theme",
    tab: "general",
    title: "Theme",
    icon: Palette,
    detail: "Set how the app looks on this device. Follows your operating system unless you choose otherwise.",
  },
  {
    key: "map",
    href: "/settings/map",
    tab: "general",
    title: "Map",
    icon: MapIcon,
    detail: "What the hover card shows on the Network Map, previewed against a real {item}.",
  },
  {
    key: "activity",
    href: "/administration/activity",
    tab: "general",
    title: "Activity & Audit",
    icon: ShieldCheck,
    detail: "Derived from the created and updated timestamps carried on the records themselves.",
  },

  // ---- Administration ----
  {
    key: "integrations",
    href: "/settings/integrations",
    tab: "administration",
    title: "Integrations",
    icon: Plug,
    detail: "Register GIS and maintenance systems as sources for future imports.",
    administratorOnly: true,
  },
  {
    key: "users",
    href: "/administration/users",
    tab: "administration",
    title: "Users",
    icon: Users,
    detail: "Add people, assign a role, reset passwords and deactivate accounts.",
  },
  {
    key: "roles",
    href: "/administration/roles",
    tab: "administration",
    title: "Roles & Permissions",
    icon: KeyRound,
    detail: "What each role can open, change, and see in the sidebar — page by page and card by card.",
  },
  {
    key: "wishlist",
    href: "/administration/wishlist",
    tab: "administration",
    title: "Wishlist",
    icon: ListTodo,
    detail: "A shared list anyone signed in can add to, tick off or edit.",
  },
  {
    key: "build-log",
    href: "/settings/build-log",
    tab: "administration",
    title: "Build Log",
    icon: ScrollText,
    detail: "Written alongside each change, so it never drifts from what is actually deployed.",
  },

  // ---- Database ----
  {
    key: "database",
    href: "/settings/database",
    tab: "database",
    title: "Database Connection",
    icon: Database,
    detail:
      "Read from the live connection, so a stale connection string shows as unreachable rather than silently reporting health.",
  },
  {
    key: "fields",
    href: "/administration/fields",
    tab: "database",
    title: "Fields",
    icon: ListChecks,
    detail: "What inspectors are asked, and what the inventory records against each {item}.",
  },
  {
    key: "import",
    href: "/administration/import",
    tab: "database",
    title: "Data Import",
    icon: FileUp,
    detail: "Validated in full before anything is written, so a bad row cannot half-import a file.",
  },

  // ---- Modeling ----
  {
    key: "condition-index",
    href: "/settings/condition-index",
    tab: "modeling",
    title: "Condition Index",
    icon: Gauge,
    detail: "Which inspection fields feed the score and how much each one counts.",
  },
  {
    key: "condition-models",
    href: "/settings/condition-models",
    tab: "modeling",
    title: "Metrics",
    icon: Gauge,
    detail: "The bands that turn a score into a grade, plus metrics built on any numeric field.",
  },
  {
    key: "treatments",
    href: "/settings/treatments",
    tab: "modeling",
    title: "Treatments",
    icon: Wrench,
    detail:
      "The library: what each treatment does to condition and failure probability, how long it lasts, and the rules deciding when it can be used.",
  },
  {
    key: "treatment-costs",
    href: "/settings/treatment-costs",
    tab: "modeling",
    title: "Treatment Costs",
    icon: DollarSign,
    detail:
      "Every price across the library in one place, with the rule that selects each one — so an annual rate review is a single screen.",
  },
  {
    key: "treatment-rules",
    href: "/settings/treatment-rules",
    tab: "modeling",
    title: "Treatment Rules",
    icon: GitBranch,
    detail:
      "Named conditions that decide whether an asset qualifies for a treatment. Written once, attached to as many treatments as they apply to.",
  },
  {
    key: "treatment-effects",
    href: "/settings/treatment-effects",
    tab: "modeling",
    title: "Treatment Effects",
    icon: Sparkles,
    detail:
      "What a treatment does to condition, failure probability and remaining life. Written once, added to as many treatments as it applies to.",
  },
  {
    key: "treatment-combinations",
    href: "/settings/treatment-combinations",
    tab: "modeling",
    title: "Treatment Combinations",
    icon: Layers,
    detail:
      "Treatments you would apply together on one asset in one year, so the model can price the bundle instead of only the parts.",
  },
  {
    key: "scale-factor",
    href: "/settings/scale-factor",
    tab: "modeling",
    title: "Scale Factor",
    icon: Ruler,
    detail:
      "How big a piece of work each asset represents, written as a formula over its own fields. Multiplies the Priority Score, so a long main is not outranked by a short one for the same job.",
  },
  {
    key: "scenario-weights",
    href: "/settings/scenario-weights",
    tab: "modeling",
    title: "Scenario Weights",
    icon: Scale,
    detail:
      "Two named weightings. Benefit Weight is how much condition, risk and life-cycle cost each count toward a treatment's worth; Category Weight is how far a scenario leans toward repair, renewal or retirement. Chosen on a scenario rather than retyped each time.",
  },
  {
    key: "category-funding",
    href: "/settings/category-funding",
    tab: "modeling",
    title: "Category Funding",
    icon: ListOrdered,
    detail:
      "The most of each year's budget that repair, rehabilitation and renewal may each take. Limits, not a spending order: work is chosen across all of them at once.",
  },
  {
    key: "lead-times",
    href: "/settings/lead-times",
    tab: "modeling",
    title: "Delivery Lead Times",
    icon: CalendarClock,
    detail:
      "How long after work is decided its money leaves the budget, and how long before it is built. Per category, with exceptions per treatment. Named sets, so two delivery policies can be run over the same network.",
  },
  {
    key: "corridor-bundling",
    href: "/settings/corridor-bundling",
    tab: "modeling",
    title: "Corridor Bundling",
    icon: Route,
    detail:
      "Which assets are close enough that doing their work together saves money — by distance, or by a shared attribute such as the street — and what each pair of asset types saves when it does.",
  },
  {
    key: "rollup",
    href: "/settings/rollup",
    tab: "modeling",
    title: "Component Roll-up",
    icon: Boxes,
    detail:
      "How an asset's components — a reservoir's shell, roof and coating — become one asset score. A choice of strategy, with a preview of what changing it would do before it is applied.",
  },
  {
    key: "deterioration-models",
    href: "/settings/deterioration-models",
    tab: "modeling",
    title: "Deterioration Models",
    icon: TrendingDown,
    detail: "Service life and curve shape per material, and the Markov transition matrix.",
  },
  {
    key: "criticality",
    href: "/settings/criticality",
    tab: "modeling",
    title: "Criticality",
    icon: Target,
    detail:
      "Formulas that work out how much each asset matters, from its own fields and basic maths. Criticality is what ranks the projects a work plan funds first.",
  },
  {
    key: "risk-models",
    href: "/settings/risk-models",
    tab: "modeling",
    title: "Risk Models",
    icon: ShieldAlert,
    detail: "How much each factor counts toward probability and consequence of failure.",
  },
  {
    key: "failure-types",
    href: "/settings/failure-types",
    tab: "modeling",
    title: "Failure Types",
    icon: Activity,
    detail: "Reference data for recording what went wrong when a {item} fails.",
  },
];

/** Lookup by the href a page knows about itself. */
export const CARD_BY_HREF = new Map(SETTINGS_CARDS.map((c) => [c.href, c]));

/** For each card that replaced an older one, the href whose stored permissions
 * still answer for it. Read by server/permissions.ts. */
export const PREVIOUS_CARD_HREF = new Map(
  SETTINGS_CARDS.filter((c) => c.replaces).map((c) => [c.href, c.replaces!])
);
