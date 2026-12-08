// Validation for admin moderation (issue #96). Pure functions, used by the
// server actions in src/app/admin/actions.ts so a request sent straight to the
// server (not through the page) is still checked.

export const MODERATION_TARGETS = ["company", "job"] as const;
export const MODERATION_ACTIONS = ["hide", "unhide", "remove"] as const;

export type ModerationTarget = (typeof MODERATION_TARGETS)[number];
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export type ModerationRequest = {
  target: ModerationTarget;
  id: string;
  action: ModerationAction;
};

export type ModerationResult = { ok: true; value: ModerationRequest } | { ok: false; error: string };

// Database ids are UUIDs, for example 3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Checks that the request names a real kind of post, a well-formed id, and a known action.
export function validateModeration(input: { target: unknown; id: unknown; action: unknown }): ModerationResult {
  const { target, id, action } = input;

  if (!MODERATION_TARGETS.includes(target as ModerationTarget)) {
    return { ok: false, error: "Choose a company or a job." };
  }
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    return { ok: false, error: "That post could not be found." };
  }
  if (!MODERATION_ACTIONS.includes(action as ModerationAction)) {
    return { ok: false, error: "Choose hide, unhide, or remove." };
  }

  return {
    ok: true,
    value: { target: target as ModerationTarget, id, action: action as ModerationAction },
  };
}

// The message shown to the admin after an action succeeds, e.g. 'Job "Designer" is hidden.'
export function moderationMessage(target: ModerationTarget, action: ModerationAction, name: string): string {
  const label = `${target === "company" ? "Company" : "Job"} "${name}"`;
  if (action === "hide") return `${label} is hidden.`;
  if (action === "unhide") return `${label} is visible again.`;
  return `${label} was removed.`;
}
