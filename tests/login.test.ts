import { globSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createSession, hashPassword, isPassword, isSession, loginIsOff } from "../lib/session.ts";

afterEach(() => vi.unstubAllEnvs());

describe("sessions", () => {
  test("only the right password works", () => {
    vi.stubEnv("PASSWORD_HASH", hashPassword("correct password"));
    expect(isPassword("correct password")).toBe(true);
    expect(isPassword("wrong password")).toBe(false);
    expect(isPassword("")).toBe(false);
  });

  test("a session ends after 90 days and cannot be changed", () => {
    vi.stubEnv("PASSWORD_HASH", hashPassword("correct password"));
    const day = 24 * 60 * 60 * 1000;
    const { value } = createSession(0);
    expect(isSession(value, 89 * day)).toBe(true);
    expect(isSession(value, 91 * day)).toBe(false);
    const [expires, signature] = value.split(".");
    for (const wrong of [undefined, "", expires, `${expires}.`, `${Number(expires) + day}.${signature}`, `${expires}.${"0".repeat(64)}`]) expect(isSession(wrong, 0)).toBe(false);
  });

  test("a new password ends old sessions", () => {
    vi.stubEnv("PASSWORD_HASH", hashPassword("old password"));
    const { value } = createSession();
    vi.stubEnv("PASSWORD_HASH", hashPassword("new password"));
    expect(isSession(value)).toBe(false);
  });

  test("a server without a password lets nobody in", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PASSWORD_HASH", "");
    vi.stubEnv("NO_LOGIN", "");
    expect(loginIsOff()).toBe(false);
    expect(isPassword("")).toBe(false);
    expect(isSession("9999999999999.abc")).toBe(false);
  });
});

test("every page, save action, and export checks the login", () => {
  const files = [...globSync("app/**/page.tsx"), ...globSync("app/**/route.ts")].filter((f) => !f.startsWith("app/login"));
  expect(files.length).toBeGreaterThanOrEqual(11);
  for (const file of files) expect(readFileSync(file, "utf8"), file).toContain("await requireLogin();");
  const actions = readFileSync("app/actions.ts", "utf8").split("export async function ").slice(1);
  expect(actions.length).toBeGreaterThanOrEqual(16);
  for (const action of actions) expect(action.split("\n")[1], action.split("(")[0]).toBe("  await requireLogin();");
});
