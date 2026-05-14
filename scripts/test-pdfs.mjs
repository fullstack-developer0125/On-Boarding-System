// Generate sample PDFs locally to verify quality before deployment.
// Usage: node scripts/test-pdfs.mjs
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import Handlebars from "handlebars";
import PDFDocument from "pdfkit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "test-output");

Handlebars.registerHelper("eq", (a, b) => a === b);
Handlebars.registerHelper("formatDate", (d) => {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
});

async function renderTemplate(name, ctx) {
  const raw = await fs.readFile(path.join(ROOT, "templates", `${name}.html`), "utf8");
  return Handlebars.compile(raw)(ctx);
}

// Inline copy of pdf.ts logic (simplified)
const COLORS = {
  primary: "#0f3460", text: "#1a1a1a", meta: "#555555",
  light: "#888888", rule: "#e0e0e0", bg: "#fafafa",
  bgAccent: "#f4f6fa", border: "#e5e7eb", green: "#0a7c2f"
};

function decodeEntities(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—")
    .replace(/&copy;/g, "©").replace(/&hellip;/g, "…").replace(/&rsquo;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)));
}

function stripTags(s) {
  return decodeEntities(s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "").replace(/[ \t]+/g, " ")
    .replace(/[ \t]*\n[ \t]*/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
}

// Just basic rendering for test - mimic pdf.ts output
async function htmlToPdf(html) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margins: { top: 56, bottom: 56, left: 56, right: 56 }});
      const chunks = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // Naive HTML rendering: extract body, parse tags
      const body = (html.match(/<body[^>]*>([\s\S]*?)<\/body>/i) || [, html])[1];

      // Header (firm)
      const firm = body.match(/<div\s+class="firm-header"[^>]*>\s*<div\s+class="name"[^>]*>([^<]+)<\/div>\s*<div\s+class="meta"[^>]*>([^<]+)<\/div>/);
      if (firm) {
        doc.font("Times-Bold").fontSize(15).fillColor(COLORS.primary).text(stripTags(firm[1]));
        doc.font("Times-Roman").fontSize(9.5).fillColor(COLORS.meta).text(stripTags(firm[2]));
        doc.strokeColor(COLORS.primary).lineWidth(1.5).moveTo(doc.page.margins.left, doc.y + 4).lineTo(doc.page.width - doc.page.margins.right, doc.y + 4).stroke();
        doc.moveDown(0.8);
      }

      // h1
      const h1 = body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
      if (h1) {
        doc.moveDown(0.3);
        doc.font("Times-Bold").fontSize(18).fillColor(COLORS.primary).text(stripTags(h1[1]), { align: "center" });
        doc.moveDown(0.3);
      }

      // Process h2/p/h3 in order
      const tagRegex = /<(h2|h3|p)([^>]*)>([\s\S]*?)<\/\1>/g;
      let m;
      while ((m = tagRegex.exec(body))) {
        const tag = m[1];
        const text = stripTags(m[3]);
        if (!text) continue;
        if (tag === "h2") {
          doc.moveDown(0.5);
          doc.font("Times-Bold").fontSize(13).fillColor(COLORS.primary).text(text);
          doc.moveDown(0.1);
        } else if (tag === "h3") {
          doc.moveDown(0.3);
          doc.font("Times-Bold").fontSize(11).fillColor(COLORS.primary).text(text);
        } else if (tag === "p") {
          doc.font("Times-Roman").fontSize(10.5).fillColor(COLORS.text).text(text, { align: "justify" });
          doc.moveDown(0.3);
        }
      }

      // Tables
      const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/g;
      let tm;
      while ((tm = tableRegex.exec(body))) {
        const inner = tm[1];
        const headers = [];
        const headRe = /<th[^>]*>([\s\S]*?)<\/th>/g;
        let hm;
        while ((hm = headRe.exec(inner))) headers.push(stripTags(hm[1]));
        const rows = [];
        const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
        let rm;
        while ((rm = rowRe.exec(inner))) {
          if (/<th\b/i.test(rm[1])) continue;
          const cells = [];
          const cellRe = /<td[^>]*>([\s\S]*?)<\/td>/g;
          let cm;
          while ((cm = cellRe.exec(rm[1]))) cells.push(stripTags(cm[1]));
          if (cells.length) rows.push(cells);
        }
        // Render table
        const xLeft = doc.page.margins.left;
        const xRight = doc.page.width - doc.page.margins.right;
        const totalW = xRight - xLeft;
        const colCount = Math.max(headers.length, rows[0]?.length || 1);
        const colW = totalW / colCount;
        if (headers.length) {
          const hy = doc.y;
          doc.rect(xLeft, hy, totalW, 16).fillColor(COLORS.bgAccent).fill();
          doc.font("Times-Bold").fontSize(9).fillColor(COLORS.primary);
          headers.forEach((h, idx) => {
            doc.text(h, xLeft + idx * colW + 4, hy + 4, { width: colW - 8 });
          });
          doc.y = hy + 16;
        }
        doc.font("Times-Roman").fontSize(9).fillColor(COLORS.text);
        rows.forEach((row) => {
          const ry = doc.y;
          let maxH = 16;
          row.forEach((cell, idx) => {
            const h = doc.heightOfString(cell, { width: colW - 8 });
            if (h + 8 > maxH) maxH = h + 8;
          });
          if (doc.y + maxH > doc.page.height - 60) doc.addPage();
          row.forEach((cell, idx) => {
            doc.text(cell, xLeft + idx * colW + 4, ry + 4, { width: colW - 8 });
          });
          doc.strokeColor("#e0e0e0").lineWidth(0.4).rect(xLeft, ry, totalW, maxH).stroke();
          for (let c = 1; c < colCount; c++) {
            const cx = xLeft + c * colW;
            doc.moveTo(cx, ry).lineTo(cx, ry + maxH).stroke();
          }
          doc.y = ry + maxH;
        });
        doc.moveDown(0.4);
      }

      doc.end();
    } catch (e) { reject(e); }
  });
}

const ctx = {
  firm: {
    name: "Kadernani & Company Legal Consultants Ltd",
    address: "United Arab Emirates",
    email: "info@kadernanilaw.com",
    phone: "+971 50 859 5327"
  },
  invitation: {
    fees: "Professional Legal Services will be billed at a fixed rate of AED 6,500 (Six Thousand Five Hundred) plus VAT. This fee covers 3 hours for all legal work based on the extent of the work required for the legal notice.",
    paymentTerms: "Government & Translation Fees will be billed when needed. All professional fees are payable in advance and are non-refundable. Overdue invoices may incur interest at 1% per month.",
    scopeOfWork: "Review of contractual arrangements with the Client's subcontractor concerning the legal notice, and the issuance of legal correspondence (up to 3 hours).",
    serviceType: "Legal Consultancy",
    internalRef: "DLCC / 1400 / LN / 04 / 2026"
  },
  client: {
    email: "info@dlccuae.com",
    submitterName: "DLCC Building Contracting LLC — Mrs. Penka Ivanova Tomova",
    isCompany: true,
    address: "Dubai, United Arab Emirates"
  },
  formData: { legalStatus: "company" },
  signature: {
    dataUrl: "",
    ip: "203.0.113.42",
    signedAt: new Date().toISOString(),
    hash: "a1b2c3d4e5f6789abcdef0123456789abcdef0123456789abcdef0123456789abc",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
  },
  firmSignatureUrl: "",
  today: new Date().toISOString().slice(0, 10)
};

await fs.mkdir(OUT, { recursive: true });

for (const name of ["engagement-agreement", "welcome-letter", "terms-of-services", "declaration"]) {
  console.log(`Rendering ${name}...`);
  const html = await renderTemplate(name, ctx);
  const pdf = await htmlToPdf(html);
  const outPath = path.join(OUT, `${name}.pdf`);
  await fs.writeFile(outPath, pdf);
  const stat = await fs.stat(outPath);
  console.log(`  → ${outPath} (${(stat.size / 1024).toFixed(1)} KB)`);
}

console.log("\n✅ Sample PDFs generated in test-output/");
