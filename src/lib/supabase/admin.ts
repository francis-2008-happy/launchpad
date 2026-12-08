// Supabase ADMIN client: SERVER ONLY.
// It uses the secret key, which skips Row Level Security, so it can do anything.
//
// We use it in two kinds of places:
//   1. Saving AI results: match analyses (src/lib/matching/analyze.ts) and mock
//      interview questions and feedback (src/lib/interview/mock-interview.ts).
//      Those tables have no insert or update policies on purpose, so the browser can
//      never write a score or fake feedback; only our server code, after checking it, can.
//   2. Looking up a candidate's email address to send a stage update email
//      (src/app/employer/jobs/[id]/applicants/actions.ts, #90). Email addresses live
//      in Supabase Auth, which only the secret key can read, and only after RLS has
//      confirmed the employer owns that application.
//   3. Saving imported repositories and skill evidence (src/app/candidate/actions.ts,
//      #99). Candidates cannot write those rows themselves, so a "verified" skill
//      always comes from the server's scan of their real GitHub code.
// Do not use this client for anything RLS can express.
//
// Never import this file from a Client Component ("use client").
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) throw new Error("SUPABASE_SECRET_KEY is not set. Add it to .env.local (see .env.example).");

  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, secretKey, {
    // No user session: this client acts as the server itself.
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
