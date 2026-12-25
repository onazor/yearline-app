import { expect, test, type Page } from "@playwright/test";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("create a repeating goal, change its target, pause it, resume it, and delete it", async ({ page }) => {
  await page.goto("/2027");
  await page.getByRole("link", { name: "New goal" }).click();
  await page.getByLabel("Title").fill("Swim");
  await page.getByLabel("Category").selectOption("Health");
  await page.getByLabel(/^Unit/).fill("swims");
  await page.getByLabel("Target", { exact: true }).fill("12");
  await expect(page.getByLabel("Starting from")).toHaveValue("2027-01-01");
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(heading(page)).toHaveText("Swim");
  await expect(region(page, "Progress")).toContainText("0 of 144 swims this year");

  await page.getByLabel(/^New target/).fill("8");
  await page.getByLabel("Starting from").selectOption("2027-04-01");
  await page.getByRole("button", { name: "Change target" }).click();
  await expect(region(page, "Progress")).toContainText("0 of 108 swims this year");
  await page.getByRole("button", { name: /Delete target, 8 swims/ }).click();
  await expect(region(page, "Progress")).toContainText("0 of 144 swims this year");

  for (const [status, total] of [["paused", "0 of 12 swims this year"], ["active", "0 of 144 swims this year"]]) {
    await page.getByRole("link", { name: "Edit goal" }).click();
    await page.getByLabel("Status").selectOption(status);
    await page.getByRole("button", { name: "Save goal" }).click();
    await expect(heading(page)).toHaveText("Swim");
    await expect(region(page, "Progress")).toContainText(total);
  }

  await page.getByRole("link", { name: "Edit goal" }).click();
  await page.getByRole("button", { name: "Delete goal" }).click();
  await page.getByRole("button", { name: /Yes, delete/ }).click();
  await expect(page).toHaveURL("/2027");
  await expect(page.getByRole("link", { name: "Swim", exact: true })).toHaveCount(0);
});

test("create a steps goal, and keep a goal that has logs", async ({ page }) => {
  await page.goto("/goals/new?year=2027");
  await page.getByLabel("Title").fill("Learn to cook");
  await page.getByRole("radio", { name: /^Steps/ }).check();
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page.locator("main")).toContainText("No steps yet. Add the first one below.");
  await page.getByRole("link", { name: "Edit goal" }).click();
  await page.getByRole("button", { name: "Delete goal" }).click();
  await page.getByRole("button", { name: /Yes, delete/ }).click();
  await expect(page).toHaveURL("/2027");

  // savings has logs from the daily use tests
  await page.goto("/goals/14/edit");
  await page.getByRole("button", { name: "Delete goal" }).click();
  await page.getByRole("button", { name: /Yes, delete/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "This goal has logs." })).toBeVisible();
});

test("logging an idea marks it done, and deleting the log opens it again", async ({ page }) => {
  await page.goto("/goals/15");
  const ideas = region(page, "Ideas");
  await page.getByRole("button", { name: "Log this, Mt. Ulap" }).click();
  await expect(ideas.getByLabel("Note, optional")).toHaveValue("Mt. Ulap");
  await ideas.getByLabel("Date").fill("2027-01-09");
  await ideas.getByRole("button", { name: "Save log" }).click();
  await expect(ideas).toContainText("Mt. Ulap, done Jan 9, 2027");
  await expect(region(page, "Progress")).toContainText("1 of 2 hikes this quarter");
  await region(page, "Logs").getByRole("button", { name: /Delete log/ }).click();
  await expect(page.getByRole("button", { name: "Log this, Mt. Ulap" })).toBeVisible();
  await expect(region(page, "Progress")).toContainText("0 of 2 hikes this quarter");
});

test("monthly review saves notes, shows missing entries, and moves or drops steps", async ({ page }) => {
  await page.goto("/2027/01/review");
  await expect(region(page, "Results").getByRole("listitem").filter({ hasText: "Play badminton" })).toContainText("No entries");
  await expect(region(page, "Results").getByRole("listitem").filter({ hasText: "Save money" })).toContainText("18,000 of 20,000 PHPIn progress");
  await page.getByLabel("What went well?").fill("I saved money.");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("What went well?")).toHaveValue("I saved money.");

  const open = region(page, "Unfinished steps");
  const step = "Databricks Machine Learning Associate";
  await page.getByRole("button", { name: `Move to Q2, ${step}` }).click();
  await expect(open.getByText(step)).toHaveCount(0);
  await page.goto("/2027/04/review");
  await page.getByRole("button", { name: `Drop, ${step}` }).click();
  await expect(open.getByText(step)).toHaveCount(0);

  // the step was dropped in January, so January lists it
  await page.goto("/2027/01/review");
  await page.getByRole("button", { name: `Restore, ${step}` }).click();
  await expect(page.getByRole("button", { name: `Restore, ${step}` })).toHaveCount(0);
  await page.goto("/goals/6");
  await page.getByLabel(`Planned quarter, ${step}`).selectOption("1");
  await expect(page.getByLabel(`Planned quarter, ${step}`)).toHaveValue("1");
});

test("start 2028 with goals from 2027, once", async ({ page }) => {
  await page.goto("/2028");
  await page.getByRole("link", { name: "Bring some forward from 2027?" }).click();
  await page.getByLabel(/^Run/).uncheck();
  await page.getByRole("button", { name: "Bring to 2028" }).click();
  await expect(page).toHaveURL("/2028");
  await expect(page.getByRole("link", { name: "Run", exact: true })).toHaveCount(0);

  const saveRow = page.getByRole("region", { name: "Finance" }).getByRole("listitem");
  await expect(saveRow).toHaveCount(1);
  await expect(saveRow).toContainText("0 of 240,000 PHP");
  await expect(page.getByRole("region", { name: "Career" }).getByRole("listitem").filter({ hasText: "Get new certifications" })).toContainText("5 not planned");

  await page.getByRole("link", { name: "Bring goals forward from 2027" }).click();
  await expect(page.getByLabel(/^Save money/)).toBeDisabled();
  await expect(page.getByLabel(/^Run/)).toBeEnabled();

  // logging for 2028 is closed until the year starts
  await page.goto("/2028");
  await page.getByRole("link", { name: "Play badminton", exact: true }).click();
  await expect(region(page, "Progress").getByRole("button", { name: "+1" })).toBeDisabled();
  await expect(region(page, "Progress")).toContainText("Opens on January 1, 2028");
});
