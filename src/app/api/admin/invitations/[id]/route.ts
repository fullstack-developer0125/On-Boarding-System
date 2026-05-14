import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const inv = await db.invitation.findById(params.id);
    if (!inv) return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    await db.invitation.deleteById(params.id);
    return NextResponse.json({ ok: true, deleted: { id: params.id, clientEmail: inv.clientEmail } });
  } catch (e: any) {
    console.error("[admin/invitations/delete] failed:", e);
    return NextResponse.json({ error: e?.message || "Delete failed" }, { status: 500 });
  }
}
