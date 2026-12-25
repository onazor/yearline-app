import { asc, desc } from "drizzle-orm";
import type { Metadata } from "next";
import { Encode_Sans } from "next/font/google";
import { cookies } from "next/headers";
import Link from "next/link";
import { isLoggedIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { Header } from "./components/Header";
import "./globals.css";

// one variable font: its wide form is used for headings and its narrow form for figures
const encodeSans = Encode_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-encode-sans" });

export const metadata: Metadata = { title: { default: "Yearline", template: "%s, Yearline" }, description: "Yearly goals, plans, and logs", robots: { index: false, follow: false } };

// every page reads the database, so build each page when it is opened
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const loggedIn = await isLoggedIn();
  const allGoals = !loggedIn ? [] : await db.select({ id: goals.id, year: goals.year, title: goals.title }).from(goals).orderBy(desc(goals.year), asc(goals.sortOrder));
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en" data-theme={theme} className={encodeSans.variable}>
      <body>
        <a href="#content" className="sr-only focus:not-sr-only focus:block focus:p-3">Skip to content</a>
        {loggedIn && <Header goals={allGoals} now={today()} />}
        <main id="content" className="mx-auto max-w-6xl px-4 pt-6 pb-6 sm:px-6">{children}</main>
        {loggedIn && <footer className="mx-auto max-w-6xl px-4 pb-4 text-sm text-muted sm:px-6"><Link href="/settings" className="link">Settings and export</Link></footer>}
      </body>
    </html>
  );
}
