
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateApplication } from "@/lib/validation/application";

export type ApplyState = {
  status: "idle" | "success" | "error";
  message?: string;
  code?: "already-applied";
};

export async function applyToJob(
  jobId: string,
  _previousState: ApplyState,
  _formData: FormData,
): Promise<ApplyState> {
  const supabase = await createClient();

  // Check authentication.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/sign-in?next=${encodeURIComponent(`/jobs/${jobId}`)}`);
  }

  // Get the user's role.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Failed to check candidate profile:", profileError);
    return {
      status: "error",
      message: "We couldn't verify your account. Please try again.",
    };
  }

  // Check whether the job exists and is open.
  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("id, status")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError) {
    console.error("Failed to check job:", jobError);
    return {
      status: "error",
      message: "We couldn't verify this job. Please try again.",
    };
  }

  // Check whether this candidate has already applied.
  const { data: existingApplication, error: applicationError } =
    await supabase
      .from("applications")
      .select("id")
      .eq("job_id", jobId)
      .eq("candidate_id", user.id)
      .maybeSingle();

  if (applicationError) {
    console.error("Failed to check existing application:", applicationError);
    return {
      status: "error",
      message: "We couldn't verify your application. Please try again.",
    };
  }

  // Validate all application requirements on the server.
  const validation = validateApplication({
    candidateRole: profile?.role,
    jobExists: Boolean(job),
    jobStatus: job?.status,
    alreadyApplied: Boolean(existingApplication),
  });

  if (!validation.ok) {
    const messages = {
      "candidate-only": "Only candidates can apply to jobs.",
      "job-unavailable": "This job is no longer available.",
      "job-closed": "This job is closed and is no longer accepting applications.",
      "already-applied": "You have already applied to this job.",
    };

    return {
      status: "error",
      code:
        validation.reason === "already-applied"
          ? "already-applied"
          : undefined,
      message: messages[validation.reason],
    };
  }

  // Save the application.
  const { error: insertError } = await supabase
    .from("applications")
    .insert({
      candidate_id: user.id,
      job_id: jobId,
      stage: "applied",
    });

  if (insertError) {
    // The database unique constraint protects against simultaneous
    // duplicate submissions, even if both requests pass the earlier check.
    if (insertError.code === "23505") {
      return {
        status: "error",
        code: "already-applied",
        message: "You have already applied to this job.",
      };
    }

    console.error("Failed to apply:", insertError);

    return {
      status: "error",
      message: "We couldn't submit your application. Please try again.",
    };
  }

  // Refresh the candidate dashboard and job details page.
  revalidatePath("/candidate", "layout");
  revalidatePath(`/jobs/${jobId}`);

  return {
    status: "success",
    message: "Your application has been submitted successfully.",
  };
}
