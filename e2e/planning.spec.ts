import { expect, test, type Page } from "@playwright/test";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("create a repeating goal, change its target, pause it, resume it, and delete it", async ({ page }) => {
  await page.goto("/2027");
  await page.getByRole("link", { name: "New goal" }).click();
  await page.getByLabel("Title").fill("Swim");
  await page.getByRole("radio", { name: "Health" }).check();
  await page.getByLabel("Unit").fill("swims");
  await page.getByLabel("Target", { exact: true }).fill("12");
  await expect(page.locator("form")).toContainText("This adds up to 144 swims in 2027.");
  await page.getByLabel("Starting from").selectOption("2027-07-01");
  await expect(page.locator("form")).toContainText("This adds up to 72 swims in 2027.");
  // a target for the whole year does not ask for a start
  await page.getByLabel("For each").selectOption("year");
  await expect(page.locator("form")).toContainText("Your target is 12 swims in 2027.");
  await expect(page.getByLabel("Starting from")).toHaveCount(0);
  await page.getByLabel("For each").selectOption("month");
  await page.getByLabel("Starting from").selectOption("2027-01-01");
  await expect(page.getByLabel("Starting from")).toHaveValue("2027-01-01");
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(heading(page)).toHaveText("Swim");
  await expect(region(page, "Progress")).toContainText("0 of 144 swims this year");

  await page.getByText("12 swims per month").first().click();
  await page.getByLabel("How many swims?").fill("8");
  await page.getByLabel("Starting from").selectOption("2027-04-01");
  await page.getByRole("button", { name: "Save target" }).click();
  await expect(region(page, "Progress")).toContainText("0 of 108 swims this year");
  await page.getByRole("button", { name: /Delete target, 8 swims/ }).click();
  await expect(region(page, "Progress")).toContainText("0 of 144 swims this year");

  for (const [status, total] of [["paused", "0 of 12 swims this year"], ["active", "0 of 144 swims this year"]]) {
    await page.getByRole("link", { name: "Edit goal" }).click();
    await page.getByRole("radio", { name: status }).check();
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

test("change a weekly target from this week on, or for the whole year", async ({ page }) => {
  await page.goto("/goals/12");
  const progress = region(page, "Progress");
  await page.getByText("7 days per week").first().click();
  const start = page.getByLabel("Starting from");
  await expect(start.locator("option")).toHaveText(["This week", "Next week", "Start of Q2", "Start of Q3", "Start of Q4", "The whole year"]);
  await expect(page.getByLabel("How many days?")).toHaveValue("7");

  // January 11 is the Monday of this week, so the first week keeps 7 days
  await page.getByLabel("How many days?").fill("3");
  await expect(progress).toContainText("Each week before that keeps its old target.");
  await page.getByRole("button", { name: "Save target" }).click();
  await expect(progress).toContainText("of 160 days this year");
  await expect(progress).toContainText("3 days per week, from Jan 11, 2027");

  await start.selectOption("The whole year");
  await expect(progress).toContainText("This also changes the weeks that have passed.");
  await page.getByRole("button", { name: "Save target" }).click();
  await expect(progress).toContainText("of 156 days this year");
  await expect(progress).not.toContainText("from Jan");

  await page.getByLabel("How many days?").fill("7");
  await page.getByRole("button", { name: "Save target" }).click();
  await expect(progress).toContainText("of 364 days this year");
});

test("choose how many books to read in the year", async ({ page }) => {
  await page.goto("/goals/4");
  await page.getByText("12 books per year, 1 per month").click();
  const field = page.getByLabel("How many books in 2027?");
  const setTotal = async (total: string) => { await field.fill(total); await page.getByRole("button", { name: "Save target" }).click(); };
  await expect(field).toHaveValue("12");
  await setTotal("6.5");
  await expect(page.getByRole("alert").filter({ hasText: "Enter a whole number, such as 6." })).toBeVisible();

  await setTotal("6");
  await expect(region(page, "Progress")).toContainText("0 of 6 books this year");
  await setTotal("7");
  await expect(region(page, "Progress")).toContainText("0 of 7 books this year");
  await expect(region(page, "Progress")).toContainText("7 books not planned yet");

  // the quarters count the books that are planned for them
  await expect(region(page, "Q2")).toContainText("None planned");
  await region(page, "Q2").getByRole("button", { name: "Add book in Q2" }).click();
  await page.getByLabel("New book in Q2").fill("A Book to Move");
  await page.getByLabel("New book in Q2").press("Enter");
  await expect(region(page, "Q2")).toContainText("0 of 1 book");
  await expect(region(page, "Progress")).toContainText("6 books not planned yet");
  await page.getByLabel("Planned quarter, A Book to Move").selectOption("3");
  await expect(region(page, "Q2")).toContainText("None planned");
  await expect(region(page, "Q3")).toContainText("0 of 1 book");
  await page.goto("/2027");
  const row = page.getByRole("listitem").filter({ hasText: "Read one book each month" });
  await expect(row).toContainText("6 not planned");
  await expect(row.getByRole("link", { name: "Q3 Target 1", exact: true })).toBeVisible();
  await page.goto("/2027/q2");
  await expect(region(page, "Not planned yet")).toContainText("Read one book each month");
  await page.goto("/");
  await expect(page.getByRole("listitem").filter({ hasText: "Read one book each month" })).toContainText("0 of 7 books this year");

  await page.goto("/goals/4");
  await page.getByText("7 books per year").click();
  await setTotal("12");
  await page.getByRole("button", { name: "Edit book, A Book to Move" }).click();
  await page.getByRole("button", { name: "Drop book" }).click();
  await expect(region(page, "Progress")).toContainText("0 of 12 books this year, 0 of 12 months met");
});

test("finish a goal by Q2, before the end of the year", async ({ page }) => {
  await page.goto("/goals/20");
  const steps = region(page, "Steps");
  await expect(page.getByLabel("Finish by").getByRole("option", { selected: true })).toHaveText("Q4, by December 31");
  await page.getByLabel("Finish by").selectOption("2");
  const quarters = steps.getByRole("combobox").first();
  await expect(quarters.getByRole("option")).toHaveText(["Not planned", "Q1", "Q2"]);
  await page.goto("/2027");
  await expect(page.getByRole("listitem").filter({ hasText: "Buy a Fujifilm X-M5" })).toContainText("Finish by Q2");

  await page.goto("/goals/20");
  const boxes = steps.getByRole("checkbox");
  const total = await boxes.count();
  for (let i = 0; i < total; i++) { await boxes.nth(i).click(); await expect(boxes.nth(i)).toBeChecked(); await expect(steps).toContainText("Done Fri, Jan 15"); }
  await expect(region(page, "Progress")).toContainText("Finished in Q1, Jan 15, 2027");
  for (let i = 0; i < total; i++) { await boxes.nth(i).click(); await expect(boxes.nth(i)).not.toBeChecked(); }
  await expect(region(page, "Progress")).toContainText("On track");
  await page.getByLabel("Finish by").selectOption("");
  await expect(quarters.getByRole("option")).toHaveCount(5);
});

test("create a steps goal, and keep a goal that has logs", async ({ page }) => {
  await page.goto("/goals/new?year=2027");
  await page.getByLabel("Title").fill("Learn to cook");
  await page.getByRole("radio", { name: "Learning" }).check();
  await page.getByRole("radio", { name: /^Finish steps/ }).check();
  await expect(page.getByRole("radio", { name: "Q4" })).toBeChecked();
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

test("ticking a hike logs it in its quarter, and deleting the log opens it again", async ({ page }) => {
  await page.goto("/goals/15");
  await expect(region(page, "No quarter yet")).toContainText("Mt. Ulap");
  await page.getByLabel("Planned quarter, Mt. Ulap").selectOption("1");
  const first = region(page, "Q1");
  await first.getByRole("checkbox", { name: "Mt. Ulap" }).click();
  await expect(first.getByRole("checkbox", { name: "Mt. Ulap" })).toBeChecked();
  await expect(first).toContainText("Fri, Jan 15");
  await expect(region(page, "Progress")).toContainText("1 of 2 hikes this quarter");
  await first.getByRole("button", { name: /Delete log/ }).click();
  await expect(first.getByRole("checkbox", { name: "Mt. Ulap" })).toBeEnabled();
  await expect(region(page, "Progress")).toContainText("0 of 2 hikes this quarter");
  await page.getByLabel("Planned quarter, Mt. Ulap").selectOption("");
  await expect(region(page, "No quarter yet")).toContainText("Mt. Ulap");
});

test("an article keeps its link when it is ticked", async ({ page }) => {
  await page.goto("/goals/2");
  const first = region(page, "Q1");
  await first.getByRole("button", { name: "Add article in Q1" }).click();
  await page.getByLabel("New article in Q1").fill("Attention Is All You Need");
  await page.getByLabel("Link, optional").fill("https://arxiv.org/abs/1706.03762");
  await page.getByLabel("Link, optional").press("Enter");
  const link = first.getByRole("link", { name: /arxiv.org \(external\).*Attention Is All You Need/ });
  await expect(link).toHaveAttribute("href", "https://arxiv.org/abs/1706.03762");
  await expect(page.getByLabel("Link, optional")).toHaveValue("");
  await page.getByRole("button", { name: "Close" }).click();

  // the picture and description come from the link
  await expect(first.locator("img")).toBeVisible();
  await expect(first).toContainText("A made-up description.");
  await first.getByRole("button", { name: "Show more, Attention Is All You Need" }).click();
  await expect(first.getByRole("button", { name: "Show less, Attention Is All You Need" })).toBeVisible();

  await page.getByRole("button", { name: "Edit article, Attention Is All You Need" }).click();
  await page.getByLabel("Link, optional").fill("https://arxiv.org/abs/1706.03762v7");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(link).toHaveAttribute("href", "https://arxiv.org/abs/1706.03762v7");

  await first.getByRole("checkbox", { name: "Attention Is All You Need" }).click();
  await expect(first.getByRole("checkbox", { name: "Attention Is All You Need" })).toBeChecked();
  await expect(first.locator("img")).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://arxiv.org/abs/1706.03762v7");
  await first.getByRole("checkbox", { name: "Attention Is All You Need" }).click();
  await expect(first.getByRole("checkbox", { name: "Attention Is All You Need" })).not.toBeChecked();
  await expect(first).toContainText("0 of 1 article");
  await expect(link).toHaveAttribute("href", "https://arxiv.org/abs/1706.03762v7");
  await page.getByRole("button", { name: "Edit article, Attention Is All You Need" }).click();
  await page.getByRole("button", { name: "Drop article" }).click();
  await expect(first.getByRole("checkbox")).toHaveCount(0);
});

test("a restaurant has a location, and a review after the visit", async ({ page }) => {
  await page.goto("/goals/17");
  const first = region(page, "Q1");
  await first.getByRole("button", { name: "Add restaurant in Q1" }).click();
  await page.getByLabel("New restaurant in Q1").fill("Ramen House");
  await page.getByLabel("Location, optional").fill("Pasig");
  await page.getByLabel("Location, optional").press("Enter");
  await expect(first.getByRole("link", { name: /Pasig \(map\)/ })).toHaveAttribute("href", "https://www.google.com/maps/search/?api=1&query=Ramen%20House%2C%20Pasig");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Edit restaurant, Ramen House" }).click();
  await page.getByLabel("Location, optional").fill("Kapitolyo, Pasig");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(first).toContainText("Kapitolyo, Pasig (map)");

  const box = first.getByRole("checkbox", { name: "Ramen House" });
  await box.click();
  await expect(box).toBeChecked();
  await first.getByRole("button", { name: "Write a review, Ramen House" }).click();
  await expect(page.getByLabel("Review, optional")).toBeFocused();
  await expect(page.getByLabel("Location, optional")).toHaveValue("Kapitolyo, Pasig");
  await page.getByLabel("Review, optional").fill("Rich broth.\nThe gyoza was cold.");
  await first.getByRole("button", { name: "Save", exact: true }).click();
  await expect(first).toContainText("The gyoza was cold.");

  // unticking keeps the review for the next time it is ticked
  await box.click();
  await expect(box).not.toBeChecked();
  await expect(first).toContainText("Kapitolyo, Pasig (map)");
  await box.click();
  await expect(first).toContainText("Rich broth.");

  // Home can log one that is not on the list, and editing it there keeps its details
  await page.goto("/");
  await page.getByRole("button", { name: "+1, Try a new restaurant with my girlfriend" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Taco Stand");
  await page.getByLabel("Location, optional").fill("Makati");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const latest = region(page, "Latest logs");
  await expect(latest).toContainText("Taco Stand");
  await latest.getByRole("button", { name: /^Edit log, Try a new restaurant/ }).first().click();
  await expect(latest.getByLabel("Location, optional")).toHaveValue("Makati");
  await latest.getByRole("button", { name: "Close" }).click();

  await page.goto("/goals/17");
  await expect(first).toContainText("2 of 1 restaurant, achieved");
  for (const name of ["Taco Stand", "Ramen House"]) {
    await first.getByRole("checkbox", { name }).click();
    await page.getByRole("button", { name: `Edit restaurant, ${name}` }).click();
    await page.getByRole("button", { name: "Drop restaurant" }).click();
    await expect(first.getByRole("checkbox", { name })).toHaveCount(0);
  }
});

test("unticking keeps a title that was only logged, and never loses a note", async ({ page }) => {
  await page.goto("/goals/2");
  const first = region(page, "Q1");
  await page.getByRole("button", { name: /^Details/ }).click();
  await page.getByLabel("Note, optional").fill("Random Forests");
  await page.getByRole("button", { name: "Save log" }).click();
  const box = first.getByRole("checkbox", { name: "Random Forests" });
  await box.click();
  await expect(first).toContainText("0 of 1 article");
  await expect(box).not.toBeChecked();

  await box.click();
  await expect(box).toBeChecked();
  await first.getByRole("button", { name: /Edit log/ }).click();
  await page.getByLabel("Note, optional").fill("Read it twice");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(first).toContainText("Read it twice");
  await box.click();
  await expect(first.getByRole("alert")).toContainText("This has a note that would be lost.");
  await expect(box).toBeChecked();
  await first.getByRole("button", { name: /Delete log/ }).click();
  await page.getByRole("button", { name: "Edit article, Random Forests" }).click();
  await page.getByRole("button", { name: "Drop article" }).click();
  await expect(first.getByRole("checkbox")).toHaveCount(0);
});

test("plan books by quarter, rename one, and drop it", async ({ page }) => {
  await page.goto("/goals/4");
  const second = region(page, "Q2");
  await second.getByRole("button", { name: "Add book in Q2" }).click();
  for (const title of ["Dune", "Emma"]) {
    await page.getByLabel("New book in Q2").fill(title);
    await page.getByLabel("New book in Q2").press("Enter");
    await expect(second.getByRole("checkbox", { name: title })).toBeVisible();
    await expect(page.getByLabel("New book in Q2")).toHaveValue("");
  }
  await page.getByRole("button", { name: "Edit book, Emma" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Persuasion");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(second.getByRole("checkbox", { name: "Persuasion" })).toBeVisible();
  for (const title of ["Dune", "Persuasion"]) {
    await page.getByRole("button", { name: `Edit book, ${title}` }).click();
    await page.getByRole("button", { name: "Drop book" }).click();
    await expect(second.getByRole("checkbox", { name: title })).toHaveCount(0);
  }
  await expect(region(page, "Dropped books")).toContainText("Dune");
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
  // leaving a field saves too, so nothing is lost without the button
  await page.getByLabel("What should I change?").fill("Run in the morning.");
  await expect(page.getByText("Not saved yet.")).toBeVisible();
  await page.getByLabel("What went well?").focus();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("What should I change?")).toHaveValue("Run in the morning.");

  // the months are one click away, and a tick shows which ones have notes
  await expect(page.getByRole("link", { name: /^Jan ?, has notes$/ })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Feb", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Review of February 2027");
  await expect(page.locator("main")).toContainText("This month has not started yet.");
  await page.getByRole("link", { name: "Previous month" }).click();
  await expect(page.locator("main")).toContainText(/\d of \d+ targets met so far/);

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
