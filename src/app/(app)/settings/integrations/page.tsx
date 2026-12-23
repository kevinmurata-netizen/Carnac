import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireCard } from "@/server/guard";
import { listSources } from "@/server/integrations/sources";
import { AddSource, SourceRow } from "./source-forms";

export default async function IntegrationsPage() {
  const { organizationId } = await requireCard("/settings/integrations");
  const sources = await listSources(organizationId);
  return (
    <>
      <PageHeader actions={<div className="flex flex-wrap items-center gap-3"><Link className="text-sm font-medium underline" href="/settings/integrations/csv">Sync assets from CSV</Link><Link className="text-sm font-medium underline" href="/settings/integrations/history">GIS &amp; history imports</Link><Link className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" href="/settings/integrations/review">Profiles &amp; dry runs</Link></div>} title="Integrations" description="Register the systems that supply your utility’s data." />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_21rem]">
        <Card className="min-w-0">
          <CardContent>
            <h2 className="font-semibold">Registered sources ({sources.length})</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enabling a source marks it for future imports. No connection or synchronization starts here.
            </p>
            <ul className="mt-4 divide-y">
              {sources.map(source => (
                <SourceRow key={source.id + source.updatedAt.toISOString()} source={source} />
              ))}
            </ul>
            {!sources.length && (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No sources yet. Add a source for each system or site you plan to import from.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <h2 className="mb-4 font-semibold">Add a source</h2>
            <AddSource />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
