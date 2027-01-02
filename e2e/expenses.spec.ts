import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const table = (page: Page) => page.getByRole("list", { name: "Expenses" });
const row = (page: Page, text: string) => page.getByRole("listitem").filter({ hasText: text });
const status = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

// fills the empty row with the keyboard only, as in Notion
async function add(page: Page, name: string, amount: string, category: string) {
  await page.getByLabel("Expense, new expense").fill(name);
  await page.keyboard.press("Tab");
  await page.keyboard.type(amount);
  await page.keyboard.press("Tab");
  await page.keyboard.type(category);
  await page.keyboard.press("Enter");
  await expect(status(page, `Added ${name}`)).toBeVisible();
}

test("the menu has Goals and Money", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "All expenses" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Expenses");
  await page.getByRole("link", { name: "Budget", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Budget");

  await page.setViewportSize({ width: 375, height: 667 });
  await expect(page.getByRole("link", { name: "Q1 2027", exact: true })).toBeHidden();
  await page.getByRole("link", { name: "Goals", exact: true }).click();
  await expect(page).toHaveURL("/2027");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Money", exact: true }).click();
  await expect(page).toHaveURL("/expenses");
  await page.getByRole("link", { name: "Income", exact: true }).click();
  await expect(page).toHaveURL("/income");
});

test("add expenses with only the keyboard, and see them in the table and the budget", async ({ page }) => {
  await page.goto("/expenses");
  await expect(page.locator("main")).toContainText("Nothing here yet.");
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByLabel("Date, new expense")).toHaveValue("2027-01-15");
  await add(page, "Lunch", "₱1,260.50", "foo");
  await expect(page.getByLabel("Expense, new expense")).toBeFocused();
  await add(page, "Jeep", "13", "transp");
  await add(page, "Cat food", "99.5", "Pets");
  await expect(page.locator("main")).toContainText("₱1,373.00 in January 2027, 3 expenses");
  await expect(row(page, "Lunch")).toContainText("January 15, 2027LunchFood₱1,260.50");
  await expect(row(page, "Cat food")).toContainText("Pets");
  // the total of the day is only next to its last expense
  await expect(row(page, "Cat food")).toContainText("Day total ₱1,373.00");
  await expect(row(page, "Jeep")).not.toContainText("Day total");

  // the tabs show one category, and a new expense gets that category
  await page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "Food" }).click();
  await expect(page).toHaveURL(/category=Food/);
  await expect(table(page)).not.toContainText("Jeep");
  await expect(page.getByLabel("Category, new expense")).toHaveValue("Food");

  await page.getByRole("link", { name: "Budget", exact: true }).click();
  await expect(row(page, "Pets")).toContainText("₱99.50");
  await expect(row(page, "Pets")).toContainText("No limit");
});

test("a click on a cell changes it, and leaving the row saves", async ({ page }) => {
  await page.goto("/expenses");
  await expect(async () => {
    await row(page, "Lunch").locator("[data-field=amount]").click();
    await expect(page.getByLabel("Amount in pesos, Lunch")).toBeFocused({ timeout: 300 });
  }).toPass();
  await page.getByLabel("Amount in pesos, Lunch").fill("1000");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(row(page, "Lunch")).toContainText("₱1,000.00");

  // Escape keeps the old value and gives the focus back
  await page.getByRole("button", { name: /^Edit Lunch/ }).press("Enter");
  await page.getByLabel("Expense, Lunch").fill("Dinner");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Edit Lunch/ })).toBeFocused();

  // a mistake keeps the row open
  await row(page, "Lunch").locator("[data-field=amount]").click();
  await page.getByLabel("Amount in pesos, Lunch").fill("abc");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Enter an amount other than 0." })).toBeVisible();
  await page.getByLabel("Amount in pesos, Lunch").fill("1000");

  // another category, with the mouse
  await page.getByLabel("Category, Lunch").click();
  await page.getByRole("option", { name: "Dating" }).click();
  await page.keyboard.press("Enter");
  await expect(row(page, "Lunch")).toContainText("Dating");
});

test("an expense in another month says where it went, and can be deleted and brought back", async ({ page }) => {
  await page.goto("/expenses");
  await page.getByLabel("Date, new expense").fill("2026-12-31");
  await add(page, "New Year snacks", "500", "food");
  await page.getByRole("link", { name: "See it in December 2026" }).click();
  await expect(page.getByRole("button", { name: "Date: December 2026" })).toBeVisible();
  await expect(row(page, "New Year snacks")).toContainText("December 31, 2026");
  await expect(page.getByLabel("Date, new expense")).toHaveValue("2026-12-31");

  await page.getByRole("button", { name: /^Edit New Year snacks/ }).click();
  await page.getByRole("button", { name: "Delete New Year snacks" }).click();
  await expect(status(page, "Deleted New Year snacks")).toBeVisible();
  await expect(table(page)).not.toContainText("New Year snacks");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "New Year snacks")).toContainText("₱500.00");

  // the search looks in all years
  await page.goto("/expenses");
  await page.getByRole("searchbox", { name: "Search all expenses" }).fill("snacks");
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toContainText("₱500.00 in all years for “snacks”, 1 expense");
  await page.getByRole("searchbox", { name: "Search all expenses" }).fill("100%");
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toContainText("No expense has this name.");
});

test("filters like in Notion: add, change, combine, delete, and keep for the next visit", async ({ page }) => {
  const count = (text: string) => expect(page.locator("main")).toContainText(text);
  const addFilter = (text: string) => async () => {
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByLabel("Filter by").fill(text, { timeout: 500 });
    await page.keyboard.press("Enter");
  };
  await page.goto("/expenses");
  await count("in January 2027, 3 expenses");

  // the month is a filter too
  await expect(addFilter("amo")).toPass();
  await page.getByLabel("Condition").selectOption(">");
  await page.getByLabel("Amount value").fill("50");
  await count("₱1,099.50 2 expenses");
  await expect(page.getByRole("group", { name: "Total" })).toContainText("2 expenses₱1,099.50");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Amount > ₱50.00" })).toBeFocused();
  await page.getByRole("button", { name: "Date: This month" }).click();
  await page.getByLabel("Period").selectOption("Another month or year");
  await page.getByLabel("Year").selectOption("2026");
  await page.getByLabel("Month", { exact: true }).selectOption("December");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Date: December 2026" })).toBeVisible();
  await expect(table(page)).toContainText("New Year snacks");
  await expect(table(page)).not.toContainText("Lunch");

  await addFilter("cat")();
  await page.getByRole("checkbox", { name: "Dating" }).check();
  await page.getByRole("checkbox", { name: "Pets" }).check();
  await count("No expenses match these filters.");
  await page.keyboard.press("Escape");
  await page.getByLabel("Which filters must match").selectOption("Match any");
  await count("₱1,599.50 3 expenses");

  // the next visit starts with the same filters
  await page.goto("/expenses");
  await expect(page.getByRole("button", { name: "Category: Dating +1" })).toBeVisible();
  await count("₱1,599.50 3 expenses");
  for (const name of ["Category: Dating +1", "Amount > ₱50.00", "Date: December 2026"]) {
    await expect(async () => {
      await page.getByRole("button", { name }).click({ timeout: 500 });
      await page.getByRole("button", { name: `Delete filter, ${name}` }).click({ timeout: 500 });
    }).toPass();
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
  await count("4 expenses");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.getByRole("button", { name: "Date: This month" })).toBeVisible();
  await count("3 expenses");
});

test("an open filter fits a small phone and passes the accessibility check", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 667 });
  await page.goto("/expenses?filter=date.in.2026-12&filter=category.is.1&filter=expense.contains.&filter=date.between.&match=any");
  const check = async (name: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBe(320);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`), name).toEqual([]);
    const low = await page.locator("main").locator("button, select, input:not([type=checkbox], [type=hidden])").evaluateAll((all) => all.filter((e) => e.checkVisibility() && (e as HTMLElement).offsetHeight < 44).map((e) => e.outerHTML));
    expect(low, name).toEqual([]);
    await page.keyboard.press("Escape");
  };
  for (const name of ["Date: December 2026", "Category: Food", "Expense", "Date", "Filter"]) {
    await expect(async () => {
      await page.getByRole("group", { name: "Filters" }).getByRole("button", { name, exact: true }).click({ timeout: 500 });
      await expect(page.getByRole("dialog", { name: /filter/i })).toBeVisible({ timeout: 500 });
    }).toPass();
    await check(name);
  }
});

test("a limit applies from its month on, and shows what is left", async ({ page }) => {
  const setLimit = async (name: string, amount: string) => {
    await page.getByRole("button", { name: new RegExp(`^(Change|Set a limit,) ${name}`) }).click();
    await page.getByLabel("Limit per month").fill(amount);
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Limit per month")).toBeHidden();
  };
  await page.goto("/expenses/budget");
  await setLimit("Dating", "5,000");
  await setLimit("Transportation", "10");
  await expect(row(page, "Dating")).toContainText("₱4,000.00");
  await expect(row(page, "Dating")).toContainText("Okay");
  await expect(row(page, "Transportation")).toContainText("-₱3.00");
  await expect(row(page, "Transportation")).toContainText("Over");
  const summary = page.getByRole("region", { name: "Summary" });
  await expect(summary).toContainText("₱1,112.50 spent");
  await expect(summary).toContainText("₱3,897.50 left of ₱5,010.00");
  await expect(summary).toContainText("About ₱229.00 a day for the 17 days left of this month");
  await expect(page.getByRole("region", { name: "Not used this month" })).toContainText("Food");

  // a change in July leaves the months before it alone
  await page.goto("/expenses/budget?month=2027-07");
  await expect(row(page, "Dating")).toContainText("₱5,000.00");
  await setLimit("Dating", "2000");
  await page.goto("/expenses/budget");
  await expect(row(page, "Dating")).toContainText("₱2,000.00 from Jul 2027");
  await page.goto("/expenses/budget?month=2026-12");
  // a category that is not used is in a closed list
  await page.getByText(/not used this month/).click();
  await expect(row(page, "Dating")).toContainText("No limit");
  // the month and the year are two lists
  await expect(page.getByLabel("Month", { exact: true })).toHaveValue("12");
  await page.getByLabel("Year").selectOption("2027");
  await expect(page).toHaveURL("/expenses/budget?month=2027-12");
  await expect(row(page, "Dating")).toContainText("₱2,000.00");
  await page.getByLabel("Month", { exact: true }).selectOption("January");
  await expect(page).toHaveURL("/expenses/budget?month=2027-01");
  await expect(row(page, "Dating")).toContainText("₱5,000.00");
  await page.goto("/expenses?category=Dating");
  await expect(page.getByRole("link", { name: "₱4,000.00 left of ₱5,000.00" })).toBeVisible();
});

test("add, rename, and delete a category", async ({ page }) => {
  await page.goto("/expenses/budget");
  const open = () => page.getByRole("button", { name: "Add a category" }).click();
  await open();
  await page.getByLabel("Category").fill("food");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "already a category with this name" })).toBeVisible();
  // the text stays after a mistake
  await expect(page.getByLabel("Category")).toHaveValue("food");
  await page.getByLabel("Category").fill("Car");
  await page.getByRole("button", { name: "Icon, Label" }).click();
  await page.getByRole("button", { name: "Bike", exact: true }).click();
  await page.getByLabel("Category").focus();
  await page.keyboard.press("Enter");
  await expect(row(page, "Car").first()).toBeVisible();
  await page.getByRole("button", { name: "Set a limit, Car" }).click();
  await page.getByLabel("Category").fill("Motorcycle");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Set a limit, Motorcycle" }).click();
  await expect(page.getByRole("button", { name: "Icon, Bike" })).toBeVisible();
  await page.getByRole("button", { name: "Delete Motorcycle" }).click();
  await expect(row(page, "Motorcycle")).toHaveCount(0);

  // a click on the icon of a row opens the icons at once, and Escape closes only them
  await page.getByRole("button", { name: "Change icon, Pets" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Icon, Label" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.setViewportSize({ width: 320, height: 667 });
  // the sidebar needs a moment to close
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Change icon, Pets" }).click();
  await expect(page.getByRole("button", { name: "Pets", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delete Pets" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "This category has expenses" })).toBeVisible();
});

test("a table with expenses fits a small phone, passes the accessibility check, and can be exported", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 667 });
  for (const path of ["/expenses", "/expenses?filter=date.in.2027&filter=category.is.1&sort=newest", "/expenses/budget"]) {
    await page.goto(path);
    if (path === "/expenses") await page.getByRole("button", { name: /^Edit Lunch/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`), path).toEqual([]);
  }
  await page.goto("/settings");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download expenses as CSV" }).click()]);
  expect(file.suggestedFilename()).toBe("yearline-expenses-2027-01-15.csv");
  const csv = readFileSync(await file.path(), "utf8");
  expect(csv).toContain("Date,Expense,Amount,Category\r\n2026-12-31,New Year snacks,500,Food\r\n");
  expect(csv).toContain("2027-01-15,Lunch,1000,Dating\r\n");
});

test("no column runs into the next one in a narrow window with the sidebar open", async ({ page }) => {
  for (const width of [1024, 1100, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [path, rows, wide] of [["/expenses", ".expense-row", 1], ["/income", ".expense-row", 1], ["/expenses/budget", ".budget-row", 3]] as const) {
      await page.goto(path);
      await expect(page.locator(rows).first()).toBeVisible();
      // the column for the expense, or for the bar of the budget, had no space left before
      const problems = await page.evaluate(([rows, wide]) => [...document.querySelectorAll<HTMLElement>(rows)].flatMap((row) => {
        const cells = ([...row.children] as HTMLElement[]).filter((e) => e.checkVisibility());
        return [...(cells[wide]?.offsetWidth < 90 ? [`${cells[wide].offsetWidth} px wide: ${cells[wide].textContent}`] : []), ...cells.filter((e) => e.scrollWidth > e.offsetWidth).map((e) => `too wide: ${e.textContent}`)];
      }), [rows, wide] as const);
      expect(problems, `${path} at ${width} px`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});

test("a goal in pesos adds up the expenses of a category", async ({ page }) => {
  await page.goto("/expenses");
  await page.getByLabel("Expense, new expense").fill("Index fund");
  await page.keyboard.press("Tab");
  await page.keyboard.type("1500");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Travel");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Expense, new expense")).toHaveValue("");
  await page.goto("/goals/new");
  await page.getByLabel("Title").fill("Put money aside for trips");
  await page.getByText("Finance", { exact: true }).click();
  await page.getByLabel("Target", { exact: true }).fill("2000");
  await page.getByLabel("Unit").fill("PHP");
  const source = page.getByLabel("Counts from");
  await source.selectOption({ label: "Pork" });
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The Food log counts days" })).toBeVisible();
  await source.selectOption({ label: "Travel" });
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("1,500 of 2,000 PHP this month");
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("Expenses, Travel");
});
