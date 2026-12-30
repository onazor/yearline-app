"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { profile } from "@/lib/schema";

// a picture is a new file, an empty text to remove it, or missing to keep the old one. The browser makes it a small JPEG first
async function readPicture(value: FormDataEntryValue | null) {
  if (value === null) return {};
  if (typeof value === "string") return { data: null };
  const bytes = Buffer.from(await value.arrayBuffer());
  if (bytes.length > 1_000_000 || bytes.subarray(0, 3).toString("hex") !== "ffd8ff") return { error: "This picture cannot be saved. Try another one." };
  return { data: bytes.toString("base64") };
}

export async function saveProfile(form: FormData) {
  await requireLogin();
  const [name, notes] = [String(form.get("name") ?? "").trim(), String(form.get("notes") ?? "").trim().replaceAll("\r\n", "\n")];
  const coverY = Number(form.get("coverY") ?? 50);
  if (name.length > 80) return "Use a name with at most 80 letters.";
  if (notes.length > 2000) return "Use at most 2,000 letters for the notes.";
  if (!(Number.isInteger(coverY) && coverY >= 0 && coverY <= 100)) return "Choose a position from 0 to 100.";
  const [photo, cover] = [await readPicture(form.get("photo")), await readPicture(form.get("cover"))];
  if (photo.error || cover.error) return photo.error ?? cover.error;

  // undefined keeps the picture that is already there
  const values = { name, notes, coverY, photo: photo.data, cover: cover.data };
  await db.insert(profile).values({ id: 1, ...values }).onConflictDoUpdate({ target: profile.id, set: { ...values, version: sql`${profile.version} + 1` } });
  revalidatePath("/");
}
