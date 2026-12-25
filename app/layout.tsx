import { asc, desc } from "drizzle-orm";
import type { Metadata } from "next";
import { IBM_Plex_Mono, Poppins } from "next/font/google";
import { db } from "@/lib/db";
import { today, yearOf } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { Header } from "./components/Header";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-poppins" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-plex-mono" });

export const metadata: Metadata = { title: { default: "Yearline", template: "%s, Yearline" }, description: "Yearly goals, plans, and logs" };

// every page reads the database, so build each page when it is opened
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const allGoals = await db.select({ id: goals.id, year: goals.year, title: goals.title }).from(goals).orderBy(desc(goals.year), asc(goals.sortOrder));
  return (
    <html lang="en" className={`${poppins.variable} ${plexMono.variable}`}>
      <body>
        <Header goals={allGoals} thisYear={yearOf(today())} />
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
