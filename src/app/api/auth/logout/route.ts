import { NextResponse } from "next/server";
import { sessionCookie, viewCookie } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 0, path: "/" });
  response.cookies.delete(viewCookie);
  return response;
}
