import { asc, desc } from "drizzle-orm";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { isLoggedIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { Header } from "./components/Header";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Yearline", template: "%s, Yearline" }, description: "Yearly goals, plans, and logs", robots: { index: false, follow: false } };

// the bar of a phone browser gets the color of the menu
export async function generateViewport(): Promise<Viewport> {
  const theme = (await cookies()).get("theme")?.value;
  const [light, dark] = ["#f8f8f7", "#202020"];
  return { themeColor: theme === "device" ? [{ media: "(prefers-color-scheme: light)", color: light }, { media: "(prefers-color-scheme: dark)", color: dark }] : theme === "dark" ? dark : light };
}

// every page reads the database, so build each page when it is opened
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const loggedIn = await isLoggedIn();
  const allGoals = !loggedIn ? [] : await db.select({ id: goals.id, year: goals.year, title: goals.title }).from(goals).orderBy(desc(goals.year), asc(goals.sortOrder));
  const store = await cookies();
  const theme = store.get("theme")?.value;
  return (
    <html lang="en" data-theme={theme}>
      <body className={loggedIn ? "transition-[padding] duration-200 motion-reduce:transition-none lg:pl-12 lg:has-[[data-open=true]]:pl-60" : ""}>
        <a href="#content" className="sr-only focus:not-sr-only focus:block focus:p-3">Skip to content</a>
        {loggedIn && <Header goals={allGoals} now={today()} startsOpen={store.get("sidebar")?.value !== "closed"} />}
        {/* Home sets its own width, so its cover fills the window */}
        <main id="content" className="mx-auto max-w-6xl px-4 pt-6 pb-8 has-data-wide:max-w-none has-data-wide:px-0 has-data-wide:pt-0 sm:px-8 lg:pt-8 lg:pb-4">{children}</main>
        {loggedIn && <footer className="px-4 pb-4 sm:px-8 lg:hidden"><Link href="/settings" className="link">Settings and export</Link></footer>}
      </body>
    </html>
  );
}
