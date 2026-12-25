import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// PASSWORD_HASH holds a random salt and a hash, never the password. It also signs the session cookie,
// so a new password logs out every device.

const sessionDays = 90;

// development needs no login unless a password is set, and NO_LOGIN=1 is only for tests and the trial app
export const loginIsOff = () => process.env.NO_LOGIN === "1" || (process.env.NODE_ENV === "development" && !process.env.PASSWORD_HASH);

export const hashPassword = (password: string, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;

function isEqual(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function isPassword(password: string) {
  const saved = process.env.PASSWORD_HASH;
  return !!saved && isEqual(hashPassword(password, saved.split(":")[0]), saved);
}

const sign = (expires: string) => createHmac("sha256", process.env.PASSWORD_HASH!).update(expires).digest("hex");

export function createSession(now = Date.now()) {
  const maxAge = sessionDays * 24 * 60 * 60;
  const expires = String(now + maxAge * 1000);
  return { value: `${expires}.${sign(expires)}`, maxAge };
}

export function isSession(value: string | undefined, now = Date.now()) {
  const [expires, signature] = (value ?? "").split(".");
  return !!process.env.PASSWORD_HASH && !!signature && isEqual(signature, sign(expires)) && Number(expires) > now;
}
