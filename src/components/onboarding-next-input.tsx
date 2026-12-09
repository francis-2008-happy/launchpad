// Passes the page a new user was heading to (?next=) through the onboarding form,
// so after picking a role they land back there, for example on the job they wanted
// to apply to (issue #99). The server action checks the value again before using it.
"use client";

import { useSearchParams } from "next/navigation";

export function OnboardingNextInput() {
  const next = useSearchParams().get("next");
  if (!next) return null;
  return <input type="hidden" name="next" value={next} />;
}
