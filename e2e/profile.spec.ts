import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("add a cover, a photo, a name, and notes to Home, then remove them", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("6 days until 2027");
  const profile = page.getByRole("region", { name: "Profile" });
  await page.getByRole("button", { name: "Add a photo, a cover, and notes about you" }).click();
  await expect(page.getByLabel("Name")).toBeFocused();
  const [cover, photo] = [page.locator("input[type=file]").nth(0), page.locator("input[type=file]").nth(1)];
  await cover.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture") });
  await expect(page.getByRole("alert").filter({ hasText: "This picture cannot be opened." })).toBeVisible();
  await cover.setInputFiles("app/apple-icon.png");
  await photo.setInputFiles("app/apple-icon.png");
  await expect(profile.locator("img")).toHaveCount(2);
  await page.getByLabel("Cover position").fill("20");
  await page.getByLabel("Name").fill("Ana Cruz, Teacher");
  await page.getByLabel("Notes").fill("**My eyes are open**\nuntil *May*");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("button", { name: "Save profile" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ana Cruz, Teacher");
  await expect(page.getByRole("heading", { level: 2, name: "6 days until 2027" })).toBeVisible();
  await expect(profile).toContainText("My eyes are open");
  await expect(profile).not.toContainText("*");
  await page.reload();
  await expect(profile.getByRole("img", { name: "Photo of Ana Cruz, Teacher" })).toBeVisible();
  for (const image of await profile.locator("img").all()) await expect.poll(() => image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 667 });
  // the space of the sidebar closes with a short animation
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // a change of the text keeps the pictures
  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByLabel("Name").fill("Ana");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ana");
  await expect(profile.locator("img")).toHaveCount(2);

  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByRole("button", { name: "Remove cover" }).click();
  await page.getByRole("button", { name: "Remove photo" }).click();
  await page.getByLabel("Name").fill("");
  await page.getByLabel("Notes").fill("");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("button", { name: "Add a photo, a cover, and notes about you" })).toBeFocused();
  await expect(profile.locator("img")).toHaveCount(0);
  expect((await page.request.get("/profile/cover")).status()).toBe(404);
});
