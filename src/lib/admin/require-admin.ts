// Used by the /admin page and its server action (issue #96).
// Sends anyone who is not a signed-in admin away, and returns the Supabase
// client and user for admins. The database checks the admin role again (RLS
// and the moderate_* functions), so this is the first of two checks.
// Server code only: it uses the server Supabase client.
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/admin");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/");

  return { supabase, user };
}
