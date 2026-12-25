# Yearline

A personal app for yearly goals, plans, and logs.

```
npm install
npm run db:setup   # create the database and load the 2027 goals
npm run dev        # open http://localhost:3000
```

To try the app as if today is January 15, 2027, run `npm run try` and open http://localhost:3001. It uses a separate database, `try.db`, so your real data does not change.

To use it on a phone on the same Wi-Fi, run `npm run build` and `npm start`, then open the Network address it prints. There is no login yet, so anyone on that Wi-Fi can open it too.

All data is in `yearline.db`. Git ignores this file, so back it up yourself. You can also export everything from the Settings page.
