import type { Metadata } from "next";
import { IBM_Plex_Mono, Poppins } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-poppins" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-plex-mono" });

export const metadata: Metadata = { title: { default: "Yearline", template: "%s, Yearline" }, description: "Yearly goals, plans, and logs" };

// every page reads the database, so build each page when it is opened
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} ${plexMono.variable}`}>
      <body>
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-3xl items-center px-4 sm:px-6"><Link href="/" className="py-3 font-bold">Yearline</Link></div>
        </header>
        <main className="mx-auto max-w-3xl px-4 pt-6 pb-24 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
