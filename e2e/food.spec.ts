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
  await page.getByRole("button", { name: "Log food" }).click();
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
  // own words go in their category, and a word that is already there is ticked
  await list.getByRole("button", { name: "Add to Drink" }).click();
  await page.keyboard.type("chia seeds, tofu");
  await page.keyboard.press("Enter");
  await expect(list.getByRole("group", { name: "Drink" }).getByLabel("Chia seeds")).toBeChecked();
  await expect(list.getByLabel("Tofu")).toBeChecked();
  await list.getByLabel("Tofu").uncheck();
  // typing the word in another category moves it, and Done adds what is still typed
  await list.getByRole("button", { name: "Add to Protein" }).click();
  await page.keyboard.type("chia seeds");
  await list.getByLabel("Note, optional").fill("from the market");
  await list.getByRole("button", { name: "Done" }).click();
  await expect(list).toHaveCount(0);
  await page.getByRole("button", { name: /Change what is in it, Dalandan/ }).click();
  await expect(list.getByRole("group", { name: "Protein" }).getByLabel("Chia seeds")).toBeChecked();
  await expect(list.getByLabel("Chia seeds")).toHaveCount(1);
  await page.keyboard.press("Escape");
  // leaving the row saves it
  await page.getByRole("heading", { level: 1 }).click();
  await expect(row(page, "Dalandan")).toContainText("from the market");
  await expect(row(page, "Dalandan")).toContainText("Fruit Yogurt Chia seeds");
  // earlier dishes are not suggested
  await expect(page.locator("datalist")).toHaveCount(0);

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
  await expect(page.locator("main")).toContainText("No food has this name.");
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

test("the oldest day is first and the empty row last, until the order is turned around", async ({ page }) => {
  await page.goto("/food");
  await page.getByLabel("Date, new entry").fill("2027-01-10");
  await add(page, "Lunch", "Tinola");
  const list = page.getByRole("list", { name: "Food log" }).getByRole("listitem");
  await expect(list.first()).toContainText("Tinola");
  await expect(list.last().getByLabel("Dish, new entry")).toBeVisible();
  await page.getByRole("link", { name: "Date, oldest first" }).click();
  await expect(page.getByRole("link", { name: "Date, newest first" })).toBeVisible();
  await expect(list.first().getByLabel("Dish, new entry")).toBeVisible();
  await expect(list.last()).toContainText("Tinola");
});

test("filters for any column, kept for the next visit", async ({ page }) => {
  const filters = page.getByRole("group", { name: "Filters" });
  await page.goto("/food");
  await expect(filters.getByRole("button", { name: "Date: This month" })).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByLabel("Filter by").fill("what", { timeout: 500 });
  }).toPass();
  await page.keyboard.press("Enter");
  const popup = page.getByRole("dialog", { name: "What is in it filter" });
  await popup.getByLabel("Pork", { exact: true }).check();
  // the page has no title for a moment while the filter is applied
  await expect(page.locator("main")).toContainText("1 entry on 1 day");
  await expect(page).toHaveTitle(/Food/);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(filters.getByRole("button", { name: "Has Pork" })).toBeVisible();
  await expect(page.locator("main")).toContainText("1 entry on 1 day");
  await expect(row(page, "Tinola")).toHaveCount(0);
  // own words are in the filter too
  await page.goto("/food?filter=items.is.Protein:+Chia+seeds");
  await expect(row(page, "Dalandan")).toContainText("Chia seeds");
  await page.getByRole("button", { name: "Has Chia seeds" }).click();
  await expect(popup.getByRole("group", { name: "Protein" }).getByLabel("Chia seeds")).toBeChecked();
  await popup.getByRole("checkbox", { name: "Chia seeds" }).uncheck();
  await popup.getByLabel("Pork", { exact: true }).check();
  await page.keyboard.press("Escape");
  await expect(page.locator("main")).toContainText("1 entry on 1 day");
  await expect(row(page, "Pork adobo")).toBeVisible();
  // a hidden entry says where it is
  await add(page, "Snack", "Banana cue");
  await expect(status(page, "Banana cue").getByRole("link", { name: "See it in January 2027" })).toBeVisible();

  await page.goto("/food/progress");
  await page.goto("/food");
  await expect(filters.getByRole("button", { name: "Has Pork" })).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(row(page, "Tinola")).toBeVisible();
  await expect(row(page, "Banana cue")).toBeVisible();
});

test("the progress has a view for a month", async ({ page }) => {
  await page.goto("/food/progress");
  await page.getByRole("link", { name: "Month", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Month" })).toHaveValue("01");
  const focus = page.getByRole("region", { name: "Focus" }).getByRole("listitem").filter({ hasText: "Vegetables" });
  // the week of January 4 has one lunch without a vegetable, and this week is not finished
  await expect(focus).toContainText("Week of Jan 4: 0Week of Jan 11: 1");
  await expect(page.getByRole("region", { name: "Last months" })).toContainText("Chicken or egg");
  await page.getByRole("combobox", { name: "Month" }).selectOption("March");
  await expect(page.locator("main")).toContainText("No week of March 2027 is finished yet.");
  await page.getByRole("link", { name: "This month" }).click();
  await page.getByRole("link", { name: "Week of Jan 4" }).click();
  await expect(page.locator("main")).toContainText("Jan 4 to Jan 10, 2027");
});

test("move a habit to Focus, and add and delete an own habit", async ({ page }) => {
  const group = (name: string) => page.getByRole("region", { name }).getByRole("listitem");
  const thisWeek = page.getByRole("region", { name: "This week" });
  await page.goto("/food/progress");
  await expect(async () => {
    await page.getByRole("button", { name: "Options, Pork, in Other habits" }).click();
    await page.getByRole("button", { name: "Move to Focus" }).click({ timeout: 500 });
  }).toPass();
  await expect(group("Focus").filter({ hasText: "Pork" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Options, Pork, in Focus" })).toBeFocused();
  // the Food log shows it only with a target
  await page.goto("/food");
  await expect(thisWeek).not.toContainText("Pork");
  await page.goto("/food/progress");
  await expect(async () => {
    await page.getByRole("button", { name: /^Change target, Pork/ }).click();
    await page.getByLabel(/^Target per week, Pork/).fill("3", { timeout: 500 });
  }).toPass();
  await page.keyboard.press("Enter");
  await expect(group("Focus").filter({ hasText: "Pork" })).toContainText("at most 3 meals");
  await page.goto("/food");
  await expect(thisWeek).toContainText(/Pork .* of at most 3 meals this week/);

  await page.goto("/food/progress");
  await expect(async () => {
    await page.getByRole("button", { name: "Add a habit to Focus" }).click();
    await expect(page.getByLabel("What to count")).toBeFocused({ timeout: 500 });
  }).toPass();
  await page.getByLabel("What to count").selectOption("Sweets");
  await expect(page.getByLabel("At least or at most")).toHaveValue("at most");
  await page.getByLabel("Number", { exact: true }).fill("2");
  await page.getByLabel("Name, optional").fill("pork");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("form", { name: "New habit in Focus" })).toContainText("There is already a habit with the name pork.");
  await page.getByLabel("Name, optional").fill("");
  await page.getByLabel("Name, optional").press("Enter");
  await expect(group("Focus").filter({ hasText: "Sweets" })).toContainText("at most 2 days");
  await page.goto("/food");
  await expect(thisWeek).toContainText("of at most 2 days this week");

  // an own habit can be deleted, a ready one can only be moved
  await page.goto("/food/progress?month=2027-01");
  await expect(async () => {
    await page.getByRole("button", { name: "Options, Sweets, in Focus" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click({ timeout: 500 });
  }).toPass();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("button", { name: "Delete habit" }).click();
  await expect(group("Focus").filter({ hasText: "Sweets" })).toHaveCount(0);
  await page.getByRole("button", { name: "Options, Pork, in Focus" }).click();
  await expect(page.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Move to Other habits" }).click();
  await expect(group("Other habits").filter({ hasText: "Pork" })).toBeVisible();
});

test("the form for a habit fits on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/food/progress");
  const form = page.getByRole("form", { name: "New habit in Focus" });
  await expect(async () => {
    await page.getByRole("button", { name: "Add a habit to Focus" }).click();
    await expect(form).toBeVisible({ timeout: 500 });
  }).toPass();
  expect(await form.evaluate((e) => [...e.querySelectorAll("input, select, button")].filter((field) => field.getBoundingClientRect().right > e.getBoundingClientRect().right - 8).length)).toBe(0);
});

test("the food tables fit in narrow windows and on phones", async ({ page }) => {
  for (const width of [320, 375, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/food", "/food/progress", "/food/progress?month=2027-01"]) {
      await page.goto(path);
      const wide = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".food-row > *, .habit-row > *, .weeks-row > *, .month-row > *")].filter((e) => e.checkVisibility() && e.offsetWidth > 1 && e.scrollWidth > e.offsetWidth + 1).map((e) => e.textContent));
      expect(await wide(), `${path} at ${width} px`).toEqual([]);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});

test("typing an own word in another category moves it in all entries", async ({ page }) => {
  await page.goto("/food?filter=date.in.2026-06");
  const list = page.getByRole("dialog", { name: "What is in it" });
  for (const [dish, group] of [["Trail mix", "Carbs"], ["Granola bar", "Limit"]]) {
    await page.getByLabel("Date, new entry").fill("2026-06-01");
    await page.getByLabel("Meal, new entry").selectOption("Snack");
    await page.getByLabel("Dish, new entry").fill(dish);
    await page.getByRole("button", { name: /Change what is in it, new entry/ }).click();
    await list.getByRole("button", { name: `Add to ${group}` }).click();
    await page.keyboard.type("cacao nibs");
    await list.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(status(page, `Added ${dish}`)).toBeVisible();
    await expect(row(page, dish)).toContainText("Cacao nibs");
  }
  await page.getByRole("button", { name: /^Edit Trail mix/ }).click();
  await page.getByRole("button", { name: /Change what is in it, Trail mix/ }).click();
  await expect(list.getByRole("group", { name: "Limit" }).getByLabel("Cacao nibs")).toBeChecked();
  await expect(list.getByLabel("Cacao nibs")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  for (const dish of ["Trail mix", "Granola bar"]) {
    await page.getByRole("button", { name: new RegExp(`^Edit ${dish}`) }).click();
    await page.getByRole("button", { name: `Delete ${dish}` }).click();
    await expect(row(page, dish)).toHaveCount(0);
  }
});

test("add a meal, and remove a word from the list", async ({ page }) => {
  await page.goto("/food");
  const meal = page.getByLabel("Meal, new entry");
  const typed = page.getByLabel("New meal, new entry");
  // leaving the new meal empty keeps the old one
  await expect(async () => {
    await meal.selectOption("Lunch");
    await meal.selectOption("+ Add a meal");
    await expect(typed).toBeFocused({ timeout: 300 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(meal).toHaveValue("Lunch");
  await meal.selectOption("+ Add a meal");
  await typed.fill("brunch");
  await page.getByLabel("Dish, new entry").fill("Tofu with beef");
  await page.getByLabel("Dish, new entry").press("Enter");
  await expect(status(page, "Added Tofu with beef")).toBeVisible();
  await expect(row(page, "Tofu with beef").locator("[data-field=meal]")).toHaveText("Brunch");
  await add(page, "Brunch", "Bread");

  // a removed word is not offered or guessed, and the earlier entry keeps it
  const items = page.getByRole("button", { name: /Change what is in it, new entry/ });
  const list = page.getByRole("dialog", { name: "What is in it" });
  await page.getByLabel("Dish, new entry").fill("Beef with egg");
  await items.click();
  await list.getByRole("button", { name: "Remove from list" }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await list.getByRole("button", { name: "Remove Beef" }).click();
  await expect(list.getByRole("status")).toContainText("Removed Beef. Earlier entries keep it.");
  await expect(list.getByRole("button", { name: "Undo" })).toBeFocused();
  await list.getByRole("button", { name: "Remove Chia seeds" }).click();
  await expect(list.getByRole("status")).toContainText("Removed Chia seeds");
  await page.keyboard.press("Enter");
  await expect(list.getByRole("button", { name: "Remove Chia seeds" })).toBeVisible();
  await list.getByRole("button", { name: "Back to the list" }).click();
  await expect(list.getByLabel("Beef")).toHaveCount(0);
  await expect(list.getByLabel("Egg", { exact: true })).toBeChecked();
  await list.getByRole("button", { name: "Done" }).click();
  await expect(items).not.toContainText("Beef");
  await page.reload();
  await expect(row(page, "Tofu with beef")).toContainText("Tofu");
  await expect(row(page, "Tofu with beef").getByText("Beef", { exact: true })).toBeVisible();

  // an own meal is in the filter, and typing a removed word brings it back
  await page.goto("/food?filter=meal.is.Brunch");
  await expect(page.locator("main")).toContainText("2 entries on 1 day");
  await page.getByRole("button", { name: "Meal: Brunch" }).click();
  await expect(page.getByRole("dialog", { name: "Meal filter" }).getByRole("checkbox", { name: "Brunch" })).toBeChecked();
  await page.keyboard.press("Escape");
  await items.click();
  await list.getByRole("button", { name: "Add to Protein" }).click();
  await page.keyboard.type("beef");
  await page.keyboard.press("Enter");
  await expect(list.getByLabel("Beef")).toBeChecked();
  await list.getByRole("button", { name: "Done" }).click();
  await page.reload();
  await items.click();
  await expect(list.getByLabel("Beef")).toBeVisible();
});

test("the first week of the year starts on January 1 and has no targets", async ({ page }) => {
  await page.goto("/food");
  await page.getByLabel("Date, new entry").fill("2027-01-02");
  await add(page, "Fruits", "Papaya");
  await page.goto("/food/progress?week=2027-01-02");
  await expect(page.locator("main")).toContainText("Jan 1 to Jan 3, 2027");
  await expect(page.locator("main")).toContainText("Logged on 1 of 3 days");
  await expect(page.locator("main")).toContainText("A short week, because the year starts on January 1. It has no targets.");
  await expect(page.getByRole("region", { name: "Focus" }).getByRole("listitem").filter({ hasText: "Vegetables" })).toContainText("0 days");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("link", { name: "Week after" }).click();
  await expect(page.locator("main")).toContainText("Jan 4 to Jan 10, 2027");
});

test("a goal connected to the Food log counts by itself", async ({ page }) => {
  await page.goto("/goals/13");
  await expect(page.getByRole("region", { name: "Progress" })).toContainText("0 of 208 days this year");
  await page.getByRole("link", { name: "Connect" }).click();
  await page.getByLabel("Counts from").selectOption({ label: "Fruit" });
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("button", { name: "Save goal" }).click();
  // the fruits of the other tests count too, and January 1 to 3 is a short week
  const progress = page.getByRole("region", { name: "Progress" });
  await expect(progress).toContainText("2 of 208 days this year");
  await expect(progress).toContainText("Food log, Fruit");
  const logs = page.getByRole("region", { name: "Logs", exact: true });
  await expect(logs).toContainText("Jan 1 to Jan 3");
  await expect(logs.getByRole("listitem").filter({ hasText: "Papaya" }).last()).toContainText("Sat, Jan 2");
  await expect(logs.getByRole("button")).toHaveCount(0);
  // the page has no title for a moment after saving
  await expect(page).toHaveTitle(/fruit/);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);

  // two fruits on one day are one day
  await progress.getByRole("link", { name: "Log food" }).click();
  await page.getByLabel("Date, new entry").fill("2027-01-14");
  await add(page, "Fruits", "Mango");
  await add(page, "Snack", "Banana");
  await page.goto("/");
  const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Eat at least one type of fruit" }) });
  await expect(row).toContainText("2 of 4 days");
  await expect(row.getByRole("link", { name: "Log food" })).toBeVisible();
  await page.goto("/goals/13?q=1");
  await expect(progress).toContainText("3 of 208 days this year");
  await logs.getByRole("link", { name: "Food log, Thu, Jan 14" }).click();
  await expect(page.locator("main")).toContainText("2 entries on 1 day");
});
