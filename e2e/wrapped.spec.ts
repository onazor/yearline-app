import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const status = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
const story = (page: Page) => page.getByRole("dialog", { name: "2026 Wrapped" });

test("the story shows the year, from the start to the picture", async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto("/expenses");
  for (const [name, count] of [["Jeep", 4], ["Lunch", 3], ["Coffee", 2]] as const) {
    for (let i = 0; i < count; i++) {
      await page.getByLabel("Expense, new expense").fill(name);
      await page.keyboard.press("Tab");
      await page.keyboard.type("100");
      await page.keyboard.press("Tab");
      await page.keyboard.type(name === "Jeep" ? "Transportation" : "Food");
      await page.keyboard.press("Enter");
      await expect(page.getByLabel("Expense, new expense")).toHaveValue("");
    }
  }
  await page.goto("/food");
  await page.getByLabel("Dish, new entry").fill("Pork adobo, egg, lettuce, watermelon");
  await page.getByLabel("Cups of rice, new entry").fill("3");
  await page.getByLabel("Dish, new entry").press("Enter");
  await expect(status(page, "Added Pork adobo")).toBeVisible();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("region", { name: "2026 Wrapped" }).getByRole("link", { name: "Play" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your 2026, in one line");
  const issues = async () => (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id);
  expect(await issues()).toEqual([]);
  await page.getByRole("button", { name: "Play with music" }).click();
  await expect(page.getByRole("button", { name: "Turn music off" })).toBeVisible();
  await expect.poll(() => page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);

  const titles = ["You wrote something down on 1 of 360 days", "In 2026 you spent", "What did you pay for most often?", "Food came first", "December 26", "You ate 3 cups of rice", "Pork was your number one", "Out of 1 days, you had"];
  for (const title of titles) {
    await expect(story(page).getByRole("heading", { level: 2 })).toContainText(title.split(" on 1")[0].split(" 3 ")[0]);
    if (title.startsWith("What")) {
      await page.getByRole("button", { name: "Lunch" }).click();
      await expect(story(page)).toContainText("It was Jeep. You paid for Jeep 4 times, ₱400 in all.");
    }
    if (title.startsWith("In 2026")) {
      await expect(story(page)).toContainText("₱900");
      await page.getByRole("button", { name: "Hide amounts" }).click();
      await expect(story(page)).not.toContainText("₱900");
      await page.getByRole("button", { name: "Show amounts" }).click();
    }
    expect(await issues(), title).toEqual([]);
    await page.keyboard.press("ArrowRight");
  }

  await expect(page.getByRole("img", { name: /^Your 2026: ₱900 spent, 3 cups of rice/ })).toBeVisible();
  expect(await issues()).toEqual([]);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const save = page.getByRole("dialog", { name: "Save your 2026" });
  await expect(save).toBeVisible();
  expect(await issues()).toEqual([]);
  const one = page.waitForEvent("download");
  await save.getByRole("button", { name: "This page" }).click();
  expect((await one).suggestedFilename()).toBe("yearline-2026-10.png");
  // a PNG says its width and height in the bytes 16 to 23
  const picture = readFileSync(await (await one).path());
  expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([1080, 1920]);
  await expect(save.getByRole("status")).toContainText("Saved as yearline-2026-10.png");
  await save.getByRole("button", { name: "Save something else" }).click();
  // drawing ten pictures takes longer when the other tests run at the same time
  const all = page.waitForEvent("download", { timeout: 15_000 });
  await save.getByRole("button", { name: "All 10 pages" }).click();
  expect((await all).suggestedFilename()).toBe("yearline-2026.zip");
  expect(readFileSync(await (await all).path()).toString("latin1").match(/PK\x01\x02/g)).toHaveLength(10);
  // the whole video takes too long for a test, so this only sees that it starts and stops
  await save.getByRole("button", { name: "Save something else" }).click();
  await save.getByRole("button", { name: "GIF" }).click();
  await expect.poll(async () => Number(await save.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeGreaterThan(0);
  await save.getByRole("button", { name: "Cancel" }).click();
  await expect(save.getByRole("button", { name: "Video with music" })).toBeVisible();
  // the keys belong to this window, and closing it does not close the story
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Escape");
  await expect(save).toHaveCount(0);
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/2026");
  await page.getByRole("link", { name: "Play 2026 Wrapped" }).click();
  await expect(story(page)).toBeVisible();
});

test("the story goes on by itself, stops, and follows taps on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/2026/wrapped");
  await page.getByRole("button", { name: "Play without music" }).click();
  const title = story(page).getByRole("heading", { level: 2 });
  await expect(title).toContainText("You wrote something down");
  const finish = () => page.evaluate(() => document.getAnimations().find((a) => (a as CSSAnimation).animationName === "story-progress")?.finish());
  await finish();
  await expect(title).toContainText("you spent");
  // the question waits for an answer
  await page.mouse.click(280, 300);
  await expect(title).toContainText("What did you pay for");
  await expect(story(page)).toHaveAttribute("data-paused", "true");
  await page.getByRole("button", { name: "Jeep" }).click();
  await expect(story(page)).toContainText("You know yourself.");
  await expect(story(page)).toHaveAttribute("data-paused", "false");
  // a tap on the left goes back, and holding only stops the story
  await page.mouse.click(30, 480);
  await expect(title).toContainText("you spent");
  await page.mouse.move(280, 300);
  await page.mouse.down();
  await expect(story(page)).toHaveAttribute("data-paused", "true");
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(story(page)).toHaveAttribute("data-paused", "false");
  await expect(title).toContainText("you spent");
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Go on" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
