import { defineConfig, devices } from "@playwright/test";

// the tests use their own database and pretend today is January 15, 2027
// two runs with a different PORT can work at the same time, because each has its own database
const port = process.env.PORT ?? "3418";
const file = `e2e-${port}.db`;
const env = { DATABASE_URL: `file:${file}`, TODAY: "2027-01-15" };

export default defineConfig({
  testDir: "e2e",
  outputDir: `test-results/${port}`,
  timeout: 15_000,
  // the tests share one database, so run them one at a time
  workers: 1,
  use: { actionTimeout: 4000, baseURL: `http://localhost:${port}`, ...devices["Desktop Chrome"], screenshot: "only-on-failure" },
  webServer: { command: `rm -f ${file} ${file}-* && npm run db:setup && npx next start -p ${port}`, url: `http://localhost:${port}`, env, reuseExistingServer: false },
});
