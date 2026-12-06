import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createBlockedSlot, deleteBlockedSlot } from "@/lib/db";

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    vehicleId?: string;
    startAt?: string;
    endAt?: string;
    reason?: "maintenance" | "cleaning" | "owner_use";
    notes?: string;
  };

  if (!body.vehicleId || !body.startAt || !body.endAt || !body.reason) {
    return NextResponse.json({ error: "Missing block fields" }, { status: 400 });
  }

  const res = createBlockedSlot({
    vehicleId: body.vehicleId,
    startAt: body.startAt,
    endAt: body.endAt,
    reason: body.reason,
    notes: body.notes,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 409 });
  }

  return NextResponse.json({ slot: res.slot }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const deleted = deleteBlockedSlot(id);
  return NextResponse.json({ deleted });
}
