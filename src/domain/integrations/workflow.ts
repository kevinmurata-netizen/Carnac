import { z } from "zod";
import { mappingProfile } from "./mapping";

export const previewInput = z.array(z.record(z.string(), z.json())).min(1).max(100);
export const profileConfig = mappingProfile.refine(p => p.rules.some(r =>
  r.target === "externalId" && r.ownership !== "ignore" && r.constant === undefined), "Map an external identifier column");

export class ReviewError extends Error {}

export function readJson(text: string, limit: number) {
  if (Buffer.byteLength(text) > limit) throw new ReviewError("Input exceeds the preview size limit.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ReviewError("Check the JSON for missing quotes, brackets or commas.");
  }
}

export type ReviewAction = "approve" | "verify" | "cancel";
export function transition(status: string, action: ReviewAction, expired: boolean) {
  if (action === "cancel" && ["BLOCKED", "REVIEW", "APPROVED"].includes(status)) return "CANCELLED";
  if (expired) throw new ReviewError("Preview expired. Create a new preview.");
  if (action === "approve" && status === "REVIEW") return "APPROVED";
  if (action === "verify" && status === "APPROVED") return "COMPLETED";
  throw new ReviewError("This run has changed. Refresh the page.");
}
