// "Practice interview" panel on the job details page (issues #94 and #95).
// A Client Component so it can show "Writing questions..." while the server
// action runs, and the new questions afterwards without reloading the page.
//
// It starts with the saved questions from the database (if any), so returning
// candidates see them straight away, without calling the AI. Under each question
// the candidate can type an answer and ask for feedback (#95).
"use client";

import { useActionState, useState } from "react";
import {
  generateMyQuestions,
  getMyFeedback,
  type FeedbackState,
  type QuestionsState,
} from "@/app/jobs/[id]/interview-actions";
import { MAX_ANSWER_CHARS, MIN_ANSWER_CHARS, type AnswerFeedback } from "@/lib/interview/feedback";
import type { MockInterview } from "@/lib/interview/mock-interview";

export function MockInterviewPanel({ jobId, saved }: { jobId: string; saved: MockInterview | null }) {
  const [state, formAction, isPending] = useActionState(
    generateMyQuestions.bind(null, jobId),
    { status: "idle" } satisfies QuestionsState,
  );
  // The newest questions win: freshly generated, else the saved ones.
  const interview = state.interview ?? saved;

  return (
    <section aria-labelledby="interview-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="interview-heading" className="text-xl font-bold">
            Practice interview
          </h2>
          <p className="mt-2 text-sm text-muted">
            Get practice questions based on this job&apos;s description and required skills.
          </p>
        </div>

        <form action={formAction} className="shrink-0">
          <button
            type="submit"
            disabled={isPending}
            className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl px-5 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-70 sm:w-auto ${
              interview
                ? "border border-border bg-card hover:border-primary hover:text-primary-text"
                : "bg-primary text-primary-foreground hover:bg-primary-hover"
            }`}
          >
            {isPending ? "Writing questions..." : interview ? "New questions" : "Generate questions"}
          </button>
        </form>
      </div>

      {isPending && (
        <p role="status" className="mt-4 text-sm text-muted">
          Writing practice questions for this job. This takes a few seconds.
        </p>
      )}
      {!isPending && state.status === "error" && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-600">
          {state.message}
        </p>
      )}

      {interview && (
        <ol className="mt-6 space-y-4">
          {interview.questions.map((item, index) => (
            <li key={item.question} className="rounded-xl bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-muted">Question {index + 1}</span>
                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium">
                  {item.skill ?? "General"}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium leading-7">{item.question}</p>
              <AnswerBox jobId={jobId} questionIndex={index} saved={interview.feedback[index] ?? null} />
            </li>
          ))}
        </ol>
      )}

      <p className="mt-6 border-t border-border pt-4 text-xs text-muted">
        Questions and feedback are written by AI for practice. A real interview may ask different
        questions, and the feedback is a suggestion, not a hiring decision.
      </p>
    </section>
  );
}

// One answer box under a question (#95): type an answer, then "Get feedback".
function AnswerBox({ jobId, questionIndex, saved }: { jobId: string; questionIndex: number; saved: AnswerFeedback | null }) {
  const [state, formAction, isPending] = useActionState(
    getMyFeedback.bind(null, jobId, questionIndex),
    { status: "idle" } satisfies FeedbackState,
  );
  const feedback = state.feedback ?? saved;
  const [answer, setAnswer] = useState(saved?.answer ?? "");
  const length = answer.trim().length;
  const answerId = `answer-${questionIndex}`;

  return (
    <form action={formAction} className="mt-4">
      <label htmlFor={answerId} className="text-xs font-semibold text-muted">
        Your answer
      </label>
      <textarea
        id={answerId}
        name="answer"
        rows={4}
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
        maxLength={MAX_ANSWER_CHARS}
        placeholder="Type your answer as you would say it in the interview."
        className="mt-1 w-full rounded-xl border border-border bg-card p-3 text-sm leading-6 focus:border-primary focus:outline-none"
      />
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          {length < MIN_ANSWER_CHARS
            ? `At least ${MIN_ANSWER_CHARS} characters (${length} so far)`
            : `${length} / ${MAX_ANSWER_CHARS} characters`}
        </p>
        <button
          type="submit"
          disabled={isPending || length < MIN_ANSWER_CHARS}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {isPending ? "Reading your answer..." : feedback ? "Get new feedback" : "Get feedback"}
        </button>
      </div>

      {!isPending && state.status === "error" && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-600">
          {state.message}
        </p>
      )}

      {feedback && !isPending && (
        <div role="status" className="mt-4 grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
          <FeedbackList title="Strengths" points={feedback.strengths} empty="No clear strengths yet. Try the suggestions." />
          <FeedbackList title="To improve" points={feedback.improvements} empty="Nothing major to improve." />
        </div>
      )}
    </form>
  );
}

function FeedbackList({ title, points, empty }: { title: string; points: string[]; empty: string }) {
  return (
    <div>
      <h3 className="text-sm font-bold">{title}</h3>
      {points.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      )}
    </div>
  );
}
