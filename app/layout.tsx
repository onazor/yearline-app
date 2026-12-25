import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Yearline", description: "Yearly goals, plans, and logs" };

// every page reads the database, so build each page when it is opened
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
