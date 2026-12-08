import { moderationMessage, validateModeration } from "./moderation";

const ID = "3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c";

describe("validateModeration", () => {
  it("accepts a valid request for each target and action", () => {
    for (const target of ["company", "job"]) {
      for (const action of ["hide", "unhide", "remove"]) {
        expect(validateModeration({ target, id: ID, action })).toEqual({
          ok: true,
          value: { target, id: ID, action },
        });
      }
    }
  });

  it("rejects an unknown target", () => {
    expect(validateModeration({ target: "profile", id: ID, action: "hide" })).toEqual({
      ok: false,
      error: "Choose a company or a job.",
    });
  });

  it("rejects an id that is not a UUID", () => {
    for (const id of ["", "123", "not-a-uuid", null, 42, `${ID}x`]) {
      expect(validateModeration({ target: "job", id, action: "hide" }).ok).toBe(false);
    }
  });

  it("rejects an unknown action", () => {
    expect(validateModeration({ target: "job", id: ID, action: "edit" })).toEqual({
      ok: false,
      error: "Choose hide, unhide, or remove.",
    });
  });

  it("accepts an upper-case UUID", () => {
    expect(validateModeration({ target: "job", id: ID.toUpperCase(), action: "hide" }).ok).toBe(true);
  });
});

describe("moderationMessage", () => {
  it("describes each action", () => {
    expect(moderationMessage("job", "hide", "Designer")).toBe('Job "Designer" is hidden.');
    expect(moderationMessage("company", "unhide", "Acme")).toBe('Company "Acme" is visible again.');
    expect(moderationMessage("company", "remove", "Acme")).toBe('Company "Acme" was removed.');
  });
});
