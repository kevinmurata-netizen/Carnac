"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { requireCardWrite } from "@/server/guard";
import { changeSource } from "@/server/integrations/sources";
import { sourceChange } from "@/domain/integrations/sources";

const path = "/settings/integrations";

export async function saveSource(_previous: string, form: FormData) {
  const { user } = await requireCardWrite(path, "Only administrators can manage integrations.");
  if (!user.id) return "Sign in again.";
  const input = sourceChange.safeParse(Object.fromEntries(form));
  if (!input.success) return "Check the system and enter a source name of up to 160 characters without a URL.";
  try {
    if (!await changeSource(user.organizationId, user.id, input.data)) {
      return "This source has changed or is unavailable. Refresh the page and try again.";
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return "That source name is already in use.";
    }
    return "Unable to save this source. Please try again.";
  }
  revalidatePath(path);
  return "";
}
