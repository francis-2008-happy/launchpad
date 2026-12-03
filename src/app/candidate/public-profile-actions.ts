"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type PublicProfileState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export async function setPublicProfile(isPublic: boolean): Promise<PublicProfileState> {
  if (typeof isPublic !== "boolean") {
    return { status: "error", message: "Choose public or private." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "candidate") {
    return { status: "error", message: "Only candidates can share a public profile." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ is_public: isPublic })
    .eq("id", user.id);
  if (error) {
    console.error("Failed to update public profile setting:", error);
    return { status: "error", message: "We couldn't save this setting. Please try again." };
  }

  revalidatePath("/candidate", "layout");
  revalidatePath("/u", "layout");
  return {
    status: "success",
    message: isPublic ? "Your public profile is now visible." : "Your public profile is now private.",
  };
}
