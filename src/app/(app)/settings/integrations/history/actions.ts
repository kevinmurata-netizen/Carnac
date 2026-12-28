"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCardWrite } from "@/server/guard";
import { csvLimit } from "@/domain/integrations/csv";
import { finishHistory, previewHistory } from "@/server/integrations/history";
import { ReviewError } from "@/domain/integrations/workflow";

export async function historyAction(_previous: string, form: FormData) {
  const { user } = await requireCardWrite("/settings/integrations", "Administrator access required.");
  if (!user.id) return "Sign in again.";
  const actor = { organizationId: user.organizationId, userId: user.id };
  const read = (key: string) => String(form.get(key) ?? "");
  const action = read("action");
  let id = read("runId");
  try {
    if (action === "preview") {
      const file = form.get("file");
      if (!(file instanceof File) || file.size > csvLimit) return "Select a file up to 512 KB.";
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      id = await previewHistory(actor, read("source"), read("name"), JSON.parse(read("mapping")), text);
    } else if (action === "cancel" || action === "apply") {
      if (action === "apply" && read("approval") !== "yes") return "Confirm the proposed changes first.";
      await finishHistory(actor, id, action, form.getAll("link").map(Number));
    } else return "Unknown action.";
  } catch (error) {
    if (error instanceof ReviewError) return error.message;
    return "Check the enabled source, selected fields and run status. Refresh before retrying.";
  }
  const path = "/settings/integrations/history";
  revalidatePath(path);
  if (action === "apply") revalidatePath("/", "layout");
  redirect(path + "?run=" + encodeURIComponent(id));
}
