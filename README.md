# Yearline

A personal app for yearly goals, plans, and logs, for expenses with a monthly budget, for income, and for food with weekly habits.

```
npm install
npm run db:setup   # create the databases, and load the 2027 goals and the expense categories
npm run dev        # open http://localhost:3000
```

To try the app as if today is January 15, 2027, run `npm run try` and open http://localhost:3001. It uses a separate database, `try.db`, so your real data does not change.

To use it on a phone on the same Wi-Fi, run `npm run build` and `npm start`, then open the Network address it prints. This needs a password, see below.

## Login

`npm run dev` needs no login. Everything else does, and without a password nobody can get in.

1. Run `npm run password` and type a password of at least 12 characters. It prints a line that starts with `PASSWORD_HASH=`.
2. Add that line to `.env.local` on this computer, or to the settings of the server. Never commit it.

A new password logs out every device. Never set `NO_LOGIN` on a real server, because it turns the login off.

All goals and food logs are in `yearline.db`, and all expenses and income are in `expenses.db`. Git ignores these files, so back them up yourself. You can also export everything from the Settings page.

## Online version

The app runs on Vercel, and the database is on Turso. Both are in Tokyo (`hnd1` in `vercel.json`), because the app should be close to its database.

Vercel needs five settings, for Production only, saved as Secrets:

- `DATABASE_URL`: from `turso db show yearline --url`
- `DATABASE_AUTH_TOKEN`: from `turso db tokens create yearline`
- `EXPENSES_DATABASE_URL`: from `turso db show yearline-expenses --url`
- `EXPENSES_DATABASE_AUTH_TOKEN`: from `turso db tokens create yearline-expenses`
- `PASSWORD_HASH`: from `npm run password`

`npm run db:upload-copy` makes `upload.db`, a copy of the local database that Turso can import. It does not change `yearline.db`.

The local and online databases are separate and do not sync. After going online, use only the online app for goals and logs.

When a migration is added, put `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in `.env.turso` and run `npm run db:migrate:online` before pushing the code. For the expenses, put their two settings in `.env.turso-expenses` and run `npm run db:migrate:expenses:online`.

## Expenses from Notion

Export the Expenses table from Notion as CSV, then run:

```
node scripts/import-expenses.ts expenses.csv
node scripts/import-expenses.ts expenses.csv budget.csv 2027-01   # also adds the limits, from January 2027
```

The budget file needs the columns Category and Limit. With a Month column, such as `2026-03`, one file can hold the limits of several months.

`node scripts/import-income.ts earnings.csv` does the same for a table with the columns Work, Amount, Category, and Date.

It adds only the expenses that are not in the database yet, so a newer export can be imported again. An expense with several categories keeps the first one. Never commit these files.

## Food from Notion

Export the food table from Notion as CSV, then run:

```
node scripts/import-food.ts food.csv
node scripts/import-food.ts food.csv targets.json   # also adds the weekly targets
```

It adds only the rows that are not in the database yet, so a newer export can be imported again. Never commit these files.
