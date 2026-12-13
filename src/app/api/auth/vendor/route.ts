import { NextRequest, NextResponse } from "next/server";
import {
  VENDOR_COOKIE_NAME,
  createVendorSessionToken,
  getAuthenticatedVendorId,
} from "@/lib/auth";
import { createVendorAccount, getVendorById, getVendorByIdentifier } from "@/lib/db";

const DEMO_VENDOR_PASSWORD = process.env.DEMO_VENDOR_PASSWORD || "vendor1234";

export async function GET() {
  const vendorId = await getAuthenticatedVendorId();
  if (!vendorId) {
    return NextResponse.json({ authenticated: false, vendor: null });
  }
  const vendor = getVendorById(vendorId);
  if (!vendor) {
    return NextResponse.json({ authenticated: false, vendor: null });
  }
  return NextResponse.json({ authenticated: true, vendor });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    action?: "login" | "register";
    identifier?: string;
    password?: string;
    businessName?: string;
    ownerName?: string;
    phone?: string;
    email?: string;
    city?: string;
    idProofPath?: string;
    addressProofPath?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    bankIfsc?: string;
  };

  if (body.action === "register") {
    if (!body.businessName || !body.ownerName || !body.phone || !body.email) {
      return NextResponse.json(
        { error: "Business name, owner name, phone, and email are required." },
        { status: 400 }
      );
    }

    const created = createVendorAccount({
      businessName: body.businessName,
      ownerName: body.ownerName,
      phone: body.phone,
      email: body.email,
      city: body.city || "Bengaluru",
      idProofPath: body.idProofPath,
      addressProofPath: body.addressProofPath,
      bankAccountName: body.bankAccountName,
      bankAccountNumber: body.bankAccountNumber,
      bankIfsc: body.bankIfsc,
    });

    if (!created.ok) {
      return NextResponse.json({ error: created.error }, { status: 409 });
    }

    const res = NextResponse.json({ authenticated: true, vendor: created.vendor }, { status: 201 });
    res.cookies.set(VENDOR_COOKIE_NAME, createVendorSessionToken(created.vendor.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  // Login flow
  if (!body.identifier?.trim() || !body.password) {
    return NextResponse.json(
      { error: "Email/mobile and password are required." },
      { status: 400 }
    );
  }

  const vendor = getVendorByIdentifier(body.identifier);
  if (!vendor || body.password !== DEMO_VENDOR_PASSWORD) {
    return NextResponse.json(
      { error: "Invalid vendor credentials. Demo: vendor@koradrive.in / vendor1234" },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ authenticated: true, vendor });
  res.cookies.set(VENDOR_COOKIE_NAME, createVendorSessionToken(vendor.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(VENDOR_COOKIE_NAME);
  return res;
}
