// Where to send a user after sign in or onboarding (issue #99), taken from a
// "?next=" value. Pure function, used by proxy.ts and the onboarding action.
//
// Only paths on our own site are allowed. "//evil.com" and "/\evil.com" would be
// read by browsers as another website, so they are refused. Pages that make no
// sense to return to (sign in, onboarding, API routes) are refused too.
// Returns null when the value is not safe, so the caller can use a default.
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string" || next.length === 0 || next.length > 500) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  // Control characters (tabs, line breaks) can also trick browsers.
  if (/[\u0000-\u001f\u007f]/.test(next)) return null;

  const path = next.split(/[?#]/)[0];
  if (path === "/" || path.startsWith("/sign-in") || path.startsWith("/onboarding") || path.startsWith("/auth") || path.startsWith("/api")) {
    return null;
  }
  return next;
}
