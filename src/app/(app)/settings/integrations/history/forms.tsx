"use client";

import { useActionState, useState } from "react";
import { csvLimit } from "@/domain/integrations/csv";
import { categories, columns, readBatch, type HistoryConfig, type Category } from "@/domain/integrations/history";
import type { historyWorkspace } from "@/server/integrations/history";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { historyAction } from "./actions";

const control = "mt-1 block w-full min-w-0 rounded-lg border bg-background p-2";
type Setup = Pick<Awaited<ReturnType<typeof historyWorkspace>>, "types" | "profiles">;
const hints = {
  GEOMETRY: "Upload WGS84 GeoJSON with Point or LineString features. Map a stable text GlobalID and asset reference. Recorded lengths are preserved.",
  INSPECTION: "Use active inspector emails. Map template questions below. The inspection type defaults to Routine.",
  FAILURE: "Use the failure type code defined for this asset type. Each failure needs a stable event ID.",
  MAINTENANCE: "Use one ID per completed activity. Separate asset references with | and enter the shared total once. Omitted status means completed.",
};

export function Upload({ types, profiles, sources }: Setup & { sources: { id: string; name: string }[] }) {
  const [error, submit, pending] = useActionState(historyAction, "");
  const initial: HistoryConfig = { format: "history-v1", typeId: types[0].id, category: "GEOMETRY", namespace: "", columns: {} };
  const [config, set] = useState(initial);
  const [name, setName] = useState("");
  const [source, setSource] = useState(sources[0].id);
  const [selected, select] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const type = types.find(t => t.id === config.typeId);
  const template = type?.inspectionTemplates.find(t => t.id === config.templateId);
  const fields = columns(config.category, template?.fields);
  const gis = config.category === "GEOMETRY";
  const reset = (patch: Partial<HistoryConfig>) => {
    set({ ...config, templateId: undefined, ...patch, columns: {} });
    setHeaders([]); setMessage("");
  };
  return <form action={submit} className="space-y-4 text-sm">
    <input type="hidden" name="action" value="preview" />
    <input type="hidden" name="mapping" value={JSON.stringify(config)} />
    <label className="block">Saved mapping
      <select className={control} value={selected} onChange={e => {
        select(e.target.value);
        const p = profiles.find(p => p.id === e.target.value);
        set(p?.config ?? initial); setSource(p?.sourceId ?? sources[0].id); setName(p?.name ?? "");
        setHeaders([]); setMessage("");
      }}>
        <option value="">New mapping</option>
        {profiles.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Record type<select name="category" className={control} value={config.category}
        onChange={e => reset({ category: e.target.value as Category })}>
        {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Source<select className={control} name="source" value={source} onChange={e => setSource(e.target.value)}>
        {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select></label>
      <label>Mapping name<Input name="name" required maxLength={160} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Stable site or layer name<Input required maxLength={160} name="namespace" value={config.namespace}
        onChange={e => set({ ...config, namespace: e.target.value })} /></label>
      <label>Asset type<select className={control} value={config.typeId} onChange={e => reset({ typeId: e.target.value })}>
        {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
      <label>Asset ID namespace (optional)<Input value={config.assetNamespace ?? ""} placeholder="Blank uses inventory codes"
        onChange={e => set({ ...config, assetNamespace: e.target.value || undefined })} /></label>
      {config.category === "INSPECTION" && <label>Inspection template
        <select className={control} required name="template" value={config.templateId ?? ""}
          onChange={e => reset({ templateId: e.target.value })}>
          <option value="">Select a template</option>
          {type?.inspectionTemplates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>}
    </div>
    <p className="rounded-lg bg-muted p-3">{hints[config.category]}</p>
    <label className="block">{gis ? "GeoJSON" : "UTF-8 CSV · use YYYY-MM-DD dates"} · up to 100 records, 512 KB
      <Input type="file" name="file" key={[selected, config.category, config.typeId, config.templateId].join("-")}
        required accept={gis ? ".geojson,.json" : ".csv"} onChange={async e => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          setHeaders([]); setMessage("");
          if (!file) return;
          try {
            if (file.size > csvLimit) throw new Error("File exceeds 512 KB.");
            const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
            if (!input.isConnected || input.files?.[0] !== file) return;
            const data = readBatch(config.category, text);
            const mapped: Record<string, string> = {};
            for (const f of fields) {
              const keys = [f.key, f.label, f.key.replace(/^answer\./, "")];
              if (gis && f.key === "externalId") keys.push("GlobalID", "$feature.id");
              const saved = config.columns[f.key];
              const key = saved ? data.headers.find(h => h === saved)
                : data.headers.find(h => keys.some(k => k.toLowerCase() === h.toLowerCase()));
              if (key) mapped[f.key] = key;
            }
            set({ ...config, columns: mapped });
            setHeaders(data.headers); setMessage(data.rows.length + " records · * Required");
          } catch (err) { setMessage(err instanceof Error ? err.message : "Invalid file."); }
        }} />
    </label>
    <p role="status">{message}</p>
    {headers.length > 0 && <div className="divide-y">
      {fields.map(f => <label className="grid items-center gap-2 py-1 sm:grid-cols-2" key={f.key}>
        {f.label}{f.required && " *"}
        <select className={control} required={f.required} value={config.columns[f.key] ?? ""} onChange={e => {
          const next = { ...config.columns };
          if (e.target.value) next[f.key] = e.target.value;
          else delete next[f.key];
          set({ ...config, columns: next });
        }}>
          <option value="">Skip</option>
          {headers.map(h => <option key={h}>{h}</option>)}
        </select>
      </label>)}
    </div>}
    <Button type="submit" disabled={pending || !type || !headers.length || (config.category === "INSPECTION" && !template)}>
      {pending ? "Checking…" : "Save mapping and preview"}
    </Button>
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </form>;
}

export function Decision({ id, links, canApply }: { id: string; links: number[]; canApply: boolean }) {
  const [error, submit, pending] = useActionState(historyAction, "");
  return <form action={submit} className="space-y-3 text-sm">
    <input type="hidden" name="runId" value={id} />
    {canApply && <>
      {links.map(n => <label key={n} className="block"><input required type="checkbox" name="link" value={n} /> Confirm existing location for feature {n}</label>)}
      <label className="block"><input required type="checkbox" name="approval" value="yes" /> I approve these changes.</label>
      <Button type="submit" name="action" value="apply" disabled={pending}>Apply changes</Button>
    </>}
    <Button formNoValidate type="submit" name="action" value="cancel" disabled={pending} variant="outline" className="ml-2">Cancel batch</Button>
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </form>;
}
