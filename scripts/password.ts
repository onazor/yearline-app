import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hashPassword } from "../lib/session.ts";

// the output is muted, so the password never shows on the screen
const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
const input = createInterface({ input: process.stdin, output: muted, terminal: process.stdin.isTTY });

process.stdout.write("New password, at least 12 characters (it stays hidden): ");
const password = await input.question("");
input.close();

if (password.length < 12) {
  console.log("\nThis is too short. Use at least 12 characters.");
  process.exit(1);
}
console.log(`\n\nAdd this to the server settings, and keep it private:\n\nPASSWORD_HASH=${hashPassword(password)}`);
