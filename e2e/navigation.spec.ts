import { expect, test } from "@playwright/test";

const heading = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });

test("reach Q3 2028 in two clicks from any page", async ({ page }) => {
  for (const path of ["/", "/goals/10?q=2", "/2027", "/2027/q1"]) {
    await page.goto(path);
    await page.getByRole("button", { name: /change year or quarter/ }).click();
    await page.getByRole("link", { name: "Go to Q3 2028" }).click();
    await expect(page).toHaveURL("/2028/q3");
    await expect(heading(page)).toHaveText("Q3 2028");
    await expect(page.locator("main")).toContainText("No goals for 2028 yet.");
    await expect(page.getByRole("link", { name: "Go to Q3 2028" })).toBeHidden();
  }
  // the tabs now belong to 2028
  await page.getByRole("link", { name: "Q1 2028", exact: true }).click();
  await expect(page).toHaveURL("/2028/q1");
});

test("12 runs in January show in every view", async ({ page }) => {
  await page.goto("/goals/10");
  await page.getByRole("button", { name: "Details, Run", exact: true }).click();
  await page.getByLabel("Amount in runs").fill("12");
  await page.getByLabel("Note, optional").fill("60 km");
  await page.getByRole("button", { name: "Save log" }).click();
  await expect(page.getByRole("status")).toContainText("Logged 12 runs");

  await page.goto("/2027");
  const row = page.getByRole("region", { name: "Health" }).getByRole("listitem").filter({ has: page.getByRole("link", { name: "Run", exact: true }) });
  await expect(row).toContainText("12 of 144 runs");
  await expect(row).toContainText("1 of 12 months met");
  await expect(row).toContainText("Target 36");
  await row.getByRole("link", { name: "Q1 12 of 36" }).click();
  await expect(page).toHaveURL("/goals/10?q=1");
  await expect(page.getByRole("row", { name: /January/ })).toContainText("Met");

  await page.goto("/2027/q1");
  const run = page.getByRole("region", { name: "Health" }).getByRole("listitem").filter({ has: page.getByRole("link", { name: "Run", exact: true }) });
  await expect(run).toContainText("12 of 36 runs");
  await expect(run).toContainText("1 of 3 months met");
  await expect(run.getByRole("listitem").filter({ hasText: "January" })).toContainText("60 km");
  await expect(run.getByRole("listitem").filter({ hasText: "February" })).toContainText("Target 12 runs");

  await page.goto("/goals/10");
  await page.getByRole("button", { name: /Delete log, Run/ }).click();
  await expect(page.getByRole("region", { name: "Logs", exact: true })).toContainText("No entries yet.");
});

test("a step moves to the next quarter from the Quarter page without a copy", async ({ page }) => {
  await page.goto("/2027/q1");
  const career = page.getByRole("region", { name: "Career" });
  await career.getByLabel("Planned quarter, Databricks Data Engineer Associate").selectOption("2");
  await expect(career.getByText("Databricks Data Engineer Associate")).toHaveCount(0);
  await page.getByRole("link", { name: "Q2 2027", exact: true }).click();
  await expect(heading(page)).toHaveText("Q2 2027");
  await expect(career.getByText("Databricks Data Engineer Associate")).toHaveCount(1);
  await career.getByLabel("Planned quarter, Databricks Data Engineer Associate").selectOption("1");
  await expect(career.getByText("Databricks Data Engineer Associate")).toHaveCount(0);
});

test("search jumps to a quarter or a goal", async ({ page }) => {
  await page.goto("/");
  const input = page.getByRole("combobox", { name: "Search goals or type a quarter" });
  // the shortcut works once the page has loaded its code, so try again until it does
  await expect(async () => {
    await page.keyboard.press("Control+k");
    await expect(input).toBeVisible({ timeout: 300 });
  }).toPass();
  await input.fill("2028 q3");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/2028/q3");

  await page.keyboard.press("Meta+k");
  await expect(input).toHaveValue("");
  await input.fill("buy");
  await expect(page.getByRole("option")).toHaveCount(3);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Buy a Fujifilm X-M5 as my first photography camera");

  await page.getByRole("button", { name: "Search" }).click();
  await input.fill("zzz");
  await expect(page.getByRole("dialog")).toContainText("Nothing found.");
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();
});

test("filters are kept in the URL", async ({ page }) => {
  await page.goto("/2027");
  await page.getByRole("button", { name: "Category" }).click();
  await page.getByRole("checkbox", { name: "Health" }).check();
  await expect(page).toHaveURL("/2027?category=Health");
  await expect(page.locator("main section")).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Career" }).check();
  await expect(page.locator("main section")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Category: Health +1" })).toBeFocused();
  await page.getByRole("button", { name: "Status" }).click();
  await page.getByRole("checkbox", { name: "Paused" }).check();
  await expect(page.locator("main")).toContainText("No goals match these filters.");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Show all goals" }).click();
  await expect(page.locator("main section")).toHaveCount(6);
});

test("a quarter turns green when its target is reached or all its steps are done", async ({ page }) => {
  const cell = (name: string) => page.getByRole("link", { name, exact: true });
  await page.goto("/goals/2");
  await page.getByRole("button", { name: /^\+1,/ }).click();
  await expect(page.getByRole("status")).toContainText("Logged 1 article");
  await page.goto("/2027");
  await expect(cell("Q1 1 of 1 , achieved")).toHaveCSS("background-color", "rgb(219, 237, 219)");
  // the text leaves space for the tick
  await expect(cell("Q1 1 of 1 , achieved")).toHaveCSS("padding-right", "20px");
  await expect(cell("Q1 0 of 36").or(cell("Q1 No entries")).first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.goto("/goals/2");
  await expect(page.getByRole("region", { name: "Q1", exact: true })).toContainText("1 of 1 article, achieved");
  await page.getByRole("button", { name: /Delete log/ }).click();
  await expect(page.getByRole("region", { name: "Q1", exact: true })).toContainText("0 of 1 article");
});

test("a full year fits on two laptop screens", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/2027");
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1600);
});

test("wrong addresses show a clear page", async ({ page }) => {
  for (const path of ["/2027/q5", "/2027/13/review", "/1234", "/goals/999", "/anything"]) {
    expect((await page.goto(path))!.status()).toBe(404);
    await expect(heading(page)).toHaveText("This page does not exist");
  }
});

test("the sidebar closes, stays closed after a reload, and search still works", async ({ page }) => {
  await page.goto("/2027");
  const today = page.getByRole("link", { name: "Q1 2027", exact: true });
  const button = page.getByRole("button", { name: "Sidebar" });
  await expect(async () => {
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "false", { timeout: 300 });
  }).toPass();
  await expect(today).toBeHidden();
  await page.reload();
  await expect(today).toBeHidden();
  await expect(async () => {
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("combobox", { name: /Search goals/ })).toBeVisible({ timeout: 300 });
  }).toPass();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Backslash");
  await expect(today).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
});

test("the top of the year shows today, each quarter, and the number of goals by status", async ({ page }) => {
  await page.goto("/2027");
  const quarters = page.getByRole("navigation", { name: "Quarters of 2027" });
  await expect(page.getByText(/^\d+ goals, 350 days left$/)).toBeVisible();
  await expect(quarters.getByRole("link")).toHaveCount(4);
  await expect(quarters.getByRole("link", { name: /^Q1 ?, current quarter \d+ of \d+ achieved$/ })).toBeVisible();
  const status = page.getByRole("list", { name: "Goals by status" }).getByRole("link", { name: /^On track/ });
  const count = Number((await status.innerText()).match(/\d+/)![0]);
  await status.click();
  await expect(page).toHaveURL(/status=On\+track/);
  await expect(page.locator("li.year-row")).toHaveCount(count);
  await quarters.getByRole("link", { name: /^Q3/ }).click();
  await expect(heading(page)).toHaveText("Q3 2027");
});

test("goal names on the year page stay readable in a narrow window with the sidebar open", async ({ page }) => {
  for (const width of [1024, 1100, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/2027");
    // the name is at least 160 px wide, and no name or column name runs into the next column
    const problems = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".year-row")].flatMap((row) => {
      const name = row.children[0] as HTMLElement;
      return [...(name.offsetWidth < 160 ? [`name is ${name.offsetWidth} px wide`] : []), ...[...row.children].filter((e) => e.scrollWidth > (e as HTMLElement).offsetWidth).map((e) => `too wide: ${e.textContent}`)];
    }));
    expect(problems, `at ${width} px`).toEqual([]);
    // the column names, categories, and goals of both tables have the same columns
    for (const [path, name] of [["/2027/q1", "quarter-row"], ["/2027", "year-row"]]) {
      await page.goto(path);
      const columns = await page.locator(`.${name}`).evaluateAll((rows) => [...new Set(rows.map((row) => getComputedStyle(row).gridTemplateColumns.split(" ").map((c) => Math.round(parseFloat(c))).join(" ")))]);
      expect(columns, `${path} at ${width} px`).toHaveLength(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("Home shows expenses and food, and opens their empty rows", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Expenses this month" })).toContainText("spent");
  await page.getByRole("link", { name: "Add expense" }).click();
  await expect(page.locator("#new-expense")).toBeFocused();
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Food this week" })).toContainText("today");
  await page.getByRole("link", { name: "Log food" }).click();
  await expect(page.locator("#new-food")).toBeFocused();
});

test("the quarter page moves to the quarter before and after, also into another year", async ({ page }) => {
  await page.goto("/2027/q1");
  await page.getByRole("link", { name: "Quarter after" }).click();
  await expect(page).toHaveURL("/2027/q2");
  await page.goto("/2027/q1");
  await page.getByRole("link", { name: "Quarter before" }).click();
  await expect(page).toHaveURL("/2026/q4");
});
