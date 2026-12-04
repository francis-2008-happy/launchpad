// Mock interview answer feedback (issue #95): checking the answer and the AI's reply.
// Pure functions, so they are easy to unit test (see feedback.test.ts).
//
// We ask the AI for JSON like:
//   {"strengths": ["You gave a real example."], "improvements": ["Explain why you chose it."]}
// but we never trust it blindly. This file keeps only short, plain sentences.

export type AnswerFeedback = {
  answer: string;
  strengths: string[];
  improvements: string[];
};

// The same limits as the check in the database migration.
export const MIN_ANSWER_CHARS = 20;
export const MAX_ANSWER_CHARS = 2000;
// At most this many points in each list.
export const MAX_POINTS = 3;
const MIN_POINT_CHARS = 5;
const MAX_POINT_CHARS = 300;

// Checks the candidate's answer. Returns the tidied answer, or an error to show them.
export function checkAnswer(value: unknown): { answer: string } | { error: string } {
  if (typeof value !== "string") return { error: "Please type an answer first." };
  const answer = value.trim();
  if (answer.length < MIN_ANSWER_CHARS) {
    return { error: `Please write at least ${MIN_ANSWER_CHARS} characters so the feedback is useful.` };
  }
  if (answer.length > MAX_ANSWER_CHARS) {
    return { error: `Please keep your answer under ${MAX_ANSWER_CHARS} characters.` };
  }
  return { answer };
}

// Returns the checked strengths and improvements, or null when the reply can't be used.
export function parseFeedback(aiText: string): Pick<AnswerFeedback, "strengths" | "improvements"> | null {
  let data: unknown;
  try {
    data = JSON.parse(stripCodeFence(aiText));
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  const strengths = cleanPoints(data.strengths);
  const improvements = cleanPoints(data.improvements);
  // An empty reply is no help. (Strengths alone can be empty for a weak answer.)
  if (strengths.length + improvements.length === 0) return null;
  return { strengths, improvements };
}

// Keeps up to MAX_POINTS short sentences from a list, skipping anything else.
function cleanPoints(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const points: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const point = item.replace(/\s+/g, " ").trim();
    if (point.length < MIN_POINT_CHARS || point.length > MAX_POINT_CHARS) continue;
    if (points.some((p) => p.toLowerCase() === point.toLowerCase())) continue; // skip repeats
    points.push(point);
    if (points.length === MAX_POINTS) break;
  }
  return points;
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
