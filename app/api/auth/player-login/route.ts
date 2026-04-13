import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { city } from "@/lib/schema";
import { signPlayerToken, PLAYER_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { password } = await req.json();

  const cityRow = db.select().from(city).where(eq(city.id, 1)).get();
  const playerPassword = cityRow?.playerPassword;

  if (!playerPassword) {
    return NextResponse.json({ error: "Access not configured. Contact your DM." }, { status: 503 });
  }

  if (password !== playerPassword) {
    return NextResponse.json({ error: "Invalid password." }, { status: 401 });
  }

  const token = await signPlayerToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PLAYER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });

  return res;
}
