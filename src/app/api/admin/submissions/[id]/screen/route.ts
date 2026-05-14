import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { screenName } from "@/lib/sanctionsCheck";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const inv = await db.invitation.findWithSubmissionAndFiles(params.id);
  if (!inv?.submission) return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  const submissionId = inv.submission.id;

  let formData: any;
  try { formData = JSON.parse(inv.submission.formData); } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 500 });
  }

  const isCompany = formData.legalStatus === "company";
  const targetName = isCompany ? formData.company?.legalName : formData.individual?.fullName;
  if (!targetName) return NextResponse.json({ error: "No name to screen" }, { status: 400 });

  try {
    const result = await screenName(targetName, isCompany ? "Company" : "Person");
    const json = JSON.stringify({ ...result, runAt: new Date().toISOString() });
    await db.submissionReview.setScreening(submissionId, json);
    return NextResponse.json({ ok: true, result });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Screening failed" }, { status: 500 });
  }
}
