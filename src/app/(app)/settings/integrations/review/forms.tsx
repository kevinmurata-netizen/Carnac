"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { submitReview } from "./actions";

const control = "mt-1 block w-full rounded-lg border bg-background p-2 text-sm font-normal";

export function ReviewForm({ children }: { children: ReactNode }) {
  const [error, action, pending] = useActionState(submitReview, "");
  return (
    <form action={action}>
      <fieldset className="flex min-w-0 flex-wrap items-center gap-3 text-sm disabled:opacity-60" disabled={pending}>
        {children}
      </fieldset>
      {pending && <p role="status" className="text-sm">Checking…</p>}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  );
}

type Choice = { id: string; name: string };
type Profile = Choice & { label: string; sourceId: string; mapping: string };

export function Setup({ sources, profiles, initial, typeCode }: {
  sources: Choice[]; profiles: Profile[]; initial?: string; typeCode: string;
}) {
  const [selected, select] = useState(initial ?? profiles[0]?.id ?? "");
  const profile = profiles.find(p => p.id === selected);
  const example = JSON.stringify({
    kind: "ASSET", namespace: "inventory", mode: "both",
    rules: [
      { input: "ID", target: "externalId" },
      { constant: typeCode, target: "assetTypeCode" },
      { input: "Code", target: "assetCode", ownership: "external" },
    ],
  }, null, 2);
  const [mapping, setMapping] = useState(profile?.mapping ?? example);
  const [name, setName] = useState(profile?.name ?? "");
  const [source, setSource] = useState(profile?.sourceId ?? sources[0].id);
  const [rows, setRows] = useState("");
  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium">Mapping profile
        <select className={control} value={selected} onChange={e => {
          const next = profiles.find(p => p.id === e.target.value);
          select(e.target.value);
          setMapping(next?.mapping ?? example);
          setSource(next?.sourceId ?? sources[0].id);
          setName(next?.name ?? "");
          setRows("");
        }}>
          <option value="">New profile</option>
          {profiles.map(p => <option value={p.id} key={p.id}>{p.label}</option>)}
        </select>
      </label>
      <details key={selected} open={!profile}>
        <summary className="mb-3 cursor-pointer text-sm font-medium">{profile ? "View mapping or save a revision" : "Create mapping"}</summary>
        <ReviewForm>
          <input type="hidden" name="action" value="profile" />
          <label className="min-w-0 flex-1">Source
            <select className={control} name="sourceId" value={source} onChange={e => setSource(e.target.value)}>
              {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="min-w-0 flex-1">Profile name
            <Input required maxLength={160} name="name" value={name} onChange={e => setName(e.target.value)} />
          </label>
          <label className="w-full">Mapping rules (JSON)
            <textarea name="mapping" required className={control + " font-mono"} rows={12}
              value={mapping} onChange={e => setMapping(e.target.value)} />
          </label>
          <p className="text-muted-foreground">Saving the same source and name creates a new version. Previous runs keep their original mapping.</p>
          <Button type="submit">Save profile</Button>
        </ReviewForm>
      </details>
      {profile && <ReviewForm>
        <input type="hidden" name="action" value="stage" />
        <input type="hidden" name="profileId" value={profile.id} />
        <label className="w-full">Sample rows (JSON array)
          <textarea className={control + " font-mono"} required name="rows" rows={6} value={rows}
            onChange={e => setRows(e.target.value)} placeholder='[{"ID":"001","Code":"A-1"}]' />
        </label>
        <p className="text-muted-foreground">Use the saved mapping. Limit 100 rows and 128 KB. Leave out credentials and personal information.</p>
        <Button type="submit" disabled={mapping !== profile.mapping || name !== profile.name || source !== profile.sourceId}>Create preview</Button>
        {(mapping !== profile.mapping || name !== profile.name || source !== profile.sourceId) && <p>Save your changes first.</p>}
      </ReviewForm>}
    </div>
  );
}
