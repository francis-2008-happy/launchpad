"use client";

import { useActionState, useState } from "react";
import { setPublicProfile, type PublicProfileState } from "@/app/candidate/public-profile-actions";

const initialState: PublicProfileState = { status: "idle" };

export function PublicProfileControls({
  githubUsername,
  initiallyPublic,
}: {
  githubUsername: string | null;
  initiallyPublic: boolean;
}) {
  // isPublic follows the checkbox; savedPublic is what the database holds.
  const [isPublic, setIsPublic] = useState(initiallyPublic);
  const [savedPublic, setSavedPublic] = useState(initiallyPublic);
  const [copied, setCopied] = useState(false);
  const [state, action, pending] = useActionState(setPublicProfileAction, initialState);

  async function setPublicProfileAction(_previous: PublicProfileState, formData: FormData) {
    const checked = formData.get("is_public") === "on";
    const result = await setPublicProfile(checked);
    if (result.status === "success") {
      setSavedPublic(checked);
    } else {
      setIsPublic(savedPublic); // saving failed, so show the real setting again
    }
    return result;
  }

  async function copyLink() {
    // Only share the link once the profile is actually saved as public.
    if (!githubUsername || !savedPublic) return;
    const url = `${window.location.origin}/u/${encodeURIComponent(githubUsername)}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-bold">Public profile</h2>
          <p className="mt-1 text-sm text-muted">Let signed-out visitors view your verified skills and featured projects.</p>
        </div>
        <form action={action} className="flex items-center gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              name="is_public"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              className="h-4 w-4"
              disabled={pending}
            />
            {isPublic ? "Public" : "Private"}
          </label>
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? "Saving..." : "Save"}
          </button>
          <button
            type="button"
            onClick={copyLink}
            disabled={!githubUsername || !savedPublic}
            className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </form>
      </div>
      {state.status !== "idle" && (
        <p className={`mt-3 text-sm ${state.status === "error" ? "text-red-600" : "text-primary-text"}`} role="status">
          {state.message}
        </p>
      )}
    </section>
  );
}
