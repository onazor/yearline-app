import { defineConfig, devices } from "@playwright/test";

// the tests use their own database and pretend today is January 15, 2027
const env = { DATABASE_URL: "file:e2e.db", TODAY: "2027-01-15" };

export default defineConfig({
  testDir: "e2e",
  timeout: 15_000,
  // the tests share one database, so run them one at a time
  workers: 1,
  use: { actionTimeout: 4000, baseURL: "http://localhost:3418", ...devices["Desktop Chrome"], screenshot: "only-on-failure" },
  webServer: { command: "rm -f e2e.db e2e.db-* && npm run db:setup && npx next start -p 3418", url: "http://localhost:3418", env, reuseExistingServer: false },
});
