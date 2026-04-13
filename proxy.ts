import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const DM_COOKIE     = "dm_session";
const PLAYER_COOKIE = "player_session";
const secret = new TextEncoder().encode(
  process.env.DM_JWT_SECRET ?? "change-me-in-production"
);

async function hasDmSession(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(DM_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.role === "dm";
  } catch {
    return false;
  }
}

async function hasPlayerSession(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(PLAYER_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.role === "player";
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Protect /admin routes (but not /admin/login itself)
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    if (!await hasDmSession(req)) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  }

  // Protect /api/admin/* routes
  if (pathname.startsWith("/api/admin")) {
    if (!await hasDmSession(req)) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }
  }

  // Protect the player-facing map page
  if (pathname === "/") {
    if (!await hasDmSession(req) && !await hasPlayerSession(req)) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  return NextResponse.next();
}

