import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const paths = ["/", "/2027", "/2027/q1", "/2027/01/review", "/2028/start", "/goals/10", "/goals/10/edit", "/goals/new", "/settings", "/export/json", "/profile/photo", "/2026/wrapped", "/wrapped.m4a", "/export/csv", "/expenses", "/expenses/budget", "/export/expenses", "/income", "/export/income"];

async function logIn(page: Page, password = "only for the tests") {
  await page.goto("/login");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("without a login, every address leads to the login page and shows no goals", async ({ page, request }) => {
  for (const path of paths) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toBe("/login");
    expect(await response.text(), path).not.toContain("badminton");
  }
  await page.goto("/2027");
  await expect(page).toHaveURL("/login");
  expect(await page.content()).not.toContain("badminton");
  await expect(page.getByRole("button", { name: "Search" })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("the logo loads without a login, for the browser tab and the home screen of a phone", async ({ page, request }) => {
  await page.goto("/login");
  for (const [rel, type] of [["icon", "image/svg+xml"], ["apple-touch-icon", "image/png"]]) {
    const response = await request.get((await page.locator(`link[rel="${rel}"]`).getAttribute("href"))!, { maxRedirects: 0 });
    expect(response.status(), rel).toBe(200);
    expect(response.headers()["content-type"], rel).toContain(type);
  }
});

test("a made-up session does not work", async ({ request }) => {
  const response = await request.get("/", { maxRedirects: 0, headers: { cookie: `session=9999999999999.${"0".repeat(64)}` } });
  expect(response.status()).toBe(307);
});

test("log in, save, log out, and a copied save request fails without a login", async ({ page, playwright, baseURL }) => {
  await logIn(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Friday, January 15, 2027");
  const cookie = (await page.context().cookies()).find((c) => c.name === "session")!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  const [save] = await Promise.all([page.waitForRequest((r) => r.method() === "POST"), page.getByRole("button", { name: "+1, Play badminton" }).click()]);
  const badminton = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Play badminton", exact: true }) });
  await expect(badminton).toContainText("1 of 5 sessions");

  // send the same save again without the cookie, also through the login page, which is open to everyone
  const headers = Object.fromEntries(Object.entries(await save.allHeaders()).filter(([name]) => !name.startsWith(":") && !["cookie", "content-length"].includes(name)));
  const stranger = await playwright.request.newContext({ baseURL });
  for (const path of ["/", "/login"]) await stranger.post(path, { headers, data: save.postDataBuffer()!, maxRedirects: 0 });
  await page.reload();
  await expect(badminton).toContainText("1 of 5 sessions");

  // the same request with the cookie does save, so the check above tests the right thing
  await page.request.post("/login", { headers, data: save.postDataBuffer()!, maxRedirects: 0 });
  await page.reload();
  await expect(badminton).toContainText("2 of 5 sessions");

  await page.goto("/settings");
  await page.getByRole("button", { name: "Log out on this device" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("the cookie is only sent over HTTPS when the site uses HTTPS", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, extraHTTPHeaders: { "x-forwarded-proto": "https" } });
  const page = await context.newPage();
  await logIn(page);
  await expect.poll(async () => (await context.cookies()).find((c) => c.name === "session")?.secure).toBe(true);
  await context.close();
});

// keep this test last, because it blocks new logins
test("wrong passwords are refused, and too many block new logins", async ({ page }) => {
  await page.goto("/login");
  for (let i = 0; i < 10; i++) {
    await page.getByLabel("Password").fill(`wrong ${i}`);
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.getByRole("button", { name: "Log in" }).click()]);
    await expect(page.getByRole("alert").filter({ hasText: "This password is not correct." })).toBeVisible();
    await expect(page.getByLabel("Password")).toHaveValue("");
  }
  await page.getByLabel("Password").fill("only for the tests");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Too many wrong passwords." })).toBeVisible();
});
