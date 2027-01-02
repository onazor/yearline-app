import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const paths = ["/", "/2027", "/2027/q1", "/2027/01/review", "/2028", "/2028/start", "/2026/wrapped", "/2035/q3", "/goals/10", "/goals/14?q=1", "/goals/6", "/goals/15", "/goals/new", "/goals/10/edit", "/settings", "/expenses", "/expenses/budget", "/income", "/food", "/food/progress", "/food/progress?month=2027-01", "/missing"];

// opens every closed form except the filters, which open one at a time, and tries again when a click came before the page was ready
async function openAll(page: Page) {
  const closed = page.locator("main button[aria-expanded=false]:not([aria-haspopup])");
  while (await closed.count()) await closed.first().click();
  await page.evaluate(() => document.querySelectorAll("main details").forEach((d) => d.setAttribute("open", "")));
}

const issues = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html} ${v.nodes[0].failureSummary}`);

for (const colorScheme of ["light", "dark"] as const) {
  test(`every page passes the accessibility check in ${colorScheme} mode`, async ({ page, baseURL }) => {
    test.setTimeout(45_000);
    if (colorScheme === "dark") await page.context().addCookies([{ name: "theme", value: "dark", url: baseURL! }]);
    const found = [];
    for (const path of paths) {
      await page.goto(path);
      found.push(...(await issues(page)).map((issue) => `${path} ${issue}`));
    }
    expect(found).toEqual([]);
    await page.goto("/2027");
    await page.getByRole("button", { name: "Category" }).click();
    expect(await issues(page), "open filter").toEqual([]);
    await page.goto("/expenses");
    await page.getByRole("button", { name: "Add expense" }).click();
    await page.getByRole("combobox", { name: "Category, new expense" }).click();
    expect(await issues(page), "open category list").toEqual([]);
    await page.goto("/goals/15");
    await openAll(page);
    expect(await issues(page), "open forms").toEqual([]);
    await page.getByRole("button", { name: /change year or quarter/ }).click();
    expect(await issues(page), "year picker").toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("combobox", { name: /Search goals/ }).fill("buy");
    expect(await issues(page), "search").toEqual([]);
  });
}

test("every page works on small phones", async ({ page }) => {
  test.setTimeout(45_000);
  const found = [];
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 667 });
    for (const path of paths) {
      await page.goto(path);
      await openAll(page);
      const problems = await page.evaluate(() => {
        const visible = [...document.querySelectorAll<HTMLElement>("button, select, textarea, input:not([type=checkbox], [type=radio], [type=hidden])")].filter((e) => e.checkVisibility());
        const small = visible.filter((e) => e.offsetHeight < 44).map((e) => `under 44 px: ${e.outerHTML}`);
        const zooms = visible.filter((e) => e.tagName !== "BUTTON" && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => `text under 16 px: ${e.outerHTML}`);
        return [...small, ...zooms, ...(document.documentElement.scrollWidth > innerWidth ? [`page is ${document.documentElement.scrollWidth} px wide`] : [])];
      });
      found.push(...problems.map((p) => `${path} at ${width} px, ${p}`));
    }
  }
  expect(found).toEqual([]);
});

test("log a run with only the keyboard, and keep the focus", async ({ page }) => {
  await page.goto("/");
  const details = page.getByRole("button", { name: "Details, Run", exact: true });
  await details.focus();
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Note, optional")).toBeVisible({ timeout: 300 });
  }).toPass();
  await page.getByLabel("Note, optional").focus();
  await page.keyboard.type("keyboard run");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Logged 1 run" })).toBeVisible();
  await expect(details).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Logged 1 run" })).toHaveCount(0);
  await expect(details).toBeFocused();
});

test("pages are white until another theme is chosen, and the choice stays after a reload", async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings");
  expect(await background()).toBe("rgb(255, 255, 255)");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect.poll(background).toBe("rgb(25, 25, 25)");
  await page.reload();
  expect(await background()).toBe("rgb(25, 25, 25)");
  await page.getByRole("radio", { name: "Light" }).check();
  await expect.poll(background).toBe("rgb(255, 255, 255)");
  await page.getByRole("radio", { name: "Same as device" }).check();
  await expect.poll(background).toBe("rgb(25, 25, 25)");
  await page.emulateMedia({ colorScheme: "light" });
  expect(await background()).toBe("rgb(255, 255, 255)");
});

test("export all data and the logs", async ({ page }) => {
  await page.goto("/goals/4");
  await page.getByRole("button", { name: "Details, Read one book each month" }).click();
  await page.getByLabel("Note, optional").fill('Noli, "Tagalog"');
  await page.getByRole("button", { name: "Save log" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Logged 1 book" })).toBeVisible();

  await page.goto("/settings");
  const download = async (name: string) => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name }).click()]);
    return { name: file.suggestedFilename(), text: readFileSync(await file.path(), "utf8") };
  };
  const json = await download("Download backup of all data as JSON");
  expect(json.name).toBe("yearline-2027-01-15.json");
  const data = JSON.parse(json.text);
  expect(Object.keys(data)).toEqual(["exportedOn", "goals", "targets", "steps", "logs", "reviews", "expenseCategories", "expenses", "limits", "incomeCategories", "income", "foodEntries", "foodTargets", "foodHabits", "profile", "jobs"]);
  expect(data.goals.filter((g: { year: number }) => g.year === 2027)).toHaveLength(21);

  const csv = await download("Download logs as CSV");
  expect(csv.name).toBe("yearline-logs-2027-01-15.csv");
  expect(csv.text).toContain("date,year,category,goal,amount,unit,note,link,idea,location,review\r\n");
  expect(csv.text).toContain('2027-01-15,2027,Learning,Read one book each month,1,books,"Noli, ""Tagalog""",,,,\r\n');
  expect(csv.text.trim().split("\r\n")).toHaveLength(data.logs.length + 1);

  await page.goto("/goals/4");
  await page.getByRole("button", { name: /Delete log/ }).click();
  await expect(page.getByRole("button", { name: /Delete log/ })).toHaveCount(0);
});

test("the story of this year waits for its last week, and last year stays", async ({ page }) => {
  await page.goto("/2027");
  await expect(page.getByRole("heading", { level: 1, name: "2027" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Wrapped/ })).toHaveCount(0);
  expect((await page.goto("/2027/wrapped"))!.status()).toBe(404);
  await page.goto("/2026");
  await expect(page.getByRole("link", { name: "Play 2026 Wrapped" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("region", { name: "2026 Wrapped" })).toBeVisible();
});
