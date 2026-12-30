"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDate } from "@/lib/progress";
import { jobs, profile } from "@/lib/schema";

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
  if (name.length > 120) return "Use at most 120 letters for the name and what you do.";
  if (notes.length > 2000) return "Use at most 2,000 letters for the notes.";
  if (!(Number.isInteger(coverY) && coverY >= 0 && coverY <= 100)) return "Choose a position from 0 to 100.";
  const [photo, cover] = [await readPicture(form.get("photo")), await readPicture(form.get("cover"))];
  if (photo.error || cover.error) return photo.error ?? cover.error;

  // undefined keeps the picture that is already there
  const values = { name, notes, coverY, photo: photo.data, cover: cover.data };
  await db.insert(profile).values({ id: 1, ...values }).onConflictDoUpdate({ target: profile.id, set: { ...values, version: sql`${profile.version} + 1` } });
  revalidatePath("/");
}

// adds a job to the career on Home, or changes the one with this id
export async function saveJob(id: number | null, form: FormData) {
  await requireLogin();
  const [title, startDate, endDate] = ["title", "startDate", "endDate"].map((name) => String(form.get(name) ?? "").trim());
  if (!title || title.length > 100) return "Enter a job with at most 100 letters.";
  if (!isDate(startDate) || (endDate && !isDate(endDate))) return "Enter a valid date.";
  if ([startDate, endDate || startDate].some((date) => date < "1950" || date >= "2101")) return "Use years from 1950 to 2100.";
  if (endDate && endDate < startDate) return "The end cannot be before the start.";
  const values = { title, startDate, endDate: endDate || null };
  if (id === null) await db.insert(jobs).values(values);
  else if (!(await db.update(jobs).set(values).where(eq(jobs.id, id)).returning()).length) return "This was already deleted.";
  revalidatePath("/");
}

export async function deleteJob(id: number) {
  await requireLogin();
  await db.delete(jobs).where(eq(jobs.id, id));
  revalidatePath("/");
}
