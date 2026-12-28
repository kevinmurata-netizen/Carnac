import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireCard } from "@/server/guard";
import { listSources } from "@/server/integrations/sources";
import { workspace } from "@/server/integrations/runs";
import { ReviewForm, Setup } from "./forms";

const path = "/settings/integrations/review";
const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
type Run = NonNullable<Awaited<ReturnType<typeof workspace>>["run"]>;

function RunDetails({ run }: { run: Run }) {
  const { profile, items, status } = run;
  const summary = run.summary as { VALID: number; INVALID: number; CONFLICT: number; mode: string };
  const active = profile.source.enabled && items.length === run.totalRows;
  return (
    <Card>
      <CardContent className="space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-muted-foreground">{status} · DRY RUN</p>
          <h2 className="text-lg font-semibold">{profile.source.name} / {profile.name} v{profile.version}</h2>
          <p className="text-sm text-muted-foreground">{profile.recordType} · {when(run.createdAt)} · Started by {run.initiatedBy}</p>
          {run.approvedAt && <p className="text-sm">Approved by {run.approvedBy} at {when(run.approvedAt)}</p>}
        </div>
        <p className="text-sm">{run.totalRows} total · {summary.VALID} valid · {summary.INVALID} invalid · {summary.CONFLICT} conflicts</p>
        {status === "BLOCKED" && <p>{summary.mode === "validate" ? "Validation-only profiles cannot be approved." : "Resolve the issues in the mapping or input and create a new preview."}</p>}
        {status === "COMPLETED" && <p>Verification passed. All operational writes were skipped.</p>}
        {!profile.source.enabled && <p>This source is disabled.</p>}
        {!items.length && <p>Row details have expired.</p>}
        {items.map(item => (
          <details key={item.id} className="rounded-lg border p-3 text-sm" open={item.status === "INVALID" || item.status === "CONFLICT"}>
            <summary className="cursor-pointer font-medium">Row {item.rowNumber} · {item.proposedAction ?? "Check input"} · {item.status}</summary>
            {(item.issues as string[]).map((issue, i) => <p key={i} className="mt-2 text-destructive">{issue}</p>)}
            {item.targetId && <p className="mt-2 break-all">Target {item.targetId}</p>}
            {(item.changes as { field: string; before: unknown; after: unknown; decision: string }[]).map(c => (
              <p className="mt-2 break-all" key={c.field}><strong>{c.field}</strong> · {c.decision}<br />
                {JSON.stringify(c.before)} → {JSON.stringify(c.after)}</p>
            ))}
            <pre className="mt-3 max-h-64 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(item.normalizedData, null, 2)}</pre>
          </details>
        ))}
        <ReviewForm key={run.id + status}>
          <input type="hidden" name="runId" value={run.id} />
          {active && status === "REVIEW" && <Button type="submit" name="action" value="approve">Approve dry run</Button>}
          {active && status === "APPROVED" && <Button type="submit" name="action" value="verify">Verify approved run</Button>}
          {["BLOCKED", "REVIEW", "APPROVED"].includes(status) && <Button type="submit" variant="outline" name="action" value="cancel">Cancel run</Button>}
        </ReviewForm>
        <Link className="block text-sm underline" href={path + "?profile=" + encodeURIComponent(profile.id)}>Start another preview</Link>
      </CardContent>
    </Card>
  );
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ profile?: string; run?: string }> }) {
  const { organizationId } = await requireCard("/settings/integrations");
  const query = await searchParams;
  const [{ profiles, runs, run, types }, sources] = await Promise.all([
    workspace(organizationId, typeof query.run === "string" ? query.run : undefined),
    listSources(organizationId),
  ]);
  if (query.run && !run) notFound();
  const enabled = sources.filter(s => s.enabled).map(({ id, name }) => ({ id, name }));
  return (
    <>
      <PageHeader title="Profiles & dry runs" description="Review proposed changes without writing to inventory, history or plans. Row details expire after seven days."
        actions={<Link className="text-sm underline" href="/settings/integrations">Manage sources</Link>} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {run ? <RunDetails run={run} /> : <Card><CardContent>
            {!enabled.length ? <p>Enable a source in Integrations to get started.</p> : (
              <Setup key={query.profile} initial={query.profile} sources={enabled} typeCode={types[0]?.code ?? "ASSET_TYPE"}
                profiles={profiles.map(p => ({ id: p.id, label: p.source.name + " / " + p.name + " v" + p.version,
                  sourceId: p.sourceId, name: p.name, mapping: JSON.stringify(p.mapping, null, 2) }))} />
            )}
          </CardContent></Card>}
        </div>
        <Card><CardContent>
          <div className="flex justify-between gap-2">
            <h2 className="font-semibold">Recent dry runs</h2>
            <Link href={path} className="text-sm underline">New preview</Link>
          </div>
          {!runs.length && <p className="mt-3 text-sm text-muted-foreground">No previews yet.</p>}
          <ul className="mt-3 divide-y">
            {runs.map(r => <li key={r.id}>
              <Link className="block break-words rounded p-2 text-sm hover:bg-muted aria-current:bg-muted"
                aria-current={r.id === run?.id ? "page" : undefined} href={path + "?run=" + encodeURIComponent(r.id)}>
                <strong>{r.profile.source.name} / {r.profile.name} v{r.profile.version}</strong>
                <p>{r.status} · {r.totalRows} rows</p>
                <p className="text-xs text-muted-foreground">{when(r.createdAt)}</p>
              </Link>
            </li>)}
          </ul>
        </CardContent></Card>
      </div>
    </>
  );
}
