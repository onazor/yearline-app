@AGENTS.md

# Yearline

A yearly goal, money, and food tracking app for one user. Used on a laptop for planning and on a phone for quick logging. The menu has three parts: Goals, Money (expenses, budget, and income), and Food.

A goal is created once per year. Quarter and month pages are filtered views of it. Never copy a goal for each quarter.

## Commands

- `npm run dev`: start the app at http://localhost:3000
- `npm run try`: start the app at http://localhost:3001 with January 15, 2027 as today and a separate database, `try.db`
- `npm test`: run the unit tests
- `npm run test:e2e`: build the app and run the browser tests on a separate database, with January 15, 2027 as today
- `npm run typecheck`, `npm run lint`, `npm run build`: other checks, run all of them before a commit
- `npm run db:generate`: create a migration after changing `lib/schema.ts` or `lib/expense-schema.ts`
- `npm run db:setup`: update both databases, and load the 2027 goals and the expense categories, safe to run again

## Online version

Vercel runs the app and Turso holds the database. Every push to `main` goes online. The steps and settings are in `README.md`. Run `npm run db:migrate:online` before pushing a new migration, and ask first, because it changes the real data. The expenses have their own database and command, `npm run db:migrate:expenses:online`.

## Files

- `lib/schema.ts`: tables. Ask before adding a table.
- `lib/expense-schema.ts`, `lib/expenses-db.ts`, `drizzle-expenses`: the separate database for expenses and income. The goals must keep working without it, so never read it in the layout or on a goal page. Home reads it for its summary, and shows a short message when that fails.
- `lib/goal-source.ts`: goals that count by themselves from the Food log, the expenses, or income minus expenses (`goals.source`). `findGoals` adds what it finds as logs with negative ids, so all pages count them, but they are never stored. A day counts once, also with a log of its own. Goals in PHP add up expense amounts. "savings:all" gives one log for each month, which can be below 0, and skips a month with a log of its own. Use `log.id > 0` where a log must be changed or undone.
- `lib/filters.ts` and `app/components/TableFilters.tsx`: the filters of the expense table, the income table, and the food log
- `lib/budget.ts` and `lib/expenses.ts`: rules for limits, and the queries for expenses
- `lib/expense-import.ts` and `scripts/import-expenses.ts`: import of a CSV export from Notion. `scripts/import-income.ts` does the same for the earnings.
- `app/income`: the Income page. `money-kinds.ts` has the words and actions that differ between the expense and the income table.
- `lib/food.ts`: all food rules, as plain functions with tests in `tests/food.test.ts`: the words that tell what is in a dish, balanced meals, and the weekly habits
- `lib/food-import.ts` and `scripts/import-food.ts`: import of the food table from Notion, with the targets from a JSON file
- `lib/progress.ts`: all progress rules, as plain functions with tests in `tests/progress.test.ts`
- `lib/goals.ts`: loads goals with their targets, steps, and logs
- `lib/format.ts`: text for numbers, dates, and results
- `app/components/Header.tsx`: year picker and quarter tabs, shown on every page
- `app/actions.ts`: everything that changes data. Check all input here.
- `app/profile`: saves the profile on Home and serves its two pictures, only after the login. The browser makes them small first, and they are stored in the table `profile`. Never commit the real pictures, notes, or jobs.
- `lib/wrapped.ts`: the facts of the yearly story (Wrapped), as plain functions with tests in `tests/wrapped.test.ts`. Its page is `app/[year]/wrapped`, with `Wrapped.tsx`, `StoryCard.tsx`, and `wrapped.css`.
- Saving the story: `SaveStory.tsx` is the window with the choices, `story-paint.ts` draws a page on a canvas from what the browser shows, and `story-files.ts` makes the pictures, the video (mediabunny), and the GIF (gifenc). All of it happens on the device, so never send the facts to a server for this. The painter knows only what the story uses: a new kind of shape or style on a page must also be added there, and then compare the saved picture with the screen. The video is at most as long as `wrapped.m4a` (99 seconds).
- `public/wrapped/`: the pictures of the story, from Microsoft Fluent Emoji (MIT, keep `LICENSE.txt` next to them). `app/components/story-pictures.ts` says which one belongs to a category, a food, or a goal. A new file must also be in its list. Never use one with a dollar sign.
- `public/wrapped.m4a`: the music of the story, made by `scripts/wrapped-music.py` from sine waves and noise. Never replace it with music that others own, because the repository is public.
- `lib/csv.ts` and `app/export`: export of all data to JSON and logs to CSV. Add new tables to the JSON export.
- `lib/session.ts`, `lib/auth.ts`, and `proxy.ts`: the login
- `e2e`: browser tests, with an accessibility check of every page in `e2e/finish.spec.ts`. Add new pages there.
- `lib/seed.ts`: starting data for 2027
- `yearline.db` and `expenses.db`: private data. Never commit them, and never delete them or run tests on them. The repository is public, so never commit real expenses, income, employers, limits, food logs, food targets, or exports either.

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
- A target row applies from its start date. The target on a period's first day is used for the whole period, so new targets must start on the first day of a period. The forms offer only a few start days (`startOptions`), never every week. A new target replaces all targets that start later, and one for the whole year replaces them all.
- A target for the whole year is saved as an even share for each period, so 6 books a year is 0.5 a month (`isYearly`). It is shown as "6 books per year", without months met. `periodResults` turns the shares into whole numbers (0, 1, 0, 1), so no target has decimals and the year always adds up. For goals shown as a list, the form asks only for the total of the year (`YearTargetForm`).
- A list with a target for the whole year has no even split per quarter (`followsPlan`). The target of a quarter is what was finished in it plus what is still planned for it (`planResults`), and "Behind" uses the same numbers. The year keeps its own target, and the rest shows as "2 books not planned yet". On the pages, use `goalResults` for quarters and `yearResult` for the year.
- A target of 0 means no target. Pausing a goal adds a 0 target from the next period, and resuming adds the old target back. These periods are not counted as missed.
- Weeks start on Monday and belong to the month, quarter, and year of that Monday. The days before the first Monday are a short week without a target. They count for the month, quarter, and year, but not as a week to meet.
- Weekly goals accept logs until the Sunday of their last week. For 2027 this is January 2, 2028, and those logs show only in 2027.
- Repeating goals are behind when the total so far is less than the target of all finished periods. Logs in the current period can help, but never make a goal behind.
- Each top-level step counts equally. A step with sub-steps counts by the share of its sub-steps that are done, and it is done when they all are. Sub-steps are one level deep only.
- Steps goals are behind only when an unfinished step or sub-step is past its due date or planned quarter.
- A steps goal can have a quarter to finish by (`finishBy`, empty means the end of the year). After that quarter, every open step makes the goal behind, planned or not. The goal is Done as soon as all its steps are done.
- A step belongs to its planned quarter, or else the quarter it was done, or else the quarter it is due.
- Ideas are the steps of a repeating goal, such as the books to read. An idea can have a link. Its picture and description are read once from the page of that link (`lib/preview.ts`). Goodreads often refuses this, so a goal with the unit "books" then looks up the title on Open Library. Do not try to get around such a refusal, and the picture stays on the other site. Ticking one logs it for today with its title and link. Logging an idea sets its done date, and deleting that log opens it again. Unticking does the same (`reopenLog`), but it refuses when the log has its own note.
- A goal with the unit "days" (`countsDays`) has at most one log per day, because each log counts as a day. +1 saves the day first, then asks "What was it?", such as the fruit or what was in the salad. This is the note of the log. The form has only that field, and a date for another day. Do not add buttons with earlier answers.
- A goal with the unit "restaurants" (`countsPlaces`) also has a location and a review for each restaurant, saved on the step and not on the log, so unticking keeps them. The review is asked after the visit. Logging a restaurant that is not on the list adds it.
- Bringing a goal to a new year copies its last target and unfinished steps. It does not copy logs, planned quarters, or due dates, and it skips goals with the same title.
- Type and period cannot change after a goal is created, because old targets and logs would lose their meaning.
- Dropped steps stay in the history but do not count.
- On the Year and Quarter pages, a month of a weekly goal adds up the weeks whose Monday is in that month. Quarterly goals have no monthly target.
- A period with no logs shows "No entries", not "0".

## Expense rules

- The table works like the one in Notion: date, expense, amount, and category, oldest first, with an empty row at the end. Enter in the category field saves the row, and the next one keeps the date. A click on a cell opens the row, and leaving it saves.
- The empty row and a row that is being changed look like the other rows on a laptop: no boxes, the date in words, and the category as a tag. The field with the focus shows its outline, and "Add" appears once a name is typed.
- An expense has one category, so it counts once. The import keeps the first category of a row with several.
- The table has filters like Notion: any number of them, for each column, with "Match all" or "Match any". They are in the URL (`filter=amount.above.500`), and a cookie keeps the last ones for each device. The first visit shows this month, and "Reset" goes back to it. A filter without a value does nothing. The month is only a filter, so do not add a month chart above the table again.
- The last row of the table is the total of all matching expenses, also of rows that are not shown yet.
- The search looks in all years and ignores the filters. A table with more than 300 rows has a link to show them all.
- A limit applies from its month until the next limit of the same category (`limitIn`), so past months never change. A later limit stays when an earlier one is changed. No limit is not the same as a limit of 0.
- Only old rows from Notion can be without a date. They show under "No date".
- An import adds only what is not in the database yet, and equal rows count separately. A row that was changed in the app after the import would be added again.
- A category with expenses cannot be deleted.

## Income rules

- The Income page uses the same table, form, and filters as the expenses (`ExpenseTable` with `kind="income"`), with the column "Work" as in Notion. The tables `income` and `expenses` have the same columns, so `lib/expenses.ts` works for both (`incomeTable`).
- There is pay only a few times a month, so the page starts with this year, and the last column has the total of each month instead of each day.
- "Left after expenses" compares the same dates of both tables. It shows only when all filters are dates, and no category is chosen.
- Full-time, Part-time, and Scholarship are always there, from the migration. Another category is created by typing it, and disappears when no income uses it.

## Food rules

- The food tables are in the goals database. One row is one dish or drink, with a meal, cups of rice, and what is in it (`items`).
- What is in a dish comes from its name (`findItems`), or from the last time the same dish was logged (except water, which depends on the day). A tick by hand always wins. The words are the same as in the food notebook of the owner, so the numbers of both agree. A new word needs a check for wrong matches, such as "mango pie" for fruit.
- The owner can add own words to "What is in it" (`ownItems`). They are typed with "+ Add" inside a category, and stored only in `items` with it, such as "Protein: Lamb", so a word that no entry uses disappears. Show them with `itemName`. Protein and Carbs count for balanced meals. Typing a word in another category moves it in all entries. Words from before the categories show under "No category". The dish field does not suggest earlier dishes, the owner asked to remove that.
- "Remove from list" under "What is in it" hides a ready or own word (`isHidden`). It is a row of `food_habits` with a key such as "hidden:pork". It is no longer offered, guessed from a name, or copied from the last time, but entries that have it keep it, so past results never change. It comes back with "Put back", or by typing it with "+ Add".
- The meal list ends with "+ Add a meal". An own meal (`ownMeals`) is stored only with its entries, so one that no entry uses disappears. It is never a main meal.
- The form asks one short question at most: whether a meal without vegetables had one, and whether a coffee or tea had sugar.
- A main meal is everything logged under the same day and the same breakfast, lunch, or dinner. It is balanced with carbs, protein, and vegetables. Drinks never count as fruit or fried food.
- The food log works like the expense table: the oldest day is first and the empty row is last, "Date" turns the order around, and "+ Filter" has the columns date, meal, dish, rice, and what is in it. The last filters are in the cookie `food-filters`. The search looks at names and at what is in the food, in all years. Balanced meals and the rice of a day also count the entries that the filters hide.
- Weekly habits (`readyHabits` in the code, and own ones in `food_habits`, together `allHabits`) count days or meals from Monday to Sunday. Results are always calculated, never stored. A limit counts as met only in a finished week with entries on at least 4 days. The food week around New Year is split on January 1 (`weekStart`), the owner asked for this. Both short parts show what was eaten, but have no targets and do not count for months or next steps. A target changed in a short week starts on the next Monday (`targetStart`). Goals keep their own week rules.
- A habit can move between Focus and Other habits. The Food log shows every Focus habit with a target. An own habit counts one item of the food log in days or main meals, also in past weeks, and only own habits can be deleted.
- A target applies from its Monday, so weeks before it keep their result. A target with `isStep` starts on its date only after the target before it was met in 3 of the last 4 weeks, and never makes a target easier. A change by hand starts this week.
- The tags in the food log are all plain, the owner asked for this. On the Progress page, green is for food to eat more of, and orange for food to limit. There is always a word, tick, or number next to it. "Over" is plain information, not a warning.
- The Progress page has a view for a week and one for a month (`FoodMonth.tsx`). Targets are always per week. A week belongs to the month with most of its days, only finished weeks count, and a month is green when the target was met in at least 3 weeks.
- There is no meal plan, the owner asked to remove it.

## Login

- One password for the whole app. Only its hash is stored, in the `PASSWORD_HASH` setting, which also signs the session cookie.
- Start every page, save action, and export with `await requireLogin();`. `proxy.ts` alone is not enough, because save actions can be called through the open login page.
- `NO_LOGIN=1` is only for tests and `npm run try`. Never set it on a real server.
- Never print, log, or commit `PASSWORD_HASH`.

## Design

The app follows the design principles of Notion: white, plain, and focused on the content. The colors and shared classes are in `app/globals.css`.

- A light gray sidebar holds the navigation on a laptop. It closes with its button or Cmd or Ctrl + \, and a cookie remembers this for each device. On a phone it is a bar at the top.
- The logo is a "y" drawn as a rising line that ends in a blue dot for today (`Logo.tsx`), without a background. The line is dark, or white in dark mode. Only `apple-icon.png` has a white background, because an iPhone makes a transparent one black. The same drawing is in `app/icon.svg` and `app/apple-icon.png`, so change all three together. `proxy.ts` lets both files through without a login.
- Icons are black lines drawn with `Icon.tsx`. Do not add an icon package.
- Pages have a large title, then content in simple rows with thin lines. A goal shows its details as properties, and the Year page is a table grouped by category.
- The device's own font, warm gray text, and one blue for progress. The main button of a page or form is dark and round (`button-primary`), with a plus when it adds something and a tick when it saves. The owner chose this over blue and white. Other buttons, such as +1 in a row, are white with a thin border (`button`). Cancel and Close are plain text (`text-button`). No gradients, no cards, no middle dots, and shadows only on popups.
- A category is a name with a black icon (`CategoryName.tsx`). On the Year and Quarter pages it is bold and white on a gray row (`category-row`), to stand out from its goals, with the number of goals and how many are behind (`CategoryRow.tsx`). A new category needs an icon. Expense categories are colored tags in the table (`CategoryTag.tsx`), and have an icon on the Budget page, chosen from `lib/category-icons.ts` with a click on it.
- The Expenses and Budget pages start with the total in large numbers and a bar (`SpendingSummary.tsx`). A bar is blue up to the limit and red after it. In the table, a date shows once for each day, with the total of the day next to its last expense. On a phone, each day has its own line. The Budget page has only a list for the month and one for the year, no column filters. Its icons are plain, without a color behind them. Changing or adding a category happens in a row of the table, with each field under its own column name. Categories without a plan or spending are in a closed list below the table, which opens when a category is added.
- The column names of all tables, and the section names on Home (`section-head`), are white on a color near black (`--table-head`), in one bar with square corners and no lines between the names. The gray category rows have square corners too, the owner asked for this. "Now" marks the current quarter or month.
- The Review page starts with a line of 12 months (`ReviewMonths.tsx`), where a tick marks the months with notes. On a wide screen the notes stay next to the results, so both are visible while writing. Finished steps are grouped by their goal. The notes save when a field loses the focus, and with the button.
- The Year page starts with the year in large numbers and a line of its 12 months (`YearLine.tsx`). The line is dark up to today, not blue, because it shows time and not progress. Under it, each quarter links to its page and shows how many goals achieved their target. The filters do not change this part. The status counts next to the filters are links that filter the table.
- On the Year page, a quarter is green with a tick when its target is reached or all its steps are done. A quarter without steps or a target shows only a dash, with the words for screen readers.
- The Quarter page is a table like the Year page, with a column for each month (`quarter-row`). Steps use the space of the three months, or go under the goal in a narrow window. On a phone, each goal is stacked.
- A goal page starts with the results in large numbers and the button to log, then its properties.
- On a goal page, each step is bold, and its sub-steps hang on a line under it, with "Add sub-step" at the end of that line. "Add step" is a button with a border below all steps. Both open a field in the same place (`AddStep.tsx`), and Edit turns the row itself into a form.
- A repeating goal of up to 50 a year, such as books or hikes, shows its things as a list for each quarter (`NamedList`). Other repeating goals show a table of results, and their logs grouped by week, month, or quarter, with the result of each. A log is one line there, with the date on the left. The target is a property that opens with "Change".
- Home is the first item of the menu, above Goals. It starts with the profile (`Profile.tsx`): the cover as a low strip across the page (`data-wide`), then the photo and the name, with the date and the status of the goals next to them, the notes, and the career. Keep it low, so logging stays near the top. The pencil changes it in place: the cover moves by dragging it, a click on the photo changes it, and the notes have buttons for bold and slanted words. The name and the role are two fields, saved as one text with a comma. The name is the title of the page, or else the date. A missing cover, photo, name, or note has an empty place to click, the owner asked for this, and the ones for the pictures open the files right away. On a phone, long notes are cut to three lines.
- The career (`CareerLine.tsx`, table `jobs`) is a line for each job through the years, with a blue mark for today. A line is solid up to today and dashed after it, because that part is only a plan. The owner asked for this. A click on a job changes it, "Add job" adds one, and only the last five show at first. A job without an end date goes on. The dates are always there as text too.
- Under the profile, Home has the expenses of this month and the Focus habits of this week (`TodaySummary.tsx`). "Add expense" and "Log food" open the page with the focus in the empty row (`?new=1`).
- Home has two forms. During the year, logging and the latest logs are on the left, and steps are on the right. Before the first goals start (`NextYear.tsx`), it shows the plan for each quarter, and steps without a quarter get one with a single click.
- The goal form (`GoalForm.tsx`) starts with the title in large text, then one line for each property, with the name on the left. Category, status, and quarter are choices that are visible right away (`choice`), not dropdowns. The target reads like a sentence, with the total of the year under it. A target per year does not ask for a start.
- Wrapped is the one place without the white style: a full screen story in flat, strong colors. Everything in it is drawn with the thick round line of the logo, and the dot at its end grows into the next page. A page without data is left out. It goes on by itself, and can be stopped, held, tapped, or used with the arrow keys. Music starts only after a click on "Play with music". Amounts can be hidden, also on the picture to save. It only says what happened and never scolds. The story of a year comes out on December 25 (`wrappedIsOut`). Before that there is no link and its page is not found. Home links to it until the end of January, and the Year page from then on.
- Small colored tags show the status (`StatusTag.tsx`). A tag always has a word. "Behind" is plain information, not a warning.
- Edit and Delete buttons of a row show on hover or focus on a laptop, and always on a phone.
- On a phone, buttons and form fields are at least 44 px high, and text in form fields is at least 16 px, or an iPhone zooms in. The `desk:` variant makes them smaller for a mouse.
- Pages are white by default. Dark, or the theme of the device, can be chosen on the Settings page, from small drawings of each theme (`ThemePicker.tsx`). The backup has the main button there, and the CSV files are rows with a "Download" button.
- When a form closes, the focus goes back to the button that opened it.

## Not in this version

Multiple users, sharing, notifications, AI features, calendar sync, a native mobile app, income, and importing goals from Notion.
