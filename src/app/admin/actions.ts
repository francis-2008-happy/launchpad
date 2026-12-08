// Server action for admin moderation (issue #96): hide, unhide, or remove a
// company or job post.
//
// Security is checked twice:
//   1. Here, on the server: requireAdmin() needs a signed-in admin.
//   2. In the database: moderate_company() / moderate_job() refuse non-admins,
//      and Row Level Security only lets admins delete other people's posts.
"use server";

import { revalidatePath } from "next/cache";
import { moderationMessage, validateModeration } from "@/lib/admin/moderation";
import { requireAdmin } from "@/lib/admin/require-admin";

export type ModerationState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export async function moderate(_previous: ModerationState, formData: FormData): Promise<ModerationState> {
  const { supabase } = await requireAdmin();

  const result = validateModeration({
    target: formData.get("target"),
    id: formData.get("id"),
    action: formData.get("action"),
  });
  if (!result.ok) return { status: "error", message: result.error };
  const { target, id, action } = result.value;

  // Look up the name first, so the message can say what was changed.
  let name: string | null = null;
  if (target === "company") {
    const { data } = await supabase.from("companies").select("name").eq("id", id).maybeSingle();
    name = data?.name ?? null;
  } else {
    const { data } = await supabase.from("jobs").select("title").eq("id", id).maybeSingle();
    name = data?.title ?? null;
  }
  if (name === null) {
    return { status: "error", message: "That post could not be found. It may already be removed." };
  }

  let error;
  if (action === "remove") {
    // Removing a company also removes its jobs and their applications (on delete cascade).
    ({ error } = await supabase.from(target === "company" ? "companies" : "jobs").delete().eq("id", id));
  } else if (target === "company") {
    ({ error } = await supabase.rpc("moderate_company", { company_id: id, hidden: action === "hide" }));
  } else {
    ({ error } = await supabase.rpc("moderate_job", { job_id: id, hidden: action === "hide" }));
  }

  if (error) {
    console.error(`Failed to ${action} ${target}:`, error);
    return { status: "error", message: "We couldn't save that change. Please try again." };
  }

  // Hidden or removed posts must disappear from job search and job pages right away.
  revalidatePath("/admin");
  revalidatePath("/jobs", "layout");
  return { status: "success", message: moderationMessage(target, action, name) };
}
