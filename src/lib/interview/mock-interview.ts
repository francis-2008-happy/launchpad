// Mock interview service (issues #94 and #95). SERVER ONLY.
//
// Questions (#94):
//   1. Load the job's title, description, and required skills.
//   2. Ask the AI for practice questions (prompts.ts + gemini.ts).
//   3. Check the reply (questions.ts) and save it in mock_interviews.
//
// Answer feedback (#95):
//   1. Check the candidate's answer length (feedback.ts).
//   2. Ask the AI for strengths and improvements.
//   3. Check the reply (feedback.ts) and save it in mock_interview_answers.
//
// Reads use the signed-in user's client, so Row Level Security decides what they
// can see. Only the saves use the admin client (see src/lib/supabase/admin.ts).
import { generateText } from "@/lib/ai/gemini";
import {
  INTERVIEW_FEEDBACK_SYSTEM,
  INTERVIEW_QUESTIONS_SYSTEM,
  interviewFeedbackPrompt,
  interviewQuestionsPrompt,
} from "@/lib/ai/prompts";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkAnswer, parseFeedback, type AnswerFeedback } from "./feedback";
import { parseQuestions, type InterviewQuestion } from "./questions";

// An error with a message that is safe to show to the user.
export class InterviewError extends Error {}

export type MockInterview = {
  questions: InterviewQuestion[];
  // Saved feedback, by question number (0 is the first question).
  feedback: Record<number, AnswerFeedback>;
  updatedAt: string;
};

// Asking for new questions again within this time returns the saved ones,
// so repeated clicks don't use up the free AI quota.
const REFRESH_COOLDOWN_MS = 60_000;
// The same idea for feedback on one question.
const FEEDBACK_COOLDOWN_MS = 10_000;

type AnswerRow = { question_index: number; answer: string; strengths: unknown; improvements: unknown };

function toFeedback(row: AnswerRow): AnswerFeedback {
  return { answer: row.answer, strengths: row.strengths as string[], improvements: row.improvements as string[] };
}

// The saved questions and feedback, if any, without calling the AI.
export async function getMockInterview(jobId: string, candidateId: string): Promise<MockInterview | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("mock_interviews")
    .select("questions, updated_at, mock_interview_answers(question_index, answer, strengths, improvements)")
    .eq("job_id", jobId)
    .eq("candidate_id", candidateId)
    .maybeSingle();
  if (!data) return null;

  const feedback: Record<number, AnswerFeedback> = {};
  for (const row of data.mock_interview_answers) feedback[row.question_index] = toFeedback(row);
  return { questions: data.questions as InterviewQuestion[], feedback, updatedAt: data.updated_at };
}

// Checks that the signed-in user is this candidate. Returns their Supabase client.
async function requireCandidate(candidateId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== candidateId) throw new InterviewError("Please sign in first.");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "candidate") throw new InterviewError("Only candidates can practice interviews.");
  return supabase;
}

// Generates (or regenerates) practice questions. Only called when the candidate clicks.
export async function generateQuestions(jobId: string, candidateId: string): Promise<MockInterview> {
  const supabase = await requireCandidate(candidateId);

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

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("mock_interviews")
    .upsert({ job_id: jobId, candidate_id: candidateId, questions }, { onConflict: "job_id,candidate_id" })
    .select("id, questions, updated_at")
    .single();
  if (error || !data) {
    console.error("Failed to save mock interview:", error);
    throw new InterviewError("We couldn't save your questions. Please try again.");
  }

  // Old answers were for the old questions, so remove them.
  const { error: clearError } = await admin.from("mock_interview_answers").delete().eq("interview_id", data.id);
  if (clearError) console.error("Failed to clear old interview answers:", clearError);

  return { questions: data.questions as InterviewQuestion[], feedback: {}, updatedAt: data.updated_at };
}

// Gives AI feedback on the candidate's answer to one question. Only called when they click.
export async function giveFeedback(
  jobId: string,
  candidateId: string,
  questionIndex: number,
  rawAnswer: unknown,
): Promise<AnswerFeedback> {
  const supabase = await requireCandidate(candidateId);

  // Validate the answer on the server, whatever the browser allowed.
  const checked = checkAnswer(rawAnswer);
  if ("error" in checked) throw new InterviewError(checked.error);
  const { answer } = checked;

  // The candidate's own interview for this job (RLS hides everyone else's).
  const { data: interview } = await supabase
    .from("mock_interviews")
    .select("id, questions, jobs(title), mock_interview_answers(question_index, answer, strengths, improvements, updated_at)")
    .eq("job_id", jobId)
    .eq("candidate_id", candidateId)
    .maybeSingle();
  const questions = (interview?.questions ?? []) as InterviewQuestion[];
  const question = Number.isInteger(questionIndex) ? questions[questionIndex] : undefined;
  if (!interview || !interview.jobs || !question) {
    throw new InterviewError("This question isn't available any more. Please reload the page.");
  }

  // The same answer again: return the saved feedback instead of calling the AI.
  const saved = interview.mock_interview_answers.find((row) => row.question_index === questionIndex);
  if (saved?.answer === answer) return toFeedback(saved);
  if (saved && Date.now() - Date.parse(saved.updated_at) < FEEDBACK_COOLDOWN_MS) {
    throw new InterviewError("Please wait a few seconds before asking for feedback again.");
  }

  const reply = await generateText({
    system: INTERVIEW_FEEDBACK_SYSTEM,
    prompt: interviewFeedbackPrompt({ jobTitle: interview.jobs.title, question: question.question, skill: question.skill, answer }),
    json: true,
  });
  const feedback = parseFeedback(reply);
  if (!feedback) {
    console.error("Unusable answer feedback from the AI:", reply.slice(0, 500));
    throw new InterviewError("The AI wrote feedback we couldn't use. Please try again.");
  }

  const { error } = await createAdminClient()
    .from("mock_interview_answers")
    .upsert(
      { interview_id: interview.id, question_index: questionIndex, answer, ...feedback },
      { onConflict: "interview_id,question_index" },
    );
  if (error) {
    console.error("Failed to save interview feedback:", error);
    throw new InterviewError("We couldn't save your feedback. Please try again.");
  }
  return { answer, ...feedback };
}
