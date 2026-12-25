# Yearline

A personal app for yearly goals, plans, and logs.

```
npm install
npm run db:setup   # create the database and load the 2027 goals
npm run dev        # open http://localhost:3000
```

To try the app as if today is January 15, 2027, run `npm run try` and open http://localhost:3001. It uses a separate database, `try.db`, so your real data does not change.

To use it on a phone on the same Wi-Fi, run `npm run build` and `npm start`, then open the Network address it prints. This needs a password, see below.

## Login

`npm run dev` needs no login. Everything else does, and without a password nobody can get in.

1. Run `npm run password` and type a password of at least 12 characters. It prints a line that starts with `PASSWORD_HASH=`.
2. Add that line to `.env.local` on this computer, or to the settings of the server. Never commit it.

A new password logs out every device. Never set `NO_LOGIN` on a real server, because it turns the login off.

All data is in `yearline.db`. Git ignores this file, so back it up yourself. You can also export everything from the Settings page.

## Online version

The app runs on Vercel, and the database is on Turso. Both are in Tokyo (`hnd1` in `vercel.json`), because the app should be close to its database.

Vercel needs three settings, for Production only, saved as Secrets:

- `DATABASE_URL`: from `turso db show yearline --url`
- `DATABASE_AUTH_TOKEN`: from `turso db tokens create yearline`
- `PASSWORD_HASH`: from `npm run password`

`npm run db:upload-copy` makes `upload.db`, a copy of the local database that Turso can import. It does not change `yearline.db`.

The local and online databases are separate and do not sync. After going online, use only the online app for goals and logs.

When a migration is added, put `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in `.env.turso` and run `npm run db:migrate:online` before pushing the code.
