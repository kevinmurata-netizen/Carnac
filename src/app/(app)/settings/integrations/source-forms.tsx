"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { systems } from "@/domain/integrations/sources";
import type { listSources } from "@/server/integrations/sources";
import { saveSource } from "./actions";

export function AddSource() {
  const [name, setName] = useState("");
  const [system, setSystem] = useState("");
  const [message, submit, pending] = useActionState(async (_: string, form: FormData) => {
    const error = await saveSource("", form);
    if (error) return error;
    setName("");
    setSystem("");
    return "Source added. It starts disabled.";
  }, "");

  return (
    <form action={submit} className="space-y-4 text-sm">
      <label className="block font-medium">
        System
        <select name="systemType" required value={system} onChange={e => setSystem(e.target.value)}
          className="mt-1 block h-9 w-full rounded-lg border bg-background px-2 font-normal">
          <option value="">Select a system</option>
          {Object.entries(systems).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label className="block font-medium">
        Source name
        <Input name="name" required maxLength={160} placeholder="e.g. Central district GIS" className="mt-1 font-normal"
          value={name} onChange={e => setName(e.target.value)} />
      </label>
      <p className="text-muted-foreground">Use a unique label. Leave out URLs, passwords and API keys. The system type is permanent.</p>
      <Button type="submit" name="action" value="create" disabled={pending}>Add source</Button>
      <p role="status">{message}</p>
    </form>
  );
}

type Source = Awaited<ReturnType<typeof listSources>>[number];

export function SourceRow({ source }: { source: Source }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(source.name);
  const [error, submit, pending] = useActionState(saveSource, "");
  return (
    <li className="py-4">
      <form action={submit} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={source.id} />
        <input type="hidden" name="version" value={source.updatedAt.toISOString()} />
        <div className="min-w-0 flex-[1_1_12rem]">
          {editing ? (
            <Input aria-label="New source name" name="name" required maxLength={160}
              value={name} onChange={e => setName(e.target.value)} />
          ) : <p className="break-all font-medium">{source.name}</p>}
          <p className="text-sm text-muted-foreground">{systems[source.systemType as keyof typeof systems] ?? source.systemType}</p>
        </div>
        {editing ? (
          <>
            <Button type="submit" name="action" value="rename" disabled={pending}>Save</Button>
            <Button type="button" variant="ghost" disabled={pending}
              onClick={() => { setName(source.name); setEditing(false); }}>Cancel</Button>
          </>
        ) : (
          <>
            <Badge variant={source.enabled ? "default" : "secondary"}>{source.enabled ? "Enabled" : "Disabled"}</Badge>
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setEditing(true)}>Rename</Button>
            <Button type="submit" variant="outline" name="action" value={source.enabled ? "disable" : "enable"} disabled={pending}>
              {source.enabled ? "Disable" : "Enable"}
            </Button>
          </>
        )}
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </li>
  );
}
