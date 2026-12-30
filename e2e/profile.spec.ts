import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("add a cover, a photo, a name, and notes to Home, then remove them", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("6 days until 2027");
  const profile = page.getByRole("region", { name: "Profile" });
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  // the empty places for the notes and the name open the form at that field
  await page.getByRole("button", { name: "Add short notes about you" }).click();
  await expect(page.getByLabel("Notes")).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Add your name" }).click();
  await expect(page.getByLabel("Name")).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  // the empty place for the photo opens the files, and the form after that
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add a photo" }).click();
  await (await chooser).setFiles("app/apple-icon.png");
  await expect(page.getByRole("img", { name: "Your photo" })).toBeVisible();
  const [cover, photo] = [page.locator("input[type=file]").nth(0), page.locator("input[type=file]").nth(1)];
  await cover.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture") });
  await expect(page.getByRole("alert").filter({ hasText: "This picture cannot be opened." })).toBeVisible();
  await cover.setInputFiles("app/apple-icon.png");
  await photo.setInputFiles("app/apple-icon.png");
  await expect(profile.locator("img")).toHaveCount(2);
  // the cover moves with the arrow keys, and by dragging it
  const position = page.getByRole("slider", { name: "Cover position" });
  await position.press("ArrowDown");
  await expect(position).toHaveAttribute("aria-valuenow", "55");
  const box = (await position.boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 100, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => Number(await position.getAttribute("aria-valuenow"))).toBeLessThan(55);
  await page.getByLabel("Name").fill("Ana Cruz");
  await page.getByLabel("What you do").fill("Teacher");
  // the buttons put stars around the selected words, and take them away again
  const notes = page.getByLabel("Notes");
  await notes.fill("My eyes are open");
  await notes.selectText();
  await page.getByRole("button", { name: "Bold" }).click();
  await expect(notes).toHaveValue("**My eyes are open**");
  await page.getByRole("button", { name: "Slanted" }).click();
  await expect(notes).toHaveValue("***My eyes are open***");
  await page.getByRole("button", { name: "Slanted" }).click();
  // moves behind the selected words
  await notes.press("ArrowRight");
  await notes.pressSequentially("\nuntil *May*");
  await expect(notes).toHaveValue("**My eyes are open**\nuntil *May*");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole("button", { name: "Save profile" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ana Cruz, Teacher");
  await expect(page.getByRole("heading", { level: 2, name: "6 days until 2027" })).toBeVisible();
  await expect(profile).toContainText("My eyes are open");
  await expect(profile).not.toContainText("*");
  await page.reload();
  await expect(profile.getByRole("img", { name: "Photo of Ana Cruz" })).toBeVisible();
  for (const image of await profile.locator("img").all()) await expect.poll(() => image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.setViewportSize({ width: 320, height: 667 });
  // the space of the sidebar closes with a short animation
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // a change of the text keeps the pictures
  await page.getByRole("button", { name: "Edit profile" }).click();
  await expect(page.getByLabel("What you do")).toHaveValue("Teacher");
  await page.getByLabel("Name").fill("Ana");
  await page.getByLabel("What you do").fill("");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ana");
  await expect(profile.locator("img")).toHaveCount(2);

  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByRole("button", { name: "Remove cover" }).click();
  await page.getByRole("button", { name: "Remove photo" }).click();
  await page.getByLabel("Name").fill("");
  await page.getByLabel("Notes").fill("");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("button", { name: "Add your name" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Add a cover" })).toBeVisible();
  await expect(profile.locator("img")).toHaveCount(0);
  expect((await page.request.get("/profile/cover")).status()).toBe(404);
});

test("add, change, and delete jobs on the career line", async ({ page }) => {
  await page.goto("/");
  const career = page.getByRole("region", { name: "Career" });
  const add = async (title: string, start: string, end = "") => {
    await career.getByRole("button", { name: /^Add (job|your career)$/ }).click();
    await page.getByLabel("Job", { exact: true }).fill(title);
    await page.getByLabel("Start", { exact: true }).fill(start);
    await page.getByLabel("End, or planned end").fill(end);
    await career.getByRole("button", { name: "Add job" }).click();
  };
  await add("Teacher", "2025-03-01", "2024-01-01");
  await expect(career.getByRole("alert")).toHaveText("The end cannot be before the start.");
  await page.getByLabel("End, or planned end").fill("2026-05-31");
  await career.getByRole("button", { name: "Add job" }).click();
  await expect(career.getByRole("button", { name: "Add job" })).toBeFocused();
  await add("Writer", "2026-06-15", "2029-05-15");
  await expect(career.getByRole("listitem")).toHaveText(["Teacher, Mar 1, 2025 to May 31, 2026", "Writer, Jun 15, 2026 to May 15, 2029"]);
  // only the job that goes on after today has a dashed part
  await expect(career.locator(".border-dashed")).toHaveCount(1);
  await expect(career.getByRole("listitem").nth(1).locator(".border-dashed")).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);

  await career.getByRole("button", { name: /^Writer/ }).click();
  await expect(page.getByLabel("Job", { exact: true })).toBeFocused();
  await page.getByLabel("Job", { exact: true }).fill("Editor");
  await page.getByLabel("End, or planned end").fill("");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await career.getByRole("button", { name: "Save job" }).click();
  await expect(career.getByRole("button", { name: /^Editor/ })).toBeFocused();
  await page.reload();
  await expect(career.getByRole("listitem").nth(1)).toHaveText("Editor, Jun 15, 2026 on, no end date");

  // a long name still fits on a small phone
  await add("Coordinator of the regional library and reading program", "2026-12-01", "2026-12-20");
  await expect(career.getByRole("listitem")).toHaveCount(3);
  await page.setViewportSize({ width: 320, height: 667 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  for (const left of [2, 1, 0]) {
    await career.getByRole("listitem").first().getByRole("button").click();
    await career.getByRole("button", { name: "Delete job" }).click();
    await expect(career.getByRole("listitem")).toHaveCount(left);
  }
  await expect(career.getByRole("button", { name: "Add your career" })).toBeVisible();
});
