
import { describe, it, expect } from "@jest/globals";
import { validateApplication } from "./application";

const validApplication = {
  candidateRole: "candidate",
  jobExists: true,
  jobStatus: "open",
  alreadyApplied: false,
};

describe("validateApplication", () => {
  it("accepts a valid candidate application", () => {
    expect(validateApplication(validApplication)).toEqual({
      ok: true,
    });
  });

  it("rejects employers", () => {
    const result = validateApplication({
      ...validApplication,
      candidateRole: "employer",
    });

    expect(result).toEqual({
      ok: false,
      reason: "candidate-only",
    });
  });

  it("rejects users without a candidate role", () => {
    const result = validateApplication({
      ...validApplication,
      candidateRole: null,
    });

    expect(result).toEqual({
      ok: false,
      reason: "candidate-only",
    });
  });

  it("rejects a job that does not exist", () => {
    const result = validateApplication({
      ...validApplication,
      jobExists: false,
    });

    expect(result).toEqual({
      ok: false,
      reason: "job-unavailable",
    });
  });

  it("rejects closed jobs", () => {
    const result = validateApplication({
      ...validApplication,
      jobStatus: "closed",
    });

    expect(result).toEqual({
      ok: false,
      reason: "job-closed",
    });
  });

  it("rejects candidates who have already applied", () => {
    const result = validateApplication({
      ...validApplication,
      alreadyApplied: true,
    });

    expect(result).toEqual({
      ok: false,
      reason: "already-applied",
    });
  });
});
