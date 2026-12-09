import { safeNextPath } from "./safe-next";

describe("safeNextPath", () => {
  it("keeps paths on our own site, with their query", () => {
    expect(safeNextPath("/jobs/3f1c2a9e")).toBe("/jobs/3f1c2a9e");
    expect(safeNextPath("/jobs?q=react&remote=true")).toBe("/jobs?q=react&remote=true");
  });

  it("refuses other websites", () => {
    for (const next of ["https://evil.com", "//evil.com", "/\\evil.com", "evil.com", "/jobs\t//evil.com"]) {
      expect(safeNextPath(next)).toBeNull();
    }
  });

  it("refuses pages that make no sense to return to", () => {
    for (const next of ["/", "/sign-in", "/sign-in?next=/jobs", "/onboarding", "/auth/callback", "/api/github-preview"]) {
      expect(safeNextPath(next)).toBeNull();
    }
  });

  it("refuses missing or odd values", () => {
    for (const next of [undefined, null, "", 42, `/${"a".repeat(600)}`]) {
      expect(safeNextPath(next)).toBeNull();
    }
  });
});
