import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME        = "dm_session";
const PLAYER_COOKIE_NAME = "player_session";
const secret = new TextEncoder().encode(
  process.env.DM_JWT_SECRET ?? "change-me-in-production"
);

export async function signDmToken(): Promise<string> {
  return new SignJWT({ role: "dm" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyDmToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.role === "dm";
  } catch {
    return false;
  }
}

export async function isDmAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return false;
  return verifyDmToken(token);
}

export async function signPlayerToken(): Promise<string> {
  return new SignJWT({ role: "player" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("30d")
    .sign(secret);
}

export async function verifyPlayerToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.role === "player";
  } catch {
    return false;
  }
}

export async function isPlayerAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  // DM session also grants player access
  const dmToken = cookieStore.get(COOKIE_NAME)?.value;
  if (dmToken && await verifyDmToken(dmToken)) return true;
  const playerToken = cookieStore.get(PLAYER_COOKIE_NAME)?.value;
  if (!playerToken) return false;
  return verifyPlayerToken(playerToken);
}

export { COOKIE_NAME, PLAYER_COOKIE_NAME };
