import Link from "next/link";
import { getMeasureCodes, readMeasures } from "@/server/measures";
import { requireSession } from "@/server/guard";
import {
  listAssets,
  listMaterials,
  listServiceAreas,
  listCriticalities,
  listCustomerTypes,
  listPressureZones,
  listAssetTypes,
  listTypedAssets,
  type TypedAssetList,
} from "@/server/assets";
import { listSavedFilters } from "@/server/saved-filters";
import { rollUpAssets, type AssetRollup } from "@/server/rollup";
import { assetFiltersFromParams, inventoryTypeFromParams } from "@/server/grid-params";
import { PageHeader } from "@/components/layout/page-header";
import { RememberAssetView } from "@/components/filters/remember-asset-view";
import { AssetFilterBar } from "@/components/filters/asset-filter-bar";
import { SavedFilterSelect } from "@/components/filters/saved-filter-select";
import { ColumnHeader } from "@/components/grid/column-header";
import { ExportButton } from "@/components/grid/export-button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { ageInYears, formatNumber, formatStatus } from "@/lib/format";
import { formatMeasure } from "@/lib/measure-labels";
import { getMeasureLabels } from "@/server/measures";
import { AssetStatus } from "@prisma/client";
import { getAssetWords } from "@/server/branding";
import { countItems } from "@/lib/branding";
import { canRecordFieldData } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ACTIVE: "default",
  INACTIVE: "secondary",
  ABANDONED: "destructive",
  PLANNED: "outline",
  REMOVED: "outline",
};

const STATUS_OPTIONS = Object.values(AssetStatus);

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const session = await requireSession();
  const organizationId = session.user.organizationId;
  const words = await getAssetWords(organizationId);

  // Which kind of asset is being looked at. A modelled type by default — the
  // main network — because it is what this app plans; each modelled type has
  // its own tab, and the other types are here to be read in their own terms.
  const [assetTypes, inventoryType] = await Promise.all([
    listAssetTypes(organizationId),
    inventoryTypeFromParams(organizationId, params),
  ]);
  const typedCode = inventoryType ? null : (params.type ?? assetTypes[0]?.code);
  if (typedCode) {
    const typed = await listTypedAssets(organizationId, typedCode);
    if (typed) {
      // Each asset's score, rolled up from its components under the strategy
      // that governs its type — and which strategy that was, beside it.
      const rollups = await rollUpAssets(organizationId, typed.rows.map((r) => r.id));
      return (
        <>
          <RememberAssetView
            organizationId={organizationId}
            userId={session.user.id}
            typeCodes={assetTypes.map((t) => t.code)}
          />
          <TypedAssets typed={typed} assetTypes={assetTypes} rollups={rollups} canAdd={canRecordFieldData(session)} />
        </>
      );
    }
  }

  // Parsed by the same code the export route uses, so the spreadsheet can
  // never disagree with the screen.
  const filters = { ...(await assetFiltersFromParams(organizationId, params)), assetTypeId: inventoryType?.id };
  const measures = await getMeasureLabels(organizationId, inventoryType?.id);

  const [assets, materials, serviceAreas, criticalities, customerTypes, pressureZones, savedFilters, measuresOf] =
    await Promise.all([
      listAssets(organizationId, filters),
      listMaterials(organizationId),
      listServiceAreas(organizationId),
      listCriticalities(organizationId),
      listCustomerTypes(organizationId),
      listPressureZones(organizationId),
      listSavedFilters(organizationId),
      getMeasureCodes(organizationId),
    ]);

  return (
    <div>
      <RememberAssetView
        organizationId={organizationId}
        userId={session.user.id}
        typeCodes={assetTypes.map((t) => t.code)}
        filterIds={savedFilters.map((f) => f.id)}
      />
      <PageHeader
        title={`${words.singular} Inventory`}
        description={`${countItems(assets.length, words, formatNumber(assets.length))} matching current filters`}
        actions={<ExportButton href="/assets/export" count={assets.length} />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <AssetTypeTabs types={assetTypes} selected={inventoryType?.code ?? ""} />
        <SavedFilterSelect
          filters={savedFilters.map((f) => ({ id: f.id, name: f.name, criteriaCount: f.criteria.length }))}
        />
      </div>

      <AssetFilterBar
        key={JSON.stringify(params)}
        assetLabel={words.singular}
        materials={materials}
        serviceAreas={serviceAreas}
        criticalities={criticalities}
        customerTypes={customerTypes}
        pressureZones={pressureZones}
        values={params}
        action="/assets"
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <ColumnHeader label={`${words.singular} ID`} sortKey="assetCode" />
                <ColumnHeader label="Material" sortKey="material" filterParam="material" options={materials} />
                {measures.diameter.recorded && <ColumnHeader label={measures.diameter.name} sortKey="diameter" />}
                {measures.length.recorded && <ColumnHeader label={measures.length.heading} sortKey="length" />}
                <ColumnHeader label="Install Year" sortKey="installationDate" />
                <ColumnHeader label="Age" sortKey="age" />
                <ColumnHeader
                  label="Status"
                  sortKey="status"
                  filterParam="status"
                  options={STATUS_OPTIONS}
                />
                <ColumnHeader
                  label="Service Area"
                  sortKey="serviceArea"
                  filterParam="serviceArea"
                  options={serviceAreas}
                />
                <ColumnHeader label="Customers" sortKey="customers" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {assets.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                    No {words.items} match the current filters.
                  </TableCell>
                </TableRow>
              )}
              {assets.map((asset) => {
                const m = readMeasures(asset.attributeValues, measuresOf(asset.assetTypeId));
                const age = ageInYears(asset.installationDate);
                return (
                  <TableRow key={asset.id}>
                    <TableCell>
                      <Link href={`/assets/${asset.id}`} className="font-medium text-primary hover:underline">
                        {asset.assetCode}
                      </Link>
                    </TableCell>
                    <TableCell>{m.material ?? "—"}</TableCell>
                    {measures.diameter.recorded && <TableCell>{formatMeasure(m.diameter, measures.diameter)}</TableCell>}
                    {measures.length.recorded && <TableCell>{formatNumber(Math.round(m.length ?? 0))}</TableCell>}
                    <TableCell>{asset.installationDate ? asset.installationDate.getFullYear() : "—"}</TableCell>
                    <TableCell>{age ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[asset.status]}>{formatStatus(asset.status)}</Badge>
                    </TableCell>
                    <TableCell>{asset.location?.serviceArea ?? "—"}</TableCell>
                    <TableCell>
                      {m.customersServed
                        ? formatNumber(m.customersServed)
                        : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

/** The kinds of asset this organization holds, as links. A type with nothing
 * in it is still shown, because an empty Valve list is a fact about the data
 * rather than a missing feature. */
function AssetTypeTabs({
  types,
  selected,
}: {
  types: Array<{ code: string; name: string; count: number; isModelled: boolean }>;
  selected: string;
}) {
  if (types.length < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {types.map((type) => {
        const active = type.code === selected;
        return (
          <Link
            key={type.code}
            href={`/assets?type=${type.code}`}
            className={`rounded-md border px-2.5 py-1 text-sm ${
              active ? "border-primary bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {type.name}
            <span className="ml-1.5 tabular-nums text-xs text-muted-foreground">{formatNumber(type.count)}</span>
          </Link>
        );
      })}
    </div>
  );
}

/**
 * An asset's rolled-up score, and exactly how it was arrived at — the
 * strategy, where that strategy came from, and how much of the asset it
 * covers — so a number in this column is never a mystery.
 */
function RollupCells({ rollup }: { rollup: AssetRollup | undefined }) {
  const result = rollup?.result;
  if (!rollup || !result || result.scored === 0) {
    return (
      <>
        <TableCell className="text-muted-foreground">—</TableCell>
        <TableCell className="text-muted-foreground">—</TableCell>
        <TableCell className="text-xs text-muted-foreground">
          {rollup && rollup.components.length > 0 ? "No component scored yet" : "No components"}
        </TableCell>
      </>
    );
  }
  return (
    <>
      <TableCell className="tabular-nums font-medium">{result.condition.value ?? "—"}</TableCell>
      <TableCell className="tabular-nums">{result.risk.value ?? "—"}</TableCell>
      <TableCell className="min-w-56 text-xs">
        <div>
          {rollup.strategy?.name}{" "}
          <span className="text-muted-foreground">({rollup.strategy?.source})</span>
        </div>
        <div className="text-muted-foreground">
          {result.scored} of {result.total} components
          {result.driver ? ` · driven by ${result.driver.label}` : ""}
        </div>
      </TableCell>
    </>
  );
}

/**
 * Assets of a type other than waterline, read in that type's own terms.
 *
 * A reservoir has a capacity and an overflow elevation; a well has a setting
 * level and what it produced. None of those fit a grid built around diameter
 * and material, so the columns come from the type's own attribute definitions
 * rather than from anything written here.
 */
function TypedAssets({
  typed,
  assetTypes,
  rollups,
  canAdd,
}: {
  typed: TypedAssetList;
  assetTypes: Array<{ code: string; name: string; count: number; isModelled: boolean }>;
  rollups: AssetRollup[];
  canAdd: boolean;
}) {
  const rollupOf = new Map(rollups.map((r) => [r.assetId, r]));
  const anyComponents = rollups.some((r) => r.components.length > 0);
  const format = (value: string | number | boolean | Date | null, unit: string | null) => {
    if (value == null || value === "") return "—";
    // The sources give a year, not a date, and the attribute's own note says so.
    if (value instanceof Date) return String(value.getUTCFullYear());
    if (typeof value === "number") {
      // A currency unit belongs in front of the figure; everything else after.
      if (unit === "$") return `$${formatNumber(value)}`;
      if (unit === "$/AF") return `$${formatNumber(value)}/AF`;
      return `${formatNumber(value)}${unit ? ` ${unit}` : ""}`;
    }
    if (typeof value === "boolean") return value ? "Yes" : "No";
    // A year-by-year series is stored as JSON because the attribute model has
    // no series type. Nobody should have to read braces.
    if (value.startsWith("{") && value.endsWith("}")) {
      try {
        const series = JSON.parse(value) as Record<string, number>;
        return Object.entries(series)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([year, amount]) => `${year}: ${formatNumber(amount)}`)
          .join(" · ");
      } catch {
        return value;
      }
    }
    return value;
  };

  return (
    <div>
      <PageHeader
        title={typed.type.name}
        description={
          typed.type.description ??
          `${formatNumber(typed.rows.length)} ${typed.type.name.toLowerCase()}${typed.rows.length === 1 ? "" : "s"}`
        }
        actions={
          canAdd && (
            <Button
              nativeButton={false}
              render={
                <Link href={`/assets/new?type=${typed.type.code}`}>
                  <Plus className="mr-1 h-4 w-4" />
                  New {typed.type.name}
                </Link>
              }
            />
          )
        }
      />

      <div className="mb-4">
        <AssetTypeTabs types={assetTypes} selected={typed.type.code} />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableCell className="font-medium">ID</TableCell>
                  <TableCell className="font-medium">Name</TableCell>
                  <TableCell className="font-medium">Built</TableCell>
                  {anyComponents && (
                    <>
                      <TableCell className="font-medium">Condition</TableCell>
                      <TableCell className="font-medium">Risk</TableCell>
                      <TableCell className="font-medium">Scored by</TableCell>
                    </>
                  )}
                  {typed.columns.map((column) => (
                    <TableCell key={column.code} className="font-medium">
                      {column.label}
                      {column.unit ? <span className="text-muted-foreground"> ({column.unit})</span> : null}
                    </TableCell>
                  ))}
                  <TableCell className="font-medium">Status</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typed.rows.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={typed.columns.length + 4 + (anyComponents ? 3 : 0)}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No {typed.type.name.toLowerCase()} recorded yet{canAdd ? ` — add one with New ${typed.type.name}` : ""}.
                    </TableCell>
                  </TableRow>
                )}
                {typed.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link href={`/assets/${row.id}`} className="font-medium text-primary hover:underline">
                        {row.assetCode}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-72 text-sm">{row.name ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">
                      {row.installationDate ? row.installationDate.getUTCFullYear() : "—"}
                    </TableCell>
                    {anyComponents && <RollupCells rollup={rollupOf.get(row.id)} />}
                    {typed.columns.map((column) => (
                      <TableCell key={column.code} className="whitespace-nowrap text-sm">
                        {format(row.attributes[column.code] ?? null, column.unit)}
                      </TableCell>
                    ))}
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[row.status]}>{formatStatus(row.status)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <p className="mt-3 text-xs text-muted-foreground">
        Condition and risk here are rolled up from each asset&apos;s components, under the strategy named beside them —
        change it under Settings › Component Roll-up. Treatment planning and scenarios run over the modelled asset
        types, which this is not, so these assets take no part in them yet — modelling is turned on under Settings ›
        Asset Types.
      </p>
    </div>
  );
}
