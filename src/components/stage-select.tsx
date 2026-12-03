
"use client";

import { useActionState, useState } from "react";
import {
  updateApplicantStage,
  type StageState,
} from "@/app/employer/jobs/[id]/applicants/actions";
import {
  STAGES,
  STAGE_LABELS,
  type Stage,
} from "@/lib/applications/stages";

const initialState: StageState = { status: "idle" };

export function StageSelect({
  applicationId,
  stage,
}: {
  applicationId: string;
  stage: Stage;
}) {
  const [selectedStage, setSelectedStage] = useState(stage);

  const [state, formAction, isPending] = useActionState(
    async (_previous: StageState, formData: FormData) => {
      const result = await updateApplicantStage(
        applicationId,
        formData.get("stage"),
      );

      // Restore the original stage if the server rejects the update.
      if (result.status === "error") {
        setSelectedStage(stage);
      }

      return result;
    },
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <label htmlFor={`stage-${applicationId}`} className="sr-only">
        Application stage
      </label>

      <select
        id={`stage-${applicationId}`}
        name="stage"
        value={selectedStage}
        disabled={isPending}
        onChange={(event) => {
          setSelectedStage(event.target.value as Stage);
          event.currentTarget.form?.requestSubmit();
        }}
        className="min-h-11 rounded-xl border border-border bg-card px-3 text-sm font-semibold"
        data-testid="stage-select"
      >
        {STAGES.map((value) => (
          <option key={value} value={value}>
            {STAGE_LABELS[value]}
          </option>
        ))}
      </select>

      {state.status === "success" && (
        <p role="status" className="text-xs font-medium text-green-700">
          {state.message}
        </p>
      )}

      {state.status === "error" && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {state.message}
        </p>
      )}
    </form>
  );
}
