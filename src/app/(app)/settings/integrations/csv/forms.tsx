"use client";

import { useActionState, useState } from "react";
import { csvLimit, readCsv, type CsvSettings } from "@/domain/integrations/csv";
import type { csvWorkspace } from "@/server/integrations/csv";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { csvAction } from "./actions";

const control = "block mt-1 w-full min-w-0 rounded-lg border bg-background p-2 text-sm font-normal";
type Setup = Pick<Awaited<ReturnType<typeof csvWorkspace>>, "profiles" | "types">;
type Field = CsvSettings["fields"][number];

export function Upload({ types, sources, profiles }: Setup & { sources: { id: string; name: string }[] }) {
  const [source, setSource] = useState(sources[0].id);
  const [name, setName] = useState("");
  const [selected, select] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [fileError, setFileError] = useState("");
  const [count, setCount] = useState(0);
  const [error, submit, pending] = useActionState(csvAction, "");
  const initial: CsvSettings = { format: "asset-csv-v1", mode: "validate", typeId: types[0].id,
    namespace: types[0].code, externalId: "", assetCode: "", fields: [] };
  const [config, set] = useState(initial);
  const type = types.find(t => t.id === config.typeId);
  const update = (patch: Partial<CsvSettings>) => set({ ...config, ...patch });
  const change = (target: string, input: string, policy: Field["policy"]) => {
    const fields = config.fields.filter(f => f.target !== target);
    if (input) fields.push({ target, input, policy });
    update({ fields });
  };
  const options = headers.map(h => <option key={h}>{h}</option>);
  const missing = [config.assetCode, config.externalId, ...config.fields.map(f => f.input)]
    .filter(c => c && !headers.includes(c));
  return (
    <form action={submit} className="space-y-5 text-sm">
      <input type="hidden" name="action" value="preview" />
      <input type="hidden" name="mapping" value={JSON.stringify(config)} />
      <label className="block font-medium">Saved mapping
        <select className={control} value={selected} onChange={e => {
          const p = profiles.find(p => p.id === e.target.value);
          select(e.target.value);
          setName(p?.name ?? "");
          setSource(p?.sourceId ?? sources[0].id);
          set(p?.settings ?? initial);
        }}>
          <option value="">New mapping</option>
          {profiles.map(p => <option value={p.id} key={p.id}>{p.label}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Source<select name="source" className={control} value={source} onChange={e => setSource(e.target.value)}>
          {sources.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}
        </select></label>
        <label>Mapping name<Input required name="name" maxLength={160} value={name} className="mt-1"
          onChange={e => setName(e.target.value)} placeholder="District inventory" /></label>
        <label>Asset type<select className={control} value={config.typeId} onChange={e => {
          const t = types.find(t => t.id === e.target.value)!;
          update({ typeId: t.id, namespace: t.code, fields: [] });
        }}>
          {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select></label>
        <label>Site or layer (keep stable)<Input required className="mt-1" maxLength={160}
          value={config.namespace} onChange={e => update({ namespace: e.target.value })} /></label>
        <label>Mode<select className={control} value={config.mode}
          onChange={e => update({ mode: e.target.value as CsvSettings["mode"] })}>
          <option value="validate">Validate only</option><option value="create">Create only</option>
          <option value="update">Update only</option><option value="both">Create and update</option>
        </select></label>
        <label>UTF-8 CSV · up to 100 rows, 512 KB
          <Input className="mt-1" type="file" required name="file" accept=".csv,text/csv" onChange={async e => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            setHeaders([]); setFileError("");
            if (!file) return;
            try {
              if (file.size > csvLimit) throw new Error("File exceeds 512 KB.");
              const data = readCsv(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
              if (input.files?.[0] !== file) return;
              setHeaders(data.headers);
              setCount(data.rows.length);
            } catch (err) { setFileError(err instanceof Error ? err.message : "Check the file."); }
          }} />
        </label>
      </div>
      {fileError && <p role="alert" className="text-destructive">{fileError}</p>}
      {headers.length > 0 && <>
        <h2 className="border-t pt-4 font-semibold">Match columns · {count} records</h2>
        <p className="text-muted-foreground">Use a permanent external ID. Match the displayed units. Dates use YYYY-MM-DD.
          Blank cells preserve existing values. * Required for new assets.</p>
        {missing.length > 0 && <p role="alert">Missing columns: {missing.join(", ")}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label>External ID<select className={control} required value={config.externalId}
            onChange={e => update({ externalId: e.target.value })}><option value="">Choose column</option>{options}</select></label>
          <label>Asset code<select className={control} required value={config.assetCode}
            onChange={e => update({ assetCode: e.target.value })}><option value="">Choose column</option>{options}</select></label>
        </div>
        <div className="divide-y">
          {type?.fields.map(d => {
            const f = config.fields.find(field => field.target === d.target);
            return <div className="grid items-center gap-2 py-2 sm:grid-cols-3" key={d.target}>
              <label htmlFor={d.target}>{d.label}{d.required && " *"}</label>
              <select id={d.target} className={control} value={f?.input ?? ""}
                onChange={e => change(d.target, e.target.value, f?.policy ?? "fill")}>
                <option value="">Skip</option>{options}
              </select>
              <select aria-label={d.label + " policy"} disabled={!f} className={control + " disabled:opacity-50"} value={f?.policy ?? "fill"}
                onChange={e => change(d.target, f!.input, e.target.value as Field["policy"])}>
                <option value="fill">Fill blanks only</option><option value="external">Allow updates</option>
              </select>
            </div>;
          })}
        </div>
        <Button type="submit" disabled={pending || !type || !!missing.length}>{pending ? "Checking…" : "Save mapping and preview"}</Button>
      </>}
      {error && <p role="alert" className="text-destructive">{error} Reselect your CSV if needed.</p>}
    </form>
  );
}

export function Decision({ id, links, canApply }: { id: string; links: { row: number; code: string }[]; canApply: boolean }) {
  const [error, submit, pending] = useActionState(csvAction, "");
  return (
    <form action={submit} className="space-y-3 border-t pt-4 text-sm">
      <input type="hidden" name="runId" value={id} />
      {canApply && <>
        {links.map(link => <label key={link.row} className="block">
          <input required type="checkbox" name="link" value={link.row} /> Confirm row {link.row} belongs to existing asset {link.code}
        </label>)}
        <label className="block font-medium"><input required type="checkbox" name="approval" value="yes" /> I approve these inventory changes.</label>
        <Button disabled={pending} type="submit" name="action" value="apply">Apply to inventory</Button>
      </>}
      <Button formNoValidate disabled={pending} className="ml-2" variant="outline" type="submit" name="action" value="cancel">Cancel batch</Button>
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </form>
  );
}
