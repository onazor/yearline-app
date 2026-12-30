import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ThemeSelect } from "@/app/components/ThemeSelect";
import { logOut } from "@/app/login/actions";
import { requireLogin } from "@/lib/auth";
import { loginIsOff } from "@/lib/session";

export const metadata: Metadata = { title: "Settings and export" };

export default async function SettingsPage() {
  await requireLogin();
  const theme = (await cookies()).get("theme")?.value ?? "";
  return (
    <div className="page">
      <h1>Settings and export</h1>
      <section aria-label="Theme" className="mt-8"><h2 className="mb-2">Theme</h2><ThemeSelect theme={theme} /></section>
      <section aria-label="Export" className="mt-10">
        <h2 className="mb-2">Export</h2>
        <ul>
          <li className="row py-2"><a href="/export/json" download className="inline-flex min-h-11 items-center font-medium underline">Download all data as JSON</a><p className="text-sm text-muted">Goals, targets, steps, logs, reviews, expenses, limits, and food. Keep this file as a backup.</p></li>
          <li className="row py-2"><a href="/export/csv" download className="inline-flex min-h-11 items-center font-medium underline">Download logs as CSV</a><p className="text-sm text-muted">One row for each log, to open in Excel or Google Sheets.</p></li>
          <li className="row py-2"><a href="/export/expenses" download className="inline-flex min-h-11 items-center font-medium underline">Download expenses as CSV</a><p className="text-sm text-muted">One row for each expense, with the same columns as in Notion.</p></li>
          <li className="row py-2"><a href="/export/food" download className="inline-flex min-h-11 items-center font-medium underline">Download food log as CSV</a><p className="text-sm text-muted">One row for each dish or drink, with what is in it.</p></li>
        </ul>
      </section>
      {!loginIsOff() && <section aria-label="Login" className="mt-10"><h2 className="mb-2">Login</h2><form action={logOut}><button className="button">Log out on this device</button></form></section>}
    </div>
  );
}
