// Server action for the "Practice interview" panel on the job details page (issue #94).
// Runs only when the candidate clicks a button, never on page load.
// Used with .bind(null, jobId), so the job id comes from the server-rendered page.
// The candidate is always the signed-in user, never a value from the form.
"use server";

import { redirect } from "next/navigation";
import { AiUnavailableError } from "@/lib/ai/gemini";
import { InterviewError, generateQuestions, type MockInterview } from "@/lib/interview/mock-interview";
import { createClient } from "@/lib/supabase/server";

export type QuestionsState = {
  status: "idle" | "success" | "error";
  interview?: MockInterview;
  message?: string;
};

export async function generateMyQuestions(jobId: string): Promise<QuestionsState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  try {
    const interview = await generateQuestions(jobId, user.id);
    return { status: "success", interview };
  } catch (error) {
    // These errors carry messages written for users; anything else is logged.
    if (error instanceof InterviewError || error instanceof AiUnavailableError) {
      return { status: "error", message: error.message };
    }
    console.error("Mock interview action failed:", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
