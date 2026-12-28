"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCardWrite } from "@/server/guard";
import { csvLimit } from "@/domain/integrations/csv";
import { finishCsv, stageCsv } from "@/server/integrations/csv";
import { ReviewError } from "@/domain/integrations/workflow";

export async function csvAction(_previous: string, form: FormData) {
  const { user } = await requireCardWrite("/settings/integrations", "Only administrators can synchronize assets.");
  if (!user.id) return "Please sign in again.";
  const actor = { organizationId: user.organizationId, userId: user.id };
  const read = (key: string) => String(form.get(key) ?? "");
  const action = read("action");
  let id = read("runId");
  try {
    if (action === "preview") {
      const file = form.get("file");
      if (!(file instanceof File) || file.size > csvLimit) return "Select a CSV up to 512 KB.";
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      id = await stageCsv(actor, read("source"), read("name"), JSON.parse(read("mapping")), text);
    } else if (action === "apply" || action === "cancel") {
      if (action === "apply" && read("approval") !== "yes") return "Confirm the inventory changes first.";
      await finishCsv(actor, id, action, form.getAll("link").map(Number));
    } else return "Unknown request.";
  } catch (error) {
    if (error instanceof ReviewError) return error.message;
    return "Could not process this request. Refresh to check the run status, source and mapping before retrying.";
  }
  const path = "/settings/integrations/csv";
  revalidatePath(path);
  if (action === "apply") revalidatePath("/", "layout");
  redirect(path + "?run=" + encodeURIComponent(id));
}
