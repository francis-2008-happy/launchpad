// Server actions for the applicant review page.
//   updateApplicantStage (#75, #90): changes an application's stage and emails the candidate.
//   analyzeApplicant (#79): analyzes an applicant's match when the employer clicks Analyze.
// Both are used with .bind(...), so the ids come from the server-rendered page.
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendApplicationStageEmail } from "@/lib/email";
import { AiUnavailableError } from "@/lib/ai/gemini";
import {
  isStage,
  STAGE_LABELS,
} from "@/lib/applications/stages";
import { MatchError, analyzeMatch } from "@/lib/matching/analyze";

export type AnalyzeApplicantState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export type StageState = {
  status: "idle" | "success" | "error";
  message?: string;
};

// Changes an application's stage and notifies the candidate by email.
// Row Level Security only lets the employer who owns the job do this, and only
// the stage column can change.
export async function updateApplicantStage(
  applicationId: string,
  stage: unknown,
): Promise<StageState> {
  // Validate the stage before it reaches the database.
  if (!isStage(stage)) {
    return { status: "error", message: "Choose a valid stage." };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Sign in to update stages." };
  }

  // Retrieve the current application details before updating.
  const { data: application, error: applicationError } = await supabase
    .from("applications")
    .select("job_id, candidate_id, stage")
    .eq("id", applicationId)
    .maybeSingle();

  if (applicationError) {
    console.error("Failed to find application:", applicationError);
    return {
      status: "error",
      message: "We couldn't find this application. Please try again.",
    };
  }

  if (!application) {
    return { status: "error", message: "Application not found." };
  }

  // Do not update or send an email if the stage is unchanged.
  if (application.stage === stage) {
    return { status: "success", message: "Stage is already up to date." };
  }

  // RLS ensures that only the employer who owns the job can update it.
  const { data: updated, error } = await supabase
    .from("applications")
    .update({ stage })
    .eq("id", applicationId)
    .select("id");

  if (error) {
    console.error("Failed to update application stage:", error);
    return {
      status: "error",
      message: "We couldn't update the stage. Please try again.",
    };
  }

  if (!updated || updated.length === 0) {
    return {
      status: "error",
      message: "You can only change stages for your own jobs.",
    };
  }

  // The stage is already saved. Email problems must never undo this change.
  try {
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("title, company_id")
      .eq("id", application.job_id)
      .single();

    if (jobError || !job) {
      throw new Error("Could not retrieve job details for notification.");
    }

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("name")
      .eq("id", job.company_id)
      .single();

    if (companyError || !company) {
      throw new Error("Could not retrieve company details for notification.");
    }

    // Retrieve the candidate's email from Supabase Auth on the server.
    const admin = createAdminClient();

    const { data: candidateData, error: candidateError } =
      await admin.auth.admin.getUserById(application.candidate_id);

    if (candidateError || !candidateData.user?.email) {
      throw new Error("Could not retrieve candidate email address.");
    }

    await sendApplicationStageEmail({
      to: candidateData.user.email,
      jobTitle: job.title,
      companyName: company.name,
      stage: STAGE_LABELS[stage],
    });
  } catch (emailError) {
    console.error(
      "Application stage notification failed:",
      emailError,
    );
  }

  revalidatePath(`/employer/jobs/${application.job_id}/applicants`);
  revalidatePath("/candidate", "layout");
  revalidatePath("/candidate/applications");

  return { status: "success", message: "Stage updated." };
}

// Analyzes an applicant's match (#79). Runs only when the employer clicks Analyze.
// analyzeMatch also checks that this candidate applied to one of the signed-in
// employer's jobs before doing anything.
export async function analyzeApplicant(
  jobId: string,
  candidateId: string,
): Promise<AnalyzeApplicantState> {
  try {
    await analyzeMatch(jobId, candidateId);
  } catch (error) {
    if (error instanceof MatchError || error instanceof AiUnavailableError) {
      return { status: "error", message: error.message };
    }

    console.error("Applicant analysis failed:", error);
    return {
      status: "error",
      message: "Something went wrong. Please try again.",
    };
  }

  // Reload the page data so the new score shows and the ranking updates.
  revalidatePath(`/employer/jobs/${jobId}/applicants`);

  return { status: "success" };
}
