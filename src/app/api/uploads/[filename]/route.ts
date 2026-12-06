import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getUploadDir } from "@/lib/storage-paths";

const UPLOAD_DIR = getUploadDir();

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin authentication required to view KYC files" }, { status: 401 });
  }

  const { filename } = await context.params;
  const safeName = path.basename(filename);
  const fullPath = path.join(UPLOAD_DIR, safeName);

  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType =
    ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".webp"
        ? "image/webp"
        : ext === ".pdf"
          ? "application/pdf"
          : "image/png";

  const data = fs.readFileSync(fullPath);
  return new NextResponse(data, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=300",
    },
  });
}
