import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureStorageDir } from "@/lib/storage";
import { htmlToPdf } from "@/lib/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const results: Record<string, string> = {};

  // DB
  try {
    await db.invitation.findByToken("__health_check__");
    results.db = "ok";
  } catch (e: any) {
    results.db = `FAIL: ${e?.message}`;
  }

  // Storage
  try {
    await ensureStorageDir();
    results.storage = "ok";
  } catch (e: any) {
    results.storage = `FAIL: ${e?.message}`;
  }

  // Puppeteer
  try {
    await htmlToPdf("<html><body>health</body></html>");
    results.puppeteer = "ok";
  } catch (e: any) {
    results.puppeteer = `FAIL: ${e?.message}`;
  }

  // Env vars
  results.encryption_key = process.env.ENCRYPTION_KEY?.length === 64 ? "ok" : "MISSING or wrong length";
  results.database_url = process.env.DATABASE_URL ? (process.env.DATABASE_URL.startsWith("file:") ? "sqlite" : "mysql") : "MISSING";
  results.admin_email = process.env.ADMIN_EMAIL ? "set" : "not set";
  results.firm_name = process.env.FIRM_NAME || "(default)";

  const allOk = Object.values(results).every((v) => v === "ok" || !v.startsWith("FAIL"));
  return NextResponse.json(results, { status: allOk ? 200 : 500 });
}
