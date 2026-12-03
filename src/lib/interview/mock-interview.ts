// Mock interview service (issue #94). SERVER ONLY.
//   1. Load the job's title, description, and required skills.
//   2. Ask the AI for practice questions (prompts.ts + gemini.ts).
//   3. Check the reply (questions.ts) and save it in mock_interviews.
//
// Reads use the signed-in user's client, so Row Level Security decides what they
// can see. Only the save uses the admin client (see src/lib/supabase/admin.ts).
import { generateText } from "@/lib/ai/gemini";
import { INTERVIEW_QUESTIONS_SYSTEM, interviewQuestionsPrompt } from "@/lib/ai/prompts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseQuestions, type InterviewQuestion } from "./questions";

// An error with a message that is safe to show to the user.
export class InterviewError extends Error {}

export type MockInterview = {
  questions: InterviewQuestion[];
  updatedAt: string;
};

// Asking for new questions again within this time returns the saved ones,
// so repeated clicks don't use up the free AI quota.
const REFRESH_COOLDOWN_MS = 60_000;

// The saved questions, if any, without calling the AI.
export async function getMockInterview(jobId: string, candidateId: string): Promise<MockInterview | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("mock_interviews")
    .select("questions, updated_at")
    .eq("job_id", jobId)
    .eq("candidate_id", candidateId)
    .maybeSingle();
  return data ? { questions: data.questions as InterviewQuestion[], updatedAt: data.updated_at } : null;
}

// Generates (or regenerates) practice questions. Only called when the candidate clicks.
export async function generateQuestions(jobId: string, candidateId: string): Promise<MockInterview> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== candidateId) throw new InterviewError("Please sign in first.");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "candidate") throw new InterviewError("Only candidates can practice interviews.");

  const saved = await getMockInterview(jobId, candidateId);
  if (saved && Date.now() - Date.parse(saved.updatedAt) < REFRESH_COOLDOWN_MS) return saved;

  // RLS only shows open jobs to candidates, so a closed or missing job returns null.
  const { data: job } = await supabase
    .from("jobs")
    .select("title, description, job_skills(skill:skills(name))")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) throw new InterviewError("This job isn't available.");
  const requiredSkills = job.job_skills.flatMap((row) => (row.skill ? [row.skill.name] : []));

  const reply = await generateText({
    system: INTERVIEW_QUESTIONS_SYSTEM,
    prompt: interviewQuestionsPrompt({ jobTitle: job.title, jobDescription: job.description, requiredSkills }),
    json: true,
  });
  const questions = parseQuestions(reply, requiredSkills);
  if (!questions) {
    console.error("Unusable interview questions from the AI:", reply.slice(0, 500));
    throw new InterviewError("The AI wrote questions we couldn't use. Please try again.");
  }

  const { data, error } = await createAdminClient()
    .from("mock_interviews")
    .upsert({ job_id: jobId, candidate_id: candidateId, questions }, { onConflict: "job_id,candidate_id" })
    .select("questions, updated_at")
    .single();
  if (error || !data) {
    console.error("Failed to save mock interview:", error);
    throw new InterviewError("We couldn't save your questions. Please try again.");
  }
  return { questions: data.questions as InterviewQuestion[], updatedAt: data.updated_at };
}
