// Hide / Unhide and Remove buttons for one company or job on the /admin page (issue #96).
// A client component because it shows the result message and asks
// "Are you sure?" before removing, which cannot be undone.
"use client";

import { useActionState } from "react";
import { moderate, type ModerationState } from "@/app/admin/actions";

const initialState: ModerationState = { status: "idle" };

export function ModerationButtons({
  target,
  id,
  name,
  isHidden,
}: {
  target: "company" | "job";
  id: string;
  name: string;
  isHidden: boolean;
}) {
  const [state, action, pending] = useActionState(moderate, initialState);

  const removeWarning =
    target === "company"
      ? `Remove the company "${name}"? This also removes all of its jobs and their applications. This cannot be undone.`
      : `Remove the job "${name}"? This also removes its applications. This cannot be undone.`;

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <form action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="target" value={target} />
        <input type="hidden" name="id" value={id} />
        {/* The clicked button's name and value are sent with the form, so the action knows which one. */}
        <button
          type="submit"
          name="action"
          value={isHidden ? "unhide" : "hide"}
          disabled={pending}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold transition hover:border-primary hover:text-primary-text disabled:opacity-60 sm:flex-none"
        >
          {isHidden ? "Unhide" : "Hide"}
        </button>
        <button
          type="submit"
          name="action"
          value="remove"
          disabled={pending}
          onClick={(event) => {
            if (!window.confirm(removeWarning)) event.preventDefault();
          }}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-red-600 transition hover:border-red-500 disabled:opacity-60 sm:flex-none"
        >
          Remove
        </button>
      </form>
      {pending && <p className="text-sm text-muted">Saving...</p>}
      {!pending && state.status !== "idle" && (
        <p role="status" className={`text-sm ${state.status === "error" ? "text-red-600" : "text-primary-text"}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}
