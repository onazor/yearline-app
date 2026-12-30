import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const row = (page: Page, text: string) => page.getByRole("list", { name: "Food log" }).getByRole("listitem").filter({ hasText: text });
const status = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

async function add(page: Page, meal: string, dish: string, rice = "") {
  await page.getByLabel("Meal, new entry").selectOption(meal);
  await page.getByLabel("Dish, new entry").fill(dish);
  if (rice) await page.getByLabel("Cups of rice, new entry").fill(rice);
  await page.getByLabel("Dish, new entry").press("Enter");
  await expect(status(page, `Added ${dish}`)).toBeVisible();
}

test("log food, and the app fills in what is in it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Food log" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Food");
  await expect(page.locator("main")).toContainText("Nothing is logged in January 2027 yet.");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByLabel("Dish, new entry")).toBeFocused();
  await expect(page.getByLabel("Meal, new entry")).toHaveValue("Breakfast");

  // a meal without a vegetable asks for one, and the answer makes it balanced
  await page.getByLabel("Meal, new entry").selectOption("Lunch");
  await page.getByLabel("Dish, new entry").fill("Pork adobo");
  await page.getByLabel("Cups of rice, new entry").fill("1.5");
  await page.getByLabel("It had a vegetable").click();
  await expect(page.getByLabel("It had a vegetable")).toHaveCount(0);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(status(page, "Added Pork adobo")).toBeVisible();
  await expect(page.getByLabel("Dish, new entry")).toBeFocused();
  await expect(row(page, "Pork adobo")).toContainText(/Balanced .*Vegetables Pork/);
  await expect(row(page, "Pork adobo")).toContainText("1.5");

  await add(page, "Drink", "Coffee with 2 tsps sugar");
  await expect(row(page, "Coffee with")).toContainText("Sugary drink Coffee");
  await add(page, "Fruits", "Dalandan");
  await expect(row(page, "Dalandan")).toContainText("Fruit");

  // the same dish keeps what was ticked by hand the last time
  await page.getByLabel("Dish, new entry").fill("pork adobo");
  await expect(page.getByLabel("Cups of rice, new entry")).toHaveValue("1.5");
  await expect(page.getByRole("button", { name: /Change what is in it, new entry/ })).toContainText("Vegetables Pork");
});

test("change, delete, and find food", async ({ page }) => {
  await page.goto("/food");
  await expect(async () => {
    await row(page, "Dalandan").locator("[data-field=meal]").click();
    await expect(page.getByLabel("Meal, Dalandan")).toBeFocused({ timeout: 300 });
  }).toPass();
  await page.getByRole("button", { name: /Change what is in it, Dalandan/ }).click();
  const list = page.getByRole("dialog", { name: "What is in it" });
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await list.getByLabel("Yogurt").check();
  await list.getByLabel("Note, optional").fill("from the market");
  await list.getByRole("button", { name: "Done" }).click();
  await expect(list).toHaveCount(0);
  // leaving the row saves it
  await page.getByRole("heading", { level: 1 }).click();
  await expect(row(page, "Dalandan")).toContainText("from the market");
  await expect(row(page, "Dalandan")).toContainText("Fruit Yogurt");

  await page.getByRole("button", { name: /^Edit Dalandan/ }).press("Enter");
  await page.getByRole("button", { name: "Delete Dalandan" }).click();
  await expect(row(page, "Dalandan")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Dalandan")).toContainText("from the market");

  await page.getByRole("searchbox", { name: "Search all food" }).fill("sugary");
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toContainText("1 entry on 1 day in all years");
  await expect(row(page, "Coffee with")).toBeVisible();
  await page.goto("/food?q=100%25");
  await expect(page.locator("main")).toContainText("0 entries");
});

test("set a weekly target and see the progress", async ({ page }) => {
  await page.goto("/food/progress");
  await expect(page.locator("main")).toContainText("Jan 11 to Jan 17, 2027");
  const habit = (name: string) => page.getByRole("region", { name: "Focus" }).getByRole("listitem").filter({ hasText: name });
  for (const [name, amount, result] of [["Vegetables", "4", "3 to go"], ["Sugary drinks", "1", "At the limit"]]) {
    await expect(async () => {
      await page.getByRole("button", { name: new RegExp(`^Change target, ${name}`) }).click();
      await expect(page.getByLabel(new RegExp(`^Target per week, ${name}`))).toBeFocused({ timeout: 300 });
    }).toPass();
    await page.getByLabel(new RegExp(`^Target per week, ${name}`)).fill(amount);
    await page.keyboard.press("Enter");
    await expect(habit(name)).toContainText(result);
  }
  await expect(habit("Vegetables")).toContainText("at least 4 days");
  await page.goto("/food");
  await expect(page.getByRole("region", { name: "This week" })).toContainText("Vegetables 3 to go 1 of 4 days this week");
});

test("the meal plan is saved and offered in the food log", async ({ page }) => {
  await page.goto("/food/plan");
  const field = page.getByLabel("Breakfast, Friday");
  await expect(async () => {
    await field.fill("Eggs, rice, cucumber");
    await field.press("Enter");
    await page.reload();
    await expect(field).toHaveValue("Eggs, rice, cucumber", { timeout: 500 });
  }).toPass();
  await expect(page.getByRole("region", { name: "If you follow this plan" })).toContainText("Vegetables1 day");
  await page.goto("/food");
  await expect(page.locator("main")).toContainText("Planned: Eggs, rice, cucumber");
  await page.getByRole("button", { name: "Use it" }).click();
  await expect(page.getByLabel("Dish, new entry")).toHaveValue("Eggs, rice, cucumber");
  await page.keyboard.press("Enter");
  await expect(row(page, "Eggs, rice, cucumber")).toContainText("Egg");
});

test("the food tables fit in narrow windows and on phones", async ({ page }) => {
  for (const width of [320, 375, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/food", "/food/progress", "/food/plan"]) {
      await page.goto(path);
      const wide = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".food-row > *, .habit-row > *, .weeks-row > *, .plan-row > *")].filter((e) => e.checkVisibility() && e.offsetWidth > 1 && e.scrollWidth > e.offsetWidth + 1).map((e) => e.textContent));
      expect(await wide(), `${path} at ${width} px`).toEqual([]);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});
