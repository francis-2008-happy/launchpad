// "Practice interview" panel on the job details page (issue #94).
// A Client Component so it can show "Writing questions..." while the server
// action runs, and the new questions afterwards without reloading the page.
//
// It starts with the saved questions from the database (if any), so returning
// candidates see them straight away, without calling the AI.
"use client";

import { useActionState } from "react";
import { generateMyQuestions, type QuestionsState } from "@/app/jobs/[id]/interview-actions";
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
            </li>
          ))}
        </ol>
      )}

      <p className="mt-6 border-t border-border pt-4 text-xs text-muted">
        Questions are written by AI for practice. A real interview may ask different questions.
      </p>
    </section>
  );
}
