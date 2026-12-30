import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { profile } from "@/lib/schema";

// the photo and the cover of Home. The address has the version of the profile, so a browser can keep the picture
export async function GET(_: Request, { params }: RouteContext<"/profile/[picture]">) {
  await requireLogin();
  const { picture } = await params;
  const column = picture === "photo" ? profile.photo : picture === "cover" ? profile.cover : null;
  const [row] = column ? await db.select({ data: column }).from(profile) : [];
  if (!row?.data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" } });
}
