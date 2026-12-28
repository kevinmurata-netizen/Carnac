"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireCardWrite } from "@/server/guard";
import { saveProfile, stageRun, reviewRun } from "@/server/integrations/runs";
import { ReviewError } from "@/domain/integrations/workflow";

export async function submitReview(_previous: string, form: FormData) {
  const { user } = await requireCardWrite("/settings/integrations", "Administrator access required.");
  if (!user.id) return "Sign in again.";
  const actor = { organizationId: user.organizationId, userId: user.id };
  const read = (key: string) => String(form.get(key) ?? "");
  const action = read("action");
  const path = "/settings/integrations/review";
  let query: string;
  try {
    if (action === "profile") {
      const profile = await saveProfile(actor, read("sourceId"), read("name"), read("mapping"));
      query = "profile=" + encodeURIComponent(profile.id);
    } else if (action === "stage") {
      query = "run=" + encodeURIComponent(await stageRun(actor, read("profileId"), read("rows")));
    } else if (action === "approve" || action === "verify" || action === "cancel") {
      query = "run=" + encodeURIComponent(await reviewRun(actor, read("runId"), action));
    } else return "Unknown action.";
  } catch (error) {
    if (error instanceof ReviewError) return error.message;
    return "Unable to save. Check that the source is enabled and refresh before retrying.";
  }
  revalidatePath(path);
  redirect(path + "?" + query);
}
