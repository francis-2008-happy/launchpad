// Server actions for the "Practice interview" panel on the job details page (issues #94 and #95).
// Runs only when the candidate clicks a button, never on page load.
// Used with .bind(null, jobId), so the job id comes from the server-rendered page.
// The candidate is always the signed-in user, never a value from the form.
"use server";

import { redirect } from "next/navigation";
import { AiUnavailableError } from "@/lib/ai/gemini";
import type { AnswerFeedback } from "@/lib/interview/feedback";
import { InterviewError, generateQuestions, giveFeedback, type MockInterview } from "@/lib/interview/mock-interview";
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

export type FeedbackState = {
  status: "idle" | "success" | "error";
  feedback?: AnswerFeedback;
  message?: string;
};

// Feedback on one typed answer (#95). Used with .bind(null, jobId, questionIndex).
// The answer comes from the form, so giveFeedback checks its length on the server.
export async function getMyFeedback(
  jobId: string,
  questionIndex: number,
  _previous: FeedbackState,
  formData: FormData,
): Promise<FeedbackState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  try {
    const feedback = await giveFeedback(jobId, user.id, questionIndex, formData.get("answer"));
    return { status: "success", feedback };
  } catch (error) {
    if (error instanceof InterviewError || error instanceof AiUnavailableError) {
      return { status: "error", message: error.message };
    }
    console.error("Interview feedback action failed:", error);
    return { status: "error", message: "Something went wrong. Please try again." };
  }
}
