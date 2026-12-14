import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getAdminCredentials,
  isAdminAuthenticated,
} from "@/lib/admin-auth";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { username?: string; password?: string };
  const creds = getAdminCredentials();

  const validUser = body.username?.trim().toLowerCase() === creds.username.toLowerCase();
  const validPass = body.password === creds.password;

  if (!validUser || !validPass) {
    return NextResponse.json(
      { error: "Invalid username or password. Demo login: admin / owncars1234" },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ authenticated: true });
  res.cookies.set(ADMIN_COOKIE_NAME, createAdminSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
