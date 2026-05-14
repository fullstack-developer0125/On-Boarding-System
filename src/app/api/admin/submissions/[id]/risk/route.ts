import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const rating = body?.rating;
  const rationale = typeof body?.rationale === "string" ? body.rationale.trim() : "";

  if (!["low", "medium", "high"].includes(rating)) {
    return NextResponse.json({ error: "rating must be 'low', 'medium' or 'high'" }, { status: 400 });
  }
  if (!rationale) {
    return NextResponse.json({ error: "Rationale is required" }, { status: 400 });
  }

  try {
    const inv = await db.invitation.findWithSubmissionAndFiles(params.id);
    if (!inv?.submission) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    await db.submissionReview.setRisk(inv.submission.id, rating, rationale);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Update failed" }, { status: 500 });
  }
}
