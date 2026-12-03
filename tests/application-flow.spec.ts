import { test, expect } from "@playwright/test";

test("candidate applies and employer changes the stage", async ({ browser }) => {
  const candidateState = process.env.PLAYWRIGHT_CANDIDATE_STORAGE;
  const employerState = process.env.PLAYWRIGHT_EMPLOYER_STORAGE;
  const jobId = process.env.PLAYWRIGHT_TEST_JOB_ID;

  test.skip(!candidateState || !employerState || !jobId, "Set synthetic test-account storage states and job ID");

  const candidateContext = await browser.newContext({ storageState: candidateState });
  const candidate = await candidateContext.newPage();

  await candidate.goto(`/jobs/${jobId}`);
  await candidate.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(candidate.getByRole("button", { name: "Applied", exact: true })).toBeVisible();

  await candidate.goto("/candidate/applications");
  await expect(candidate.getByTestId("application-card")).toBeVisible();
  await expect(candidate.getByTestId("application-stage")).toHaveText("Applied");

  const employerContext = await browser.newContext({ storageState: employerState });
  const employer = await employerContext.newPage();
  await employer.goto(`/employer/jobs/${jobId}/applicants`);
  await employer.getByTestId("stage-select").selectOption("interviewing");
  await expect(employer.getByTestId("stage-select")).toHaveValue("interviewing");

  await expect(candidate.getByTestId("application-stage")).toHaveText("Interviewing", { timeout: 10_000 });

  await candidateContext.close();
  await employerContext.close();
});

test("sign-in page offers GitHub sign in", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /continue with github/i })).toBeVisible();
});

test("job search accepts filters", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page.getByRole("heading", { name: "Open jobs" })).toBeVisible();

  const keyword = page.getByRole("searchbox", { name: "Search jobs" });
  await expect(keyword).toBeVisible();
  await keyword.fill("definitely-no-such-synthetic-job");
  await page.getByRole("button", { name: /search/i }).click();
  await expect(page).toHaveURL(/q=definitely-no-such-synthetic-job/);
  await expect(page.getByRole("heading", { name: "No jobs found" })).toBeVisible();
});

test("public profile is visible without sign in", async ({ page }) => {
  const username = process.env.PLAYWRIGHT_PUBLIC_PROFILE_USERNAME;
  test.skip(!username, "Set a synthetic candidate GitHub username in PLAYWRIGHT_PUBLIC_PROFILE_USERNAME");

  await page.goto(`/u/${encodeURIComponent(username!)}`);
  await expect(page.getByText(/@.+/)).toBeVisible();
});
