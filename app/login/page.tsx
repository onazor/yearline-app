import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/app/components/LoginForm";
import { Logo } from "@/app/components/Logo";
import { isLoggedIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await isLoggedIn()) redirect("/");
  return <div className="mx-auto mt-[12vh] max-w-xs"><Logo className="mb-4 size-12" /><h1>Log in to Yearline</h1><LoginForm /></div>;
}
