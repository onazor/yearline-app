import { NextResponse, type NextRequest } from "next/server";
import { isSession, loginIsOff } from "@/lib/session";

// the first check for every request, requireLogin is the second one inside each page and action
export function proxy(request: NextRequest) {
  if (loginIsOff() || request.nextUrl.pathname === "/login" || isSession(request.cookies.get("session")?.value)) return NextResponse.next();
  if (request.method !== "GET") return new NextResponse("Log in first.", { status: 401 });
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = { matcher: "/((?!_next/static).*)" };
