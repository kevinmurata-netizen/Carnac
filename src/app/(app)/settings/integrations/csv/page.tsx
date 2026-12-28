import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCard } from "@/server/guard";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { csvWorkspace } from "@/server/integrations/csv";
import { listSources } from "@/server/integrations/sources";
import { csvSettings } from "@/domain/integrations/csv";
import { Decision, Upload } from "./forms";

const path = "/settings/integrations/csv";
type Run = NonNullable<Awaited<ReturnType<typeof csvWorkspace>>["run"]>;
function record(item: Run["items"][number]) {
  return (item.normalizedData as { record?: { externalId: string; assetCode: string } }).record;
}

function Preview({ run }: { run: Run }) {
  const config = csvSettings.parse(run.profile.mapping);
  const counts = ["CREATE", "LINK", "UPDATE", "UNCHANGED"].map(action =>
    run.items.filter(i => i.proposedAction === action).length + " " + action.toLowerCase());
  const canApply = run.status === "REVIEW" && run.profile.source.enabled && run.items.length === run.totalRows;
  return <div className="space-y-4 text-sm">
    <div>
      <p className="font-semibold text-primary">{run.status} · {run.totalRows} records</p>
      <h2 className="text-lg font-semibold">{run.profile.source.name} / {run.profile.name} v{run.profile.version}</h2>
      <p>{config.namespace} · Mode: {config.mode} · {run.createdAt.toISOString()}</p>
      {run.approvedAt && <p>Approved by {run.approvedBy} at {run.approvedAt.toISOString()}</p>}
    </div>
    <p className="text-muted-foreground">Record numbers count the header as row 1. A link can also update fields marked apply.</p>
    {run.items.length ? <p className="rounded-lg bg-muted p-3">{counts.join(" · ")}</p> : <p>Row details expired.</p>}
    {run.status === "BLOCKED" && <p>{config.mode === "validate" ? "Validation only. Choose a write mode for a new preview." :
      "This batch is blocked. Correct the conflicts or invalid values and upload again."}</p>}
    {run.status === "COMPLETED" && <p>Batch completed. Review risk assessments after inventory changes. Saved plans were left intact.</p>}
    {!run.profile.source.enabled && <p>The source is disabled.</p>}
    {run.items.some(i => i.status === "INVALID" || i.status === "CONFLICT") && (
      <a download="asset-import-issues.csv" className="block underline"
        href={"data:text/csv;charset=utf-8," + encodeURIComponent(["Record,Status,Issue", ...run.items.flatMap(i =>
          (i.issues as string[]).map(issue => [i.rowNumber, i.status, '"Issue: ' + issue.replaceAll('"', '""') + '"'].join(","))
        )].join("\r\n"))}>Download issues</a>
    )}
    {run.items.map(item => (
      <details className="rounded-lg border p-3" key={item.id} open={item.status === "CONFLICT" || item.status === "INVALID" || item.proposedAction === "LINK"}>
        <summary className="cursor-pointer break-words font-medium">
          Row {item.rowNumber} · {record(item)?.assetCode} · {item.proposedAction ?? "Check input"} · {item.status}
        </summary>
        <p className="mt-2 break-all text-muted-foreground">External ID {record(item)?.externalId ?? "unavailable"}</p>
        {(item.issues as string[]).map((issue, i) => <p key={i} className="text-destructive">{issue}</p>)}
        {(item.changes as { field: string; before: unknown; after: unknown; decision: string }[]).map(c => (
          <div key={c.field} className="mt-2 grid gap-1 break-all border-t pt-2 sm:grid-cols-3">
            <strong>{c.field}</strong><span>{String(c.before ?? "—")} → {String(c.after)}</span>
            <span>{c.decision === "preserve" ? "Keep existing" : c.decision}</span>
          </div>
        ))}
      </details>
    ))}
    {["REVIEW", "BLOCKED"].includes(run.status) && <Decision id={run.id} canApply={canApply}
      links={run.items.filter(i => i.proposedAction === "LINK").map(i => ({ row: i.rowNumber, code: record(i)!.assetCode }))} />}
    <Link href={path} className="block underline">Upload another CSV</Link>
  </div>;
}

export default async function AssetCsvPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const { organizationId } = await requireCard("/settings/integrations");
  const { run: id } = await searchParams;
  const [{ types, profiles, history, run }, sources] = await Promise.all([
    csvWorkspace(organizationId, typeof id === "string" ? id : undefined), listSources(organizationId),
  ]);
  if (id && !run) notFound();
  const enabled = sources.filter(s => s.enabled).map(({ id, name }) => ({ id, name }));
  return <>
    <PageHeader title="CSV asset synchronization" description="Preview before applying. Missing assets are never removed. GIS locations and planning results are unchanged."
      actions={<Link className="text-sm underline" href="/settings/integrations">Manage sources</Link>} />
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="min-w-0"><CardContent>
        {run ? <Preview run={run} /> : enabled.length && types.length ?
          <Upload types={types} profiles={profiles} sources={enabled} /> :
          <p>Configure an asset type and enable an integration source first.</p>}
      </CardContent></Card>
      <Card><CardContent>
        <h2 className="font-semibold">Recent CSV batches</h2>
        <p className="my-3 text-sm text-muted-foreground">Previews expire after seven days.</p>
        {history.map(h => <Link key={h.id} className="block break-words border-t py-3 text-sm hover:underline"
          href={path + "?run=" + encodeURIComponent(h.id)}>
          <strong>{h.profile.name} v{h.profile.version}</strong> · {h.totalRows} rows<br />
          {h.status} · {h.createdAt.toISOString().slice(0, 16)} UTC
        </Link>)}
      </CardContent></Card>
    </div>
  </>;
}
