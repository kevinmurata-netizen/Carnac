import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireCard } from "@/server/guard";
import { categories, historyConfig, type Input } from "@/domain/integrations/history";
import { historyWorkspace } from "@/server/integrations/history";
import { listSources } from "@/server/integrations/sources";
import { Decision, Upload } from "./forms";

const path = "/settings/integrations/history";
type Run = NonNullable<Awaited<ReturnType<typeof historyWorkspace>>["run"]>;

function Details({ run }: { run: Run }) {
  const config = historyConfig.parse(run.profile.mapping);
  const canApply = run.status === "REVIEW" && run.profile.source.enabled && run.totalRows === run.items.length;
  return <div className="space-y-4 text-sm">
    <div>
      <p className="font-medium text-primary">{categories[config.category]} · {run.status}</p>
      <h2 className="text-lg font-semibold">{run.profile.source.name} / {run.profile.name} v{run.profile.version}</h2>
      <p>{config.namespace} · {run.totalRows} records · {run.createdAt.toISOString()}</p>
    </div>
    {!run.items.length && <p>Preview expired.</p>}
    {!run.profile.source.enabled && <p>The source is disabled.</p>}
    {run.status === "BLOCKED" && <p>Correct the highlighted records and upload again. Nothing was applied.</p>}
    {run.status === "COMPLETED" && <p>Applied {run.items.filter(i => i.status === "APPLIED").length} · Skipped {run.items.filter(i => i.status === "SKIPPED").length}. Review risk separately where needed. Saved plans are unchanged.</p>}
    {run.items.map(i => {
      const { fields } = i.normalizedData as Input;
      const issues = i.issues as string[];
      const details = i.changes as { assets?: {assetCode: string}[]; proposed?: Record<string, unknown> };
      const proposal = details.proposed;
      return <details key={i.id} open={issues.length > 0 || i.proposedAction === "UPDATE"} className="rounded-lg border p-3">
        <summary className="cursor-pointer break-all font-medium">
          {i.rowNumber} · {fields.externalId} · {details.assets?.map(a => a.assetCode).join(", ") ?? fields.asset} · {i.proposedAction ?? i.status}
        </summary>
        {issues.map(issue => <p key={issue} className="my-2 rounded bg-muted p-2">{issue}</p>)}
        <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2 break-words">
          {Object.entries(fields).filter(([,v]) => v).map(([k,v]) => <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt><dd>{v}</dd>
          </div>)}
        </dl>
        {proposal && config.category === "INSPECTION" && i.proposedAction === "CREATE" &&
          <p className="mt-3">Condition score: {String(proposal.score ?? "Unavailable")}</p>}
        {proposal && config.category === "GEOMETRY" && <>
          {Number(proposal.metres) > 0 && <p className="my-2">Calculated length: {String(proposal.measured ?? proposal.metres)} {proposal.measured == null ? "m" : String(proposal.unit)} · Recorded: {String(proposal.recorded ?? "—")}</p>}
          <pre className="max-h-44 overflow-auto rounded bg-muted p-2 text-xs">Existing: {String(proposal.previous ?? "None")}{"\n"}Proposed: {String(proposal.next)}</pre>
        </>}
      </details>;
    })}
    {["BLOCKED","REVIEW"].includes(run.status) && <Decision id={run.id} canApply={canApply}
      links={run.items.filter(i => i.proposedAction === "LINK").map(i => i.rowNumber)} />}
    <Link className="block underline" href={path}>Upload another file</Link>
  </div>;
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{run?: string}> }) {
  const { organizationId } = await requireCard("/settings/integrations");
  const { run: id } = await searchParams;
  const [{ types, profiles, runs, run }, sources] = await Promise.all([
    historyWorkspace(organizationId, typeof id === "string" ? id : undefined), listSources(organizationId),
  ]);
  if (id && !run) notFound();
  const enabled = sources.filter(s => s.enabled).map(({ id, name }) => ({ id, name }));
  return <>
    <PageHeader title="GIS & history imports" description="Review locations and historical records for existing assets. Each batch requires approval."
      actions={<Link className="text-sm underline" href="/settings/integrations">Manage sources</Link>} />
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="min-w-0"><CardContent>
        {run ? <Details run={run} /> : enabled.length && types.length ?
          <Upload types={types} profiles={profiles} sources={enabled} /> : <p>Enable a source and configure an asset type first.</p>}
      </CardContent></Card>
      <Card><CardContent>
        <h2 className="mb-3 font-semibold">Recent batches</h2>
        <p className="mb-2 text-sm text-muted-foreground">Row details expire after seven days.</p>
        {runs.map(r => <Link className="block break-words border-t py-3 text-sm hover:underline" key={r.id}
          href={path + "?run=" + encodeURIComponent(r.id)}>
          <strong>{r.profile.name} v{r.profile.version}</strong> · {r.totalRows} records<br />
          {r.status} · {r.createdAt.toISOString().slice(0, 16)} UTC
        </Link>)}
      </CardContent></Card>
    </div>
  </>;
}
