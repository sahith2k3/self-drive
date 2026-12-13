import { NextResponse } from "next/server";
import { getMasterData, getPlatformSettings } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    masterData: getMasterData(),
    settings: getPlatformSettings(),
  });
}
