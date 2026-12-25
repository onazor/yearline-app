"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, isPassword } from "@/lib/session";

// after 10 wrong passwords, nobody can log in for 15 minutes. Devices that are already logged in keep working.
// Vercel can run more than one copy of the app, and each copy counts on its own, so the password must also be long.
const maxFailures = 10;
const waitTime = 15 * 60 * 1000;
let failures: number[] = [];

export async function logIn(_: string, form: FormData) {
  if (!process.env.PASSWORD_HASH) return "No password is set yet. Run npm run password and add the result to the server settings.";
  failures = failures.filter((time) => time > Date.now() - waitTime);
  if (failures.length >= maxFailures) return "Too many wrong passwords. Try again in 15 minutes.";
  if (!isPassword(String(form.get("password") ?? ""))) {
    failures.push(Date.now());
    return "This password is not correct.";
  }
  failures = [];
  const { value, maxAge } = createSession();
  // hosting services handle HTTPS in front of the app, and say so in this header
  const secure = (await headers()).get("x-forwarded-proto")?.split(",")[0] === "https";
  (await cookies()).set("session", value, { maxAge, secure, httpOnly: true, sameSite: "lax", path: "/" });
  redirect("/");
}

export async function logOut() {
  (await cookies()).delete("session");
  redirect("/login");
}
