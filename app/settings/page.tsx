import type { Metadata } from "next";
import { cookies } from "next/headers";
import { checkedCalendar, cutlery, DownloadIcon, Icon, incoming, table } from "@/app/components/Icon";
import { ThemePicker } from "@/app/components/ThemePicker";
import { logOut } from "@/app/login/actions";
import { requireLogin } from "@/lib/auth";
import { loginIsOff } from "@/lib/session";

export const metadata: Metadata = { title: "Settings and export" };

const files = [
  { href: "/export/csv", icon: checkedCalendar, name: "Goal logs", about: "One row for each log", label: "Download logs as CSV" },
  { href: "/export/expenses", icon: table, name: "Expenses", about: "One row for each expense, with the same columns as in Notion", label: "Download expenses as CSV" },
  { href: "/export/income", icon: incoming, name: "Income", about: "One row for each payment, with the same columns as in Notion", label: "Download income as CSV" },
  { href: "/export/food", icon: cutlery, name: "Food log", about: "One row for each dish or drink, and what is in it", label: "Download food log as CSV" },
];

export default async function SettingsPage() {
  await requireLogin();
  const theme = (await cookies()).get("theme")?.value ?? "";
  return (
    <div className="page">
      <h1>Settings and export</h1>
      <section aria-label="Theme" className="mt-8">
        <h2>Theme</h2>
        <p className="mb-3 text-sm text-muted">Only for this device, so your phone and laptop can differ.</p>
        <ThemePicker theme={theme} />
      </section>
      <section aria-label="Backup" className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h2>Backup</h2>
          <p className="text-sm text-muted">Everything in one JSON file: goals, reviews, expenses, limits, income, food, your profile, and your career.</p>
        </div>
        <a href="/export/json" download aria-label="Download backup of all data as JSON" className="button button-primary"><DownloadIcon />Download backup</a>
      </section>
      <section aria-label="Spreadsheets" className="mt-10">
        <h2>Spreadsheets</h2>
        <p className="mb-2 text-sm text-muted">CSV files, to open in Excel or Google Sheets.</p>
        <ul className="border-t border-line">
          {files.map((f) => (
            <li key={f.href} className="row flex items-center gap-3 py-2.5">
              <Icon path={f.icon} />
              <div className="min-w-0 flex-1"><p className="font-medium">{f.name}</p><p className="text-sm text-muted">{f.about}</p></div>
              <a href={f.href} download aria-label={f.label} className="button inline-flex shrink-0 items-center">Download</a>
            </li>
          ))}
        </ul>
      </section>
      {!loginIsOff() && (
        <section aria-label="Login" className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div>
            <h2>Login</h2>
            <p className="text-sm text-muted">You need your password to log in again.</p>
          </div>
          <form action={logOut}><button className="button">Log out on this device</button></form>
        </section>
      )}
    </div>
  );
}
