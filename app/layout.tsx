import { asc, desc } from "drizzle-orm";
import type { Metadata } from "next";
import { IBM_Plex_Mono, Poppins } from "next/font/google";
import { cookies } from "next/headers";
import Link from "next/link";
import { isLoggedIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { today, yearOf } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { Header } from "./components/Header";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-poppins" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-plex-mono" });

export const metadata: Metadata = { title: { default: "Yearline", template: "%s, Yearline" }, description: "Yearly goals, plans, and logs", robots: { index: false, follow: false } };

// every page reads the database, so build each page when it is opened
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const loggedIn = await isLoggedIn();
  const allGoals = !loggedIn ? [] : await db.select({ id: goals.id, year: goals.year, title: goals.title }).from(goals).orderBy(desc(goals.year), asc(goals.sortOrder));
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html lang="en" data-theme={theme} className={`${poppins.variable} ${plexMono.variable}`}>
      <body>
        <a href="#content" className="sr-only focus:not-sr-only focus:block focus:p-3">Skip to content</a>
        {loggedIn && <Header goals={allGoals} thisYear={yearOf(today())} />}
        <main id="content" className="mx-auto max-w-6xl px-4 pt-6 pb-4 sm:px-6">{children}</main>
        {loggedIn && <footer className="mx-auto max-w-6xl px-4 pb-4 text-sm text-muted sm:px-6"><Link href="/settings" className="inline-flex min-h-11 items-center underline">Settings and export</Link></footer>}
      </body>
    </html>
  );
}
