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
