import { expect, test, type Page } from "@playwright/test";

const goalRow = (page: Page, title: string) => page.getByRole("listitem").filter({ has: page.getByRole("link", { name: title, exact: true }) });
const latest = (page: Page) => page.getByRole("region", { name: "Latest logs" });

test("log a run in one tap, then undo it", async ({ page }) => {
  await page.goto("/");
  const run = goalRow(page, "Run");
  await page.getByRole("button", { name: "+1, Run", exact: true }).click();
  await expect(run).toContainText("1 of 12 runs");
  await expect(run.getByRole("status")).toContainText("Logged 1 run for Fri, Jan 15");
  await run.getByRole("button", { name: "Undo" }).click();
  await expect(run).toContainText("0 of 12 runs");
});

test("log a late run with a note, edit it, then delete it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Details, Run", exact: true }).click();
  await page.getByLabel("Date").fill("2027-01-10");
  await page.getByLabel("Note, optional").fill("5.2 km");
  await page.getByRole("button", { name: "Save log" }).click();
  await expect(latest(page)).toContainText("Sun, Jan 10, 1 run");
  await expect(latest(page)).toContainText("5.2 km");

  await latest(page).getByRole("button", { name: /Edit log, Run/ }).click();
  await latest(page).getByLabel("Note, optional").fill("6 km");
  await latest(page).getByRole("button", { name: "Save changes" }).click();
  await expect(latest(page)).toContainText("6 km");
  await latest(page).getByRole("button", { name: /Delete log, Run/ }).click();
  await expect(goalRow(page, "Run")).toContainText("0 of 12 runs");
});

test("savings uses an amount and accepts negative numbers", async ({ page }) => {
  await page.goto("/");
  const save = page.getByRole("region", { name: "This month" }).getByRole("listitem").filter({ hasText: "Save money" });
  for (const [amount, total] of [["25000", "25,000 of 20,000 PHP"], ["-7000", "18,000 of 20,000 PHP"]]) {
    await save.getByLabel("Amount in PHP").fill(amount);
    await save.getByRole("button", { name: "Log", exact: true }).click();
    await expect(save).toContainText(total);
  }
});

test("a log before the first counted week is shown but not counted", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Eat at least one type of fruit" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Eat at least one type of fruit");
  await page.getByRole("button", { name: "Details, Eat at least one type of fruit" }).click();
  await page.getByLabel("Date").fill("2027-01-02");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("region", { name: "Logs", exact: true })).toContainText("Before the first counted week");
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("0 of 208 days this year");
});

test("log a day in one tap, then write what was eaten", async ({ page }) => {
  await page.goto("/");
  const fruit = goalRow(page, "Eat at least one type of fruit");
  await page.getByRole("button", { name: "+1, Eat at least one type of fruit" }).click();
  const what = fruit.getByLabel(/^What was it/);
  await expect(what).toBeFocused();
  await expect(fruit).toContainText("Logged 1 day for Fri, Jan 15");
  await expect(fruit).toContainText("1 of 4 days");
  await what.fill("Mango, banana");
  await what.press("Enter");
  await expect(fruit).toContainText("today: Mango, banana");
  await expect(page.getByRole("button", { name: /^Other day, Eat/ })).toBeFocused();
  await expect(latest(page)).toContainText("Mango, banana");

  // more fruit on the same day does not count as another day
  await fruit.getByRole("button", { name: /^Edit today/ }).click();
  await expect(what).toHaveValue("Mango, banana");
  await expect(fruit.getByLabel("Date")).toHaveCount(0);
  await what.fill("Mango, papaya");
  await fruit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(fruit).toContainText("today: Mango, papaya");
  await expect(fruit).toContainText("1 of 4 days");

  // another day starts on the last free date and refuses a day that has a log
  await fruit.getByRole("button", { name: /^Other day/ }).click();
  await expect(fruit.getByLabel("Date")).toHaveValue("2027-01-14");
  await what.fill("Papaya");
  await fruit.getByLabel("Date").fill("2027-01-15");
  await fruit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(fruit.getByRole("alert")).toContainText("Fri, Jan 15 already has a log.");
  await fruit.getByLabel("Date").fill("2027-01-14");
  await fruit.getByRole("button", { name: "Save", exact: true }).click();
  await expect(fruit).toContainText("2 of 4 days");
  await fruit.getByRole("button", { name: "Undo" }).click();
  await expect(fruit).toContainText("1 of 4 days");

  // the goal page lists the days of each week, and Edit changes one of them in place
  await page.goto("/goals/13");
  const week = page.getByRole("region", { name: "Logs", exact: true }).getByRole("listitem").filter({ hasText: "This week" });
  await expect(week).toContainText("1 of 4 days");
  await expect(week).toContainText("Fri, Jan 15Mango, papaya");
  await week.getByRole("button", { name: /^Edit log/ }).click();
  await week.getByLabel("What was it?").fill("");
  await week.getByRole("button", { name: "Save", exact: true }).click();
  await expect(week).toContainText("Nothing written");
  await expect(week.getByRole("button", { name: /^Edit log/ })).toBeFocused();
  await page.goto("/");
  await latest(page).getByRole("button", { name: /Delete log, Eat at least/ }).first().click();
  await expect(page.getByRole("button", { name: "+1, Eat at least one type of fruit" })).toBeVisible();
});

test("tick a sub-step on Home and untick it", async ({ page }) => {
  await page.goto("/");
  const step = page.getByRole("region", { name: "Steps" }).getByRole("listitem").filter({ hasText: "Databricks Machine Learning Associate" });
  await step.getByRole("checkbox", { name: "Finish study material" }).check();
  await expect(step).toContainText("1 of 4 sub-steps");
  await step.getByRole("checkbox", { name: "Finish study material" }).uncheck();
  await expect(step).toContainText("0 of 4 sub-steps");
});

test("add a step, move it up, plan it, move it to the next quarter, and drop it", async ({ page }) => {
  await page.goto("/goals/21");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Buy a new desktop PC");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByLabel("New step").fill("Sell the old PC");
  await page.getByRole("button", { name: "Add step" }).click();
  const steps = page.getByRole("region", { name: "Steps", exact: true });
  const titles = steps.getByRole("checkbox");
  await expect(titles).toHaveCount(5);

  await page.getByRole("button", { name: "Edit step, Sell the old PC" }).click();
  await page.getByRole("button", { name: "Move up" }).click();
  await expect(steps.getByRole("listitem").nth(3).getByLabel("Step", { exact: true })).toHaveValue("Sell the old PC");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Edit step, Sell the old PC" })).toBeFocused();

  await page.getByLabel("Planned quarter, Sell the old PC").selectOption("1");
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("4 not planned yet");
  await page.getByLabel("Planned quarter, Sell the old PC").selectOption("2");
  await page.getByRole("link", { name: "Q1", exact: true }).click();
  await expect(steps).toContainText("No steps planned for Q1.");
  await page.getByRole("link", { name: "Q2", exact: true }).click();
  await expect(titles).toHaveCount(1);
  await page.getByRole("link", { name: "All year" }).click();
  await expect(titles).toHaveCount(5);

  await page.getByRole("button", { name: "Edit step, Sell the old PC" }).click();
  await page.getByRole("button", { name: "Drop step" }).click();
  await expect(titles).toHaveCount(4);
  await page.getByRole("button", { name: "Restore, Sell the old PC" }).click();
  await expect(titles).toHaveCount(5);
});

test("add sub-steps under their step, and a step on the tab of a quarter", async ({ page }) => {
  await page.goto("/goals/19");
  const steps = page.getByRole("region", { name: "Steps", exact: true });
  const first = steps.getByRole("listitem").first();
  const title = (await first.getByRole("checkbox").locator("..").innerText()).trim();
  await first.getByRole("button", { name: `Add sub-step in ${title}` }).click();
  const field = page.getByLabel(`New sub-step in ${title}`);

  // the field stays open and keeps the focus, so Enter adds one after the other
  for (const name of ["Compare prices", "Visit a shop"]) {
    await expect(field).toBeFocused();
    await field.fill(name);
    await field.press("Enter");
    await expect(first.getByRole("checkbox", { name })).toBeVisible();
    await expect(field).toHaveValue("");
  }
  await expect(first).toContainText("0 of 2 sub-steps");
  await field.press("Escape");
  await expect(first.getByRole("button", { name: `Add sub-step in ${title}` })).toBeFocused();

  await page.getByRole("link", { name: "Q3", exact: true }).click();
  await page.getByRole("button", { name: "Add step in Q3" }).click();
  await page.getByLabel("New step in Q3").fill("Get a license");
  await page.getByLabel("New step in Q3").press("Enter");
  await expect(page.getByLabel("Planned quarter, Get a license")).toHaveValue("3");
});

test("the log form explains wrong input and keeps what I typed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Details, Play badminton" }).click();
  await page.getByLabel("Note, optional").fill("doubles");
  await page.getByLabel("Amount in sessions").fill("0");
  await page.getByRole("button", { name: "Save log" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter an amount other than 0." })).toBeVisible();
  await expect(page.getByLabel("Note, optional")).toHaveValue("doubles");
});
