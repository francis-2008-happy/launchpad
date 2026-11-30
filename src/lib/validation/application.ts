
export type ApplicationInput = {
  candidateRole: string | null | undefined;
  jobExists: boolean;
  jobStatus: string | null | undefined;
  alreadyApplied: boolean;
};

export type ApplicationValidation =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "candidate-only"
        | "job-unavailable"
        | "job-closed"
        | "already-applied";
    };

export function validateApplication(
  input: ApplicationInput,
): ApplicationValidation {
  // Only candidates can apply.
  if (input.candidateRole !== "candidate") {
    return { ok: false, reason: "candidate-only" };
  }

  // The job must exist.
  if (!input.jobExists) {
    return { ok: false, reason: "job-unavailable" };
  }

  // Applications are only accepted for open jobs.
  if (input.jobStatus !== "open") {
    return { ok: false, reason: "job-closed" };
  }

  // A candidate cannot apply to the same job twice.
  if (input.alreadyApplied) {
    return { ok: false, reason: "already-applied" };
  }

  return { ok: true };
}
