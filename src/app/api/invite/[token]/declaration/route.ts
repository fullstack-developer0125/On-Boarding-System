import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { renderTemplate } from "@/lib/templates";
import { htmlToPdf } from "@/lib/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadFirmLogoDataUrl(): Promise<string> {
  const candidates = [
    process.env.FIRM_LOGO_PATH,
    "public/logo.jpg",
    "public/logo.png",
    "public/logo.jpeg"
  ].filter(Boolean) as string[];
  for (const c of candidates) {
    try {
      const buf = await fs.readFile(path.resolve(process.cwd(), c));
      const ext = path.extname(c).slice(1).toLowerCase();
      const mime = ext === "png" ? "image/png" : "image/jpeg";
      return `data:${mime};base64,${buf.toString("base64")}`;
    } catch { continue; }
  }
  try {
    const { FIRM_LOGO_DATA_URL } = await import("@/lib/firmLogoData");
    return FIRM_LOGO_DATA_URL || "";
  } catch {
    return "";
  }
}

export async function GET(_req: Request, { params }: { params: { token: string } }) {
  let inv;
  try {
    inv = await db.invitation.findByToken(params.token);
  } catch (e: any) {
    return NextResponse.json({ error: `Database error: ${e?.message}` }, { status: 500 });
  }
  if (!inv) return NextResponse.json({ error: "Invalid invitation" }, { status: 404 });

  const ctx = {
    firm: {
      name: process.env.FIRM_NAME || "Kadernani & Company Legal Consultants Ltd",
      address: process.env.FIRM_ADDRESS || "United Arab Emirates",
      email: process.env.FIRM_EMAIL || "",
      phone: process.env.FIRM_PHONE || ""
    },
    invitation: {
      fees: inv.fees,
      paymentTerms: inv.paymentTerms,
      scopeOfWork: inv.scopeOfWork,
      serviceType: inv.serviceType || "",
      internalRef: inv.internalRef || ""
    },
    client: {
      email: inv.clientEmail,
      submitterName: inv.clientName || "[Client Name]",
      isCompany: false
    },
    formData: {},
    signature: {
      dataUrl: "",
      ip: "",
      signedAt: "",
      hash: "",
      userAgent: ""
    },
    firmSignatureUrl: "",
    firmLogoUrl: await loadFirmLogoDataUrl(),
    today: new Date().toISOString().slice(0, 10)
  };

  try {
    const html = await renderTemplate("declaration", ctx);
    const pdf = await htmlToPdf(html);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="declaration.pdf"',
        "Cache-Control": "private, no-store"
      }
    });
  } catch (e: any) {
    return NextResponse.json({ error: `PDF generation failed: ${e?.message}` }, { status: 500 });
  }
}
