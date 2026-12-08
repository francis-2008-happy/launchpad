// Email notifications (issue #90). SERVER ONLY: it reads RESEND_API_KEY.
// Sends a candidate an email when an employer changes their application stage.
// Tests: email.test.ts.
import { Resend } from "resend";

type ApplicationStageEmail = {
  to: string;
  jobTitle: string;
  companyName: string;
  stage: string;
};

// Makes text safe to put inside HTML, so a job title like "<script>" shows as
// plain text in the email instead of running as code.
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };

    return entities[character];
  });
}

export async function sendApplicationStageEmail({
  to,
  jobTitle,
  companyName,
  stage,
}: ApplicationStageEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!apiKey || !fromEmail || !siteUrl) {
    throw new Error("Email environment variables are not configured.");
  }

  const resend = new Resend(apiKey);

  const applicationsUrl = new URL(
    "/candidate/applications",
    siteUrl
  ).toString();

  const safeJobTitle = escapeHtml(jobTitle);
  const safeCompanyName = escapeHtml(companyName);
  const safeStage = escapeHtml(stage);

  const { error } = await resend.emails.send({
    from: fromEmail,
    to,
    subject: `Application Update: ${jobTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; color: #333;">
        <h2>Your application has been updated!</h2>

        <p>Hello,</p>

        <p>
          There is an update to your application on LaunchPad.
        </p>

        <p><strong>Job:</strong> ${safeJobTitle}</p>
        <p><strong>Company:</strong> ${safeCompanyName}</p>
        <p><strong>New application stage:</strong> ${safeStage}</p>

        <p>
          You can sign in to your LaunchPad account to view your application.
        </p>

        <a
          href="${applicationsUrl}"
          style="display: inline-block; padding: 12px 20px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px;"
        >
          View My Applications
        </a>

        <p style="margin-top: 30px; color: #777; font-size: 13px;">
          Thank you for using LaunchPad.
        </p>
      </div>
    `,
    text: `
Your application has been updated!

Job: ${jobTitle}
Company: ${companyName}
New application stage: ${stage}

View your applications here:
${applicationsUrl}

Thank you for using LaunchPad.
    `,
  });

  if (error) {
    throw new Error(`Failed to send application notification: ${error.message}`);
  }
}
