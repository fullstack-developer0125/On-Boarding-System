import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { sendMail } from "@/lib/email";

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const inv = await db.invitation.findById(params.id);
  if (!inv) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const url = `${process.env.APP_URL || "http://localhost:3000"}/invite/${inv.token}`;
  const firmName = process.env.FIRM_NAME || "Kadernani & Company";

  const name = inv.clientName || inv.clientEmail.split("@")[0];
  await sendMail({
    to: inv.clientEmail,
    subject: `${firmName} — Reminder: your client onboarding is awaiting`,
    html: `
      <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#1f2937">
        <div style="border-bottom:2px solid #0f3460;padding-bottom:12px;margin-bottom:20px">
          <p style="font-size:13px;font-weight:600;color:#0f3460;margin:0">
            ${escHtml(firmName)}
          </p>
        </div>
        <h2 style="color:#0f3460;font-family:Georgia,serif;font-size:22px;margin:0 0 12px">
          A gentle reminder, ${escHtml(name)}
        </h2>
        <p style="margin:0 0 16px;line-height:1.6">
          We noticed your client onboarding is still pending. Please use the secure link
          below to complete the process at your convenience. The link is unique to you and
          may only be used once.
        </p>
        <p style="margin:0 0 24px;line-height:1.6">
          Once complete, you will immediately receive your signed engagement agreement,
          welcome letter, and Terms of Services by email.
        </p>
        <p style="margin:24px 0">
          <a href="${url}"
             style="background:#0f3460;color:#fff;padding:13px 22px;border-radius:7px;
                    text-decoration:none;display:inline-block;font-weight:600;font-size:14px">
            Continue onboarding →
          </a>
        </p>
        <p style="font-size:12px;color:#6b7280;margin:16px 0 0">
          If the button does not work, copy and paste this link:<br/>
          <a href="${url}" style="color:#0f3460;word-break:break-all">${url}</a>
        </p>
        <p style="font-size:12px;color:#6b7280;margin-top:28px;border-top:1px solid #e5e7eb;padding-top:16px">
          — ${escHtml(firmName)}
        </p>
      </div>`,
    text: `A gentle reminder: your client onboarding is still pending. Please complete it here: ${url}`
  });

  return NextResponse.json({ ok: true });
}

function escHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
