// Unit tests for email notifications (issue #90).
// Resend is replaced with a fake, so no real emails are sent.
import { escapeHtml, sendApplicationStageEmail } from "./email";

const sendMock = jest.fn();
jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({ emails: { send: sendMock } })),
}));

const email = { to: "cand@example.com", jobTitle: "Frontend <Dev>", companyName: "Acme & Co", stage: "Interview" };

beforeEach(() => {
  sendMock.mockReset();
  process.env.RESEND_API_KEY = "test-key";
  process.env.RESEND_FROM_EMAIL = "LaunchPad <test@example.com>";
  process.env.NEXT_PUBLIC_SITE_URL = "https://launchpad.example";
});

describe("escapeHtml", () => {
  it("turns HTML characters into safe text", () => {
    expect(escapeHtml(`<script>alert("hi")</script> & 'x'`)).toBe(
      "&lt;script&gt;alert(&quot;hi&quot;)&lt;/script&gt; &amp; &#039;x&#039;",
    );
  });

  it("leaves normal text alone", () => {
    expect(escapeHtml("Senior React Developer")).toBe("Senior React Developer");
  });
});

describe("sendApplicationStageEmail", () => {
  it("sends the job, company, stage, and a link to the applications page", async () => {
    sendMock.mockResolvedValueOnce({ error: null });
    await sendApplicationStageEmail(email);

    const sent = sendMock.mock.calls[0][0];
    expect(sent.to).toBe("cand@example.com");
    expect(sent.from).toBe("LaunchPad <test@example.com>");
    expect(sent.html).toContain("Frontend &lt;Dev&gt;"); // cleaned in the HTML version
    expect(sent.html).toContain("Acme &amp; Co");
    expect(sent.html).toContain("Interview");
    expect(sent.html).toContain("https://launchpad.example/candidate/applications");
    expect(sent.text).toContain("Frontend <Dev>"); // plain text needs no cleaning
  });

  it("fails without sending when settings are missing", async () => {
    delete process.env.RESEND_API_KEY;
    await expect(sendApplicationStageEmail(email)).rejects.toThrow("not configured");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("fails when Resend reports an error", async () => {
    sendMock.mockResolvedValueOnce({ error: { message: "invalid sender" } });
    await expect(sendApplicationStageEmail(email)).rejects.toThrow("invalid sender");
  });
});
