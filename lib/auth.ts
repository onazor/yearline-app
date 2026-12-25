import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSession, loginIsOff } from "./session.ts";

export const isLoggedIn = async () => loginIsOff() || isSession((await cookies()).get("session")?.value);

// call this first in every page, save action, and export
export async function requireLogin() {
  if (!(await isLoggedIn())) redirect("/login");
}
