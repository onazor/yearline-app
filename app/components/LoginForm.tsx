"use client";

import { useActionState } from "react";
import { logIn } from "@/app/login/actions";
import { ErrorText } from "./ErrorText";

export function LoginForm() {
  const [error, action, pending] = useActionState(logIn, "");
  return (
    <form action={action} className="mt-6">
      <label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="field text-ink" /></label>
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className="button button-primary mt-4 w-full desk:min-h-10">Log in</button>
    </form>
  );
}
