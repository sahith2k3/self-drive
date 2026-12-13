import { NextRequest, NextResponse } from "next/server";
import {
  USER_COOKIE_NAME,
  createUserSessionToken,
  getAuthenticatedCustomerId,
} from "@/lib/auth";
import {
  findOrCreateCustomerByPhone,
  getCustomerById,
  listBookingsByCustomer,
  updateCustomerProfile,
} from "@/lib/db";
import type { Customer } from "@/lib/types";

const DEMO_OTP = process.env.DEMO_OTP_CODE || "123456";

export async function GET() {
  const customerId = await getAuthenticatedCustomerId();
  if (!customerId) {
    return NextResponse.json({ authenticated: false, customer: null, bookings: [] });
  }
  const customer = getCustomerById(customerId);
  if (!customer) {
    return NextResponse.json({ authenticated: false, customer: null, bookings: [] });
  }
  const bookings = listBookingsByCustomer(customer.id);
  return NextResponse.json({ authenticated: true, customer, bookings });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    action?: "send_otp" | "verify_otp";
    phone?: string;
    otp?: string;
    fullName?: string;
  };

  if (!body.phone?.trim()) {
    return NextResponse.json({ error: "Mobile number is required" }, { status: 400 });
  }

  if (body.action === "send_otp") {
    return NextResponse.json({
      sent: true,
      demoHint: `Demo OTP sent to ${body.phone}. Use ${DEMO_OTP}.`,
    });
  }

  if (body.otp?.trim() !== DEMO_OTP) {
    return NextResponse.json(
      { error: `Invalid OTP. Use demo code ${DEMO_OTP}.` },
      { status: 401 }
    );
  }

  const customer = findOrCreateCustomerByPhone(body.phone, body.fullName);
  if (customer.isBlocked) {
    return NextResponse.json(
      { error: "This account is blocked by Admin. Contact support." },
      { status: 403 }
    );
  }

  const res = NextResponse.json({ authenticated: true, customer });
  res.cookies.set(USER_COOKIE_NAME, createUserSessionToken(customer.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function PATCH(req: NextRequest) {
  const customerId = await getAuthenticatedCustomerId();
  if (!customerId) {
    return NextResponse.json({ error: "Please log in first" }, { status: 401 });
  }

  const body = (await req.json()) as {
    fullName?: string;
    email?: string;
    city?: string;
    licenseNumber?: string;
    govtIdType?: Customer["govtIdType"];
    licenseImagePath?: string;
    govtIdImagePath?: string;
  };

  const updated = updateCustomerProfile(customerId, body);
  if (!updated) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }
  return NextResponse.json({ customer: updated });
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(USER_COOKIE_NAME);
  return res;
}
