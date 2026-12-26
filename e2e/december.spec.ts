import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// these tests run with today set to December 26, 2026, before the first goals start

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("plan a step from Home with one click", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("6 days until 2027");
  const toPlan = region(page, "Choose quarters");
  const button = toPlan.getByRole("button", { name: /^Q2, plan/ }).first();
  const step = (await button.getAttribute("aria-label"))!.replace("Q2, plan ", "");
  await button.click();
  await expect(region(page, "Q2").getByText(step, { exact: true })).toBeVisible();
  await expect(toPlan.getByRole("button", { name: `Q2, plan ${step}`, exact: true })).toHaveCount(0);
});

test("Home before the year starts is accessible and fits on phones", async ({ page, baseURL }) => {
  for (const theme of ["", "dark"]) {
    await page.context().addCookies([{ name: "theme", value: theme, url: baseURL! }]);
    await page.goto("/");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  }
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 667 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.locator("main button:visible").evaluateAll((all) => all.filter((e) => (e as HTMLElement).offsetHeight < 44).length)).toBe(0);
  }
});
