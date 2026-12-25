@AGENTS.md

# Yearline

A yearly goal tracking app for one user. Used on a laptop for planning and on a phone for quick logging.

A goal is created once per year. Quarter and month pages are filtered views of it. Never copy a goal for each quarter.

## Commands

- `npm run dev`: start the app at http://localhost:3000
- `npm run try`: start the app at http://localhost:3001 with January 15, 2027 as today and a separate database, `try.db`
- `npm test`: run the unit tests
- `npm run test:e2e`: build the app and run the browser tests on a separate database, with January 15, 2027 as today
- `npm run typecheck`, `npm run lint`, `npm run build`: other checks, run all of them before a commit
- `npm run db:generate`: create a migration after changing `lib/schema.ts`
- `npm run db:setup`: update the database and load the 2027 goals, safe to run again

## Online version

Vercel runs the app and Turso holds the database. Every push to `main` goes online. The steps and settings are in `README.md`. Run `npm run db:migrate:online` before pushing a new migration, and ask first, because it changes the real data.

## Files

- `lib/schema.ts`: tables. Ask before adding a table.
- `lib/progress.ts`: all progress rules, as plain functions with tests in `tests/progress.test.ts`
- `lib/goals.ts`: loads goals with their targets, steps, and logs
- `lib/format.ts`: text for numbers, dates, and results
- `app/components/Header.tsx`: year picker and quarter tabs, shown on every page
- `app/actions.ts`: everything that changes data. Check all input here.
- `lib/csv.ts` and `app/export`: export of all data to JSON and logs to CSV. Add new tables to the JSON export.
- `lib/session.ts`, `lib/auth.ts`, and `proxy.ts`: the login
- `e2e`: browser tests, with an accessibility check of every page in `e2e/finish.spec.ts`. Add new pages there.
- `lib/seed.ts`: starting data for 2027
- `yearline.db`: private data. Never commit it, and never delete it or run tests on it.

## Code style

- Write simple and direct code. Avoid extra layers, clever syntax, and helper functions that are used only once.
- Keep connected code on one line when it is still easy to read. Do not split short calls or conditions across many lines.
- Start code comments with a lowercase letter, unless the first word is a proper noun, acronym, or code name.
- Do not add a package when a few lines of code will do.
- Do not use em dashes anywhere, including interface text.
- Files in `lib` import each other with the `.ts` ending, because Node runs the scripts directly.

## Progress rules

Totals, yearly and quarterly targets, and status are always calculated, never stored.

- Dates are plain `YYYY-MM-DD` text in Asia/Manila time.
- Repeating goals add up log amounts against the target per week, month, or quarter. Negative amounts are allowed.
- Show the yearly total and the number of periods met together.
- A target row applies from its start date. The target on a period's first day is used for the whole period, so new targets must start on the first day of a period.
- A target of 0 means no target. Pausing a goal adds a 0 target from the next period, and resuming adds the old target back. These periods are not counted as missed.
- Weeks start on Monday and belong to the month, quarter, and year of that Monday. Logs from January 1 to 3, 2027 are shown but not counted for weekly goals.
- Weekly goals accept logs until the Sunday of their last week. For 2027 this is January 2, 2028, and those logs show only in 2027.
- Repeating goals are behind when the total so far is less than the target of all finished periods. Logs in the current period can help, but never make a goal behind.
- Each top-level step counts equally. A step with sub-steps counts by the share of its sub-steps that are done, and it is done when they all are. Sub-steps are one level deep only.
- Steps goals are behind only when an unfinished step or sub-step is past its due date or planned quarter.
- A step belongs to its planned quarter, or else the quarter it was done, or else the quarter it is due.
- Ideas are the steps of a repeating goal. Logging an idea sets its done date, and deleting that log opens it again.
- Bringing a goal to a new year copies its last target and unfinished steps. It does not copy logs, planned quarters, or due dates, and it skips goals with the same title.
- Type and period cannot change after a goal is created, because old targets and logs would lose their meaning.
- Dropped steps stay in the history but do not count.
- On the Year and Quarter pages, a month of a weekly goal adds up the weeks whose Monday is in that month. Quarterly goals have no monthly target.
- A period with no logs shows "No entries", not "0".

## Login

- One password for the whole app. Only its hash is stored, in the `PASSWORD_HASH` setting, which also signs the session cookie.
- Start every page, save action, and export with `await requireLogin();`. `proxy.ts` alone is not enough, because save actions can be called through the open login page.
- `NO_LOGIN=1` is only for tests and `npm run try`. Never set it on a real server.
- Never print, log, or commit `PASSWORD_HASH`.

## Design

The app looks like a paper year planner filled in with petrol ink. The colors are in `app/globals.css`, each with one meaning.

- `mark` (petrol) is what was done. `now` (mango) is only for today and for buttons that log for today. Everything else is ink, muted, or a line.
- The line of quarters in the header and the today line on the Year page show the same thing: how much of the year has passed.
- `Marks.tsx` draws one block for each week, month, or quarter, and one circle for each step. Always write the result in words next to it.
- Encode Sans is the only font. Headings use its wide form, and numbers use its narrow form with the `figures` class.
- No cards, shadows, gradients, or middle dots. Only animate an answer to something the user did.
- Always write the status in words. "Behind" is plain information, not a warning.
- Buttons and form fields are at least 44 px high, and text in form fields is at least 16 px, or an iPhone zooms in.
- The theme follows the device unless one is chosen on the Settings page.
- When a form closes, the focus goes back to the button that opened it.

## Not in this version

Multiple users, sharing, notifications, AI features, calendar sync, a native mobile app, and importing 2026 data from Notion.
