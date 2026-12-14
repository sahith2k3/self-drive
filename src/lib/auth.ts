import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "owncars_admin_session";
export const USER_COOKIE_NAME = "owncars_user_session";
export const VENDOR_COOKIE_NAME = "owncars_vendor_session";

const DEFAULT_USERNAME = "admin";
const DEFAULT_PASSWORD = "owncars1234";

export function getAdminCredentials(): { username: string; password: string } {
  return {
    username: process.env.ADMIN_USERNAME || DEFAULT_USERNAME,
    password: process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD,
  };
}

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || "own-cars-local-dev-secret-change-in-prod";
}

export function signSessionValue(payload: string): string {
  const hmac = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  return `${payload}.${hmac}`;
}

export function verifySignedValue(token: string | undefined, expectedPrefix?: string): string | null {
  if (!token) return null;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  if (expectedPrefix && !payload.startsWith(expectedPrefix)) return null;
  const expected = signSessionValue(payload);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? payload : null;
}

export function createAdminSessionToken(): string {
  return signSessionValue("owner_authenticated");
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  return verifySignedValue(token) === "owner_authenticated";
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function createUserSessionToken(customerId: string): string {
  return signSessionValue(`user:${customerId}`);
}

export async function getAuthenticatedCustomerId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(USER_COOKIE_NAME)?.value;
  const payload = verifySignedValue(token, "user:");
  return payload ? payload.slice("user:".length) : null;
}

export function createVendorSessionToken(vendorId: string): string {
  return signSessionValue(`vendor:${vendorId}`);
}

export async function getAuthenticatedVendorId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
  const payload = verifySignedValue(token, "vendor:");
  return payload ? payload.slice("vendor:".length) : null;
}
