import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const row = (page: Page, text: string) => page.getByRole("listitem").filter({ hasText: text });
const status = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

// fills the empty row with the keyboard only
async function add(page: Page, field: string, name: string, amount: string, category: string) {
  await page.getByLabel(field).fill(name);
  await page.keyboard.press("Tab");
  await page.keyboard.type(amount);
  await page.keyboard.press("Tab");
  await page.keyboard.type(category);
  await page.keyboard.press("Enter");
  await expect(status(page, `Added ${name}`)).toBeVisible();
}
const addIncome = (page: Page, name: string, amount: string, category: string) => add(page, "Work, new income", name, amount, category);

test("add income, and see the total of the month and what is left after the expenses", async ({ page }) => {
  await page.goto("/income");
  await expect(page.locator("main")).toContainText("Nothing here yet.");
  await page.getByRole("button", { name: "Add income" }).click();
  await expect(page.getByLabel("Date, new income")).toHaveValue("2027-01-15");
  await addIncome(page, "Bakery", "₱10,000", "part");
  await page.getByLabel("Date, new income").fill("2027-01-12");
  await addIncome(page, "Blue Office", "20000.50", "full");
  await expect(row(page, "Blue Office")).toContainText("January 12, 2027Blue OfficeFull-time");
  await expect(row(page, "Blue Office")).toContainText("₱20,000.50");
  // the total of the month is only next to its last row
  await expect(row(page, "Bakery")).toContainText("Month total ₱30,000.50");
  await expect(row(page, "Blue Office")).not.toContainText("Month total");
  await expect(page.getByRole("region", { name: "Summary" })).toContainText("₱30,000.50 in 2027, 2 entries");
  await expect(page.getByRole("group", { name: "Total" })).toContainText("2 entries₱30,000.50");

  await page.goto("/expenses");
  await add(page, "Expense, new expense", "Rent", "12000", "home");
  await page.goto("/income");
  await page.getByRole("link", { name: "₱18,000.50 left after ₱12,000.00 of expenses" }).click();
  await expect(page).toHaveURL("/expenses?filter=date.in.this-year");
  // one category cannot be compared with the expenses
  await page.goto("/income?category=Part-time");
  await expect(page.getByRole("region", { name: "Summary" })).toContainText("₱10,000.00 in 2027, 1 entry");
  await expect(page.getByRole("region", { name: "Summary" })).not.toContainText("expenses");
});

test("change, delete, and bring back income, and an own category that is not used disappears", async ({ page }) => {
  const tabs = page.getByRole("navigation", { name: "Categories" });
  await page.goto("/income");
  await addIncome(page, "Logo for a friend", "800", "Freelance");
  await expect(tabs).toContainText("Freelance");
  await expect(async () => {
    await row(page, "Logo for a friend").locator("[data-field=amount]").click();
    await expect(page.getByLabel("Amount in pesos, Logo for a friend")).toBeFocused({ timeout: 300 });
  }).toPass();
  await page.getByLabel("Amount in pesos, Logo for a friend").fill("900");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(row(page, "Logo for a friend")).toContainText("₱900.00");

  await page.getByRole("button", { name: /^Edit Logo/ }).click();
  await page.getByRole("button", { name: "Delete Logo for a friend" }).click();
  await expect(status(page, "Deleted Logo for a friend")).toBeVisible();
  await expect(tabs).not.toContainText("Freelance");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Logo for a friend")).toContainText("Freelance");
  await page.getByRole("button", { name: /^Edit Logo/ }).click();
  await page.getByRole("button", { name: "Delete Logo for a friend" }).click();
  await expect(tabs).not.toContainText("Freelance");
});

test("filters and search work, and the next visit keeps the filters", async ({ page }) => {
  await page.goto("/income?filter=date.in.2026");
  await expect(page.locator("main")).toContainText("Nothing here yet.");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("button", { name: "Date: This year" })).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByLabel("Filter by").fill("wor", { timeout: 500 });
    await page.keyboard.press("Enter");
  }).toPass();
  await page.getByLabel("Work value").fill("bake");
  await expect(page.getByRole("region", { name: "Summary" })).toContainText("₱10,000.00 1 entry");
  await page.goto("/income");
  await expect(page.getByRole("button", { name: "Work: bake" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search all income" }).fill("office");
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toContainText("in all years for “office”, 1 entry");
});

test("a goal can count what is left each month", async ({ page }) => {
  await page.goto("/goals/new");
  await page.getByLabel("Title").fill("Keep some money");
  await page.getByText("Finance", { exact: true }).click();
  await page.getByLabel("Target", { exact: true }).fill("20000");
  await page.getByLabel("Unit").fill("pesos");
  await page.getByLabel("Counts from").selectOption({ label: "Income minus expenses" });
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "use the unit PHP" })).toBeVisible();
  await page.getByLabel("Unit").fill("PHP");
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("18,000.5 of 20,000 PHP this month");
  await expect(page.locator("main")).toContainText("₱30,000.50 earned, ₱12,000.00 spent");
  await page.getByRole("link", { name: /^Income minus expenses, / }).click();
  await expect(page).toHaveURL("/income?filter=date.in.2027-01");
});

test("the table fits a small phone, passes the accessibility check, and can be exported", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 667 });
  for (const path of ["/income", "/income?filter=date.in.2027-01&category=Part-time&sort=newest"]) {
    await page.goto(path);
    if (path === "/income") await page.getByRole("button", { name: /^Edit Bakery/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`), path).toEqual([]);
  }
  await page.goto("/settings");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download income as CSV" }).click()]);
  expect(file.suggestedFilename()).toBe("yearline-income-2027-01-15.csv");
  expect(readFileSync(await file.path(), "utf8")).toContain("Date,Work,Amount,Category\r\n2027-01-12,Blue Office,20000.5,Full-time\r\n2027-01-15,Bakery,10000,Part-time\r\n");
});
