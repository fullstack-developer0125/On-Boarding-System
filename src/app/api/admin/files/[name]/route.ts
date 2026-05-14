import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { readEncryptedFile } from "@/lib/storage";
import { db } from "@/lib/db";

export async function GET(req: NextRequest, { params }: { params: { name: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const filename = decodeURIComponent(params.name);

  const allowed = await isAllowed(filename);
  if (!allowed) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let buf: Buffer;
  try {
    buf = await readEncryptedFile(filename);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const downloadName = req.nextUrl.searchParams.get("name") || filename.replace(/\.enc$/, "");
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": guessContentType(downloadName),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(downloadName)}"`,
      "Cache-Control": "no-store"
    }
  });
}

async function isAllowed(storedPath: string) {
  return db.files.existsByStoredPath(storedPath);
}

function guessContentType(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return "application/octet-stream";
}
