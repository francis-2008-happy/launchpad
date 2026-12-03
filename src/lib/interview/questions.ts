// Mock interview questions (issue #94): reading and checking the AI's reply.
// Pure functions, so they are easy to unit test (see questions.test.ts).
//
// We ask the AI for JSON like:
//   {"questions": [{"question": "How would you...?", "skill": "React"}, ...]}
// but we never trust it blindly. This file keeps only well-formed questions, and
// only skill names that the job really requires.

export type InterviewQuestion = {
  question: string;
  // The required skill this question tests, or null for a general question.
  skill: string | null;
};

export const QUESTION_COUNT = 5;
// Fewer good questions than this means the reply was broken, so we don't save it.
export const MIN_QUESTIONS = 3;
const MIN_QUESTION_CHARS = 10;
const MAX_QUESTION_CHARS = 400;

// Returns the checked questions, or null when the reply can't be used.
export function parseQuestions(aiText: string, requiredSkills: string[]): InterviewQuestion[] | null {
  let data: unknown;
  try {
    data = JSON.parse(stripCodeFence(aiText));
  } catch {
    return null;
  }

  // Accept {"questions": [...]} or a bare [...] list.
  const list = Array.isArray(data) ? data : isRecord(data) && Array.isArray(data.questions) ? data.questions : null;
  if (!list) return null;

  // Match skill names without caring about case, and use the job's own spelling.
  const skillByLowerName = new Map(requiredSkills.map((name) => [name.toLowerCase(), name]));

  const questions: InterviewQuestion[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!isRecord(item) || typeof item.question !== "string") continue;
    const question = item.question.replace(/\s+/g, " ").trim();
    if (question.length < MIN_QUESTION_CHARS || question.length > MAX_QUESTION_CHARS) continue;
    if (seen.has(question.toLowerCase())) continue; // skip repeats
    seen.add(question.toLowerCase());

    const skill = typeof item.skill === "string" ? (skillByLowerName.get(item.skill.trim().toLowerCase()) ?? null) : null;
    questions.push({ question, skill });
    if (questions.length === QUESTION_COUNT) break;
  }

  return questions.length >= MIN_QUESTIONS ? questions : null;
}

// Some models wrap JSON in ```json ... ``` even when asked not to.
function stripCodeFence(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
