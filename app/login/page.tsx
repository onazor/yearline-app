import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/app/components/LoginForm";
import { isLoggedIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await isLoggedIn()) redirect("/");
  return <div className="mx-auto mt-[12vh] max-w-xs"><h1>Log in to Yearline</h1><LoginForm /></div>;
}
