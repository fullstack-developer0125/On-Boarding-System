import PDFDocument from "pdfkit";

const COLORS = {
  primary: "#0f3460",
  text: "#1a1a1a",
  meta: "#555555",
  light: "#888888",
  rule: "#e0e0e0",
  bg: "#fafafa",
  bgAccent: "#f4f6fa",
  border: "#e5e7eb",
  green: "#0a7c2f"
};

type Token =
  | { kind: "logo"; src: string }
  | { kind: "h1"; text: string; align?: "left" | "center" }
  | { kind: "h2"; text: string }
  | { kind: "h3"; text: string }
  | { kind: "p"; runs: Run[]; align?: "left" | "center" | "right" | "justify"; italic?: boolean; small?: boolean }
  | { kind: "ol"; items: Run[][]; alpha: boolean }
  | { kind: "ul"; items: Run[][] }
  | { kind: "image"; src: string }
  | { kind: "rule" }
  | { kind: "spacer"; size: number }
  | { kind: "block"; tone: "info" | "subtle" | "audit"; tokens: Token[] }
  | { kind: "row"; cells: { label: string; value: Run[] }[] }
  | { kind: "table"; headers: string[]; rows: string[][]; widths?: number[] }
  | { kind: "signatures"; blocks: { role: string; name: string; sub?: string; img?: string }[] }
  | { kind: "footer"; text: string };

type Run = { text: string; bold?: boolean; italic?: boolean; mono?: boolean; color?: string };

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&copy;/g, "©")
    .replace(/&hellip;/g, "…")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(parseInt(n, 10)));
}

function stripTags(s: string): string {
  return decodeEntities(
    s
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

function parseRuns(html: string): Run[] {
  const runs: Run[] = [];
  let i = 0;
  let stack: { bold: boolean; italic: boolean; mono: boolean; color?: string }[] = [
    { bold: false, italic: false, mono: false }
  ];
  let buf = "";
  const flush = () => {
    if (!buf) return;
    const top = stack[stack.length - 1];
    runs.push({ text: decodeEntities(buf), bold: top.bold, italic: top.italic, mono: top.mono, color: top.color });
    buf = "";
  };
  while (i < html.length) {
    if (html[i] === "<") {
      const end = html.indexOf(">", i);
      if (end < 0) break;
      const tag = html.slice(i + 1, end).trim();
      const lc = tag.toLowerCase();
      if (lc === "br" || lc === "br/" || lc === "br /") {
        flush();
        runs.push({ text: "\n" });
      } else if (lc === "strong" || lc === "b") {
        flush();
        const t = { ...stack[stack.length - 1], bold: true };
        stack.push(t);
      } else if (lc === "em" || lc === "i") {
        flush();
        const t = { ...stack[stack.length - 1], italic: true };
        stack.push(t);
      } else if (lc.startsWith("span")) {
        flush();
        const styleMatch = tag.match(/style\s*=\s*"([^"]*)"/i);
        const style = styleMatch ? styleMatch[1] : "";
        const mono = /font-family\s*:\s*monospace/i.test(style);
        const colorMatch = style.match(/color\s*:\s*(#[0-9a-fA-F]+|[a-z]+)/);
        const classMatch = tag.match(/class\s*=\s*"([^"]*)"/i);
        const cls = classMatch ? classMatch[1] : "";
        const isChecked = /\bchecked\b/.test(cls);
        const t = {
          ...stack[stack.length - 1],
          mono,
          color: isChecked ? COLORS.green : (colorMatch ? colorMatch[1] : stack[stack.length - 1].color)
        };
        if (isChecked) (t as any).bold = true;
        stack.push(t);
      } else if (lc === "/strong" || lc === "/b" || lc === "/em" || lc === "/i" || lc === "/span") {
        flush();
        if (stack.length > 1) stack.pop();
      }
      // ignore other tags
      i = end + 1;
    } else {
      buf += html[i++];
    }
  }
  flush();
  return runs.filter((r) => r.text.length > 0);
}

function tokenizeBody(html: string): Token[] {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : html;
  const tokens: Token[] = [];
  let i = 0;
  let firmHeader: { name: string; meta: string } | null = null;

  while (i < body.length) {
    const remaining = body.slice(i);

    if (/^\s*$/.test(remaining)) break;

    const skipSpace = remaining.match(/^\s+/);
    if (skipSpace) {
      i += skipSpace[0].length;
      continue;
    }

    const logoMatch = remaining.match(/^<img\s+class="logo"\s+src="([^"]+)"[^>]*\/?>/i);
    if (logoMatch) {
      tokens.push({ kind: "logo", src: logoMatch[1] });
      i += logoMatch[0].length;
      continue;
    }

    const firmMatch = remaining.match(
      /^<div\s+class="firm-header"[^>]*>\s*<div\s+class="name"[^>]*>([\s\S]*?)<\/div>\s*<div\s+class="meta"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i
    );
    if (firmMatch) {
      firmHeader = { name: stripTags(firmMatch[1]), meta: stripTags(firmMatch[2]) };
      tokens.push({ kind: "h1", text: firmHeader.name });
      tokens.push({ kind: "p", runs: [{ text: firmHeader.meta, color: COLORS.meta }] });
      tokens.push({ kind: "rule" });
      i += firmMatch[0].length;
      continue;
    }

    const sigMatch = remaining.match(/^<div\s+class="signatures"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
    if (sigMatch) {
      const inner = sigMatch[0];
      const blocks: { role: string; name: string; sub?: string; img?: string }[] = [];
      const re = /<div\s+class="sig-block"[^>]*>([\s\S]*?)<\/div>(?=\s*(?:<div\s+class="sig-block"|<\/div>))/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(inner))) {
        const block = m[1];
        const role = (block.match(/<div\s+class="role"[^>]*>([\s\S]*?)<\/div>/) || [])[1];
        const name = (block.match(/<div\s+class="name"[^>]*>([\s\S]*?)<\/div>/) || [])[1];
        const img = (block.match(/<img[^>]+src="([^"]+)"/) || [])[1];
        const dateRole = block.match(/<div\s+class="role"[^>]*>Date:\s*([^<]*)<\/div>/);
        blocks.push({
          role: role ? stripTags(role) : "",
          name: name ? stripTags(name) : "",
          sub: dateRole ? `Date: ${stripTags(dateRole[1])}` : undefined,
          img
        });
      }
      tokens.push({ kind: "spacer", size: 16 });
      tokens.push({ kind: "signatures", blocks });
      i += sigMatch[0].length;
      continue;
    }

    const auditMatch = remaining.match(/^<div\s+class="audit"[^>]*>([\s\S]*?)<\/div>/i);
    if (auditMatch) {
      const inner = auditMatch[1];
      const lines = inner
        .split(/<br\s*\/?>/i)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => parseRuns(s));
      tokens.push({
        kind: "block",
        tone: "audit",
        tokens: lines.map((runs) => ({ kind: "p", runs } as Token))
      });
      i += auditMatch[0].length;
      continue;
    }

    const introMatch = remaining.match(/^<p\s+class="intro"[^>]*>([\s\S]*?)<\/p>/i);
    if (introMatch) {
      tokens.push({
        kind: "block",
        tone: "subtle",
        tokens: [{ kind: "p", runs: parseRuns(introMatch[1]) }]
      });
      i += introMatch[0].length;
      continue;
    }

    const boxMatch = remaining.match(/^<div\s+class="box"[^>]*>([\s\S]*?)<\/div>/i);
    if (boxMatch) {
      const inner = boxMatch[1];
      const heading = inner.match(/<div\s+class="heading"[^>]*>([\s\S]*?)<\/div>/);
      const bodyDiv = inner.match(/<div\s+class="body"[^>]*>([\s\S]*?)<\/div>/);
      const bodyText = bodyDiv ? bodyDiv[1] : inner;
      const inner2: Token[] = [];
      if (heading) {
        inner2.push({
          kind: "p",
          runs: [{ text: stripTags(heading[1]).toUpperCase(), bold: true, color: COLORS.primary }]
        });
      }
      const bt = stripTags(bodyText);
      bt.split(/\n+/).forEach((line) => {
        if (line.trim()) inner2.push({ kind: "p", runs: [{ text: line }] });
      });
      tokens.push({ kind: "block", tone: "info", tokens: inner2 });
      i += boxMatch[0].length;
      continue;
    }

    const gridMatch = remaining.match(/^<div\s+class="grid"[^>]*>([\s\S]*?)<\/div>(?=\s*<)/i);
    if (gridMatch) {
      const inner = gridMatch[1];
      const cellRe = /<div>\s*<div\s+class="label"[^>]*>([\s\S]*?)<\/div>\s*<div\s+class="value"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g;
      const cells: { label: string; value: Run[] }[] = [];
      let cm: RegExpExecArray | null;
      while ((cm = cellRe.exec(inner))) {
        cells.push({ label: stripTags(cm[1]).toUpperCase(), value: parseRuns(cm[2]) });
      }
      if (cells.length > 0) {
        tokens.push({ kind: "row", cells });
        i += gridMatch[0].length;
        continue;
      }
    }

    const footerMatch = remaining.match(/^<div\s+class="footer"[^>]*>([\s\S]*?)<\/div>/i);
    if (footerMatch) {
      tokens.push({ kind: "footer", text: stripTags(footerMatch[1]) });
      i += footerMatch[0].length;
      continue;
    }

    const h1Match = remaining.match(/^<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1Match) {
      tokens.push({ kind: "h1", text: stripTags(h1Match[1]) });
      i += h1Match[0].length;
      continue;
    }
    const h2Match = remaining.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/i);
    if (h2Match) {
      tokens.push({ kind: "h2", text: stripTags(h2Match[1]) });
      i += h2Match[0].length;
      continue;
    }
    const h3Match = remaining.match(/^<h3[^>]*>([\s\S]*?)<\/h3>/i);
    if (h3Match) {
      tokens.push({ kind: "h3", text: stripTags(h3Match[1]) });
      i += h3Match[0].length;
      continue;
    }

    const tableMatch = remaining.match(/^<table[^>]*>([\s\S]*?)<\/table>/i);
    if (tableMatch) {
      const inner = tableMatch[1];
      const headers: string[] = [];
      const headRe = /<th[^>]*>([\s\S]*?)<\/th>/gi;
      let hm: RegExpExecArray | null;
      while ((hm = headRe.exec(inner))) headers.push(stripTags(hm[1]));
      const rows: string[][] = [];
      const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let rm: RegExpExecArray | null;
      while ((rm = rowRe.exec(inner))) {
        const rowInner = rm[1];
        if (/<th\b/i.test(rowInner)) continue;
        const cells: string[] = [];
        const cellRe = /<td[^>]*>([\s\S]*?)<\/td>/gi;
        let cm2: RegExpExecArray | null;
        while ((cm2 = cellRe.exec(rowInner))) cells.push(stripTags(cm2[1]));
        if (cells.length > 0) rows.push(cells);
      }
      if (headers.length > 0 || rows.length > 0) {
        tokens.push({ kind: "table", headers, rows });
        i += tableMatch[0].length;
        continue;
      }
    }

    const olMatch = remaining.match(/^<ol([^>]*)>([\s\S]*?)<\/ol>/i);
    if (olMatch) {
      const attrs = olMatch[1];
      const alpha = /type\s*=\s*"a"/i.test(attrs);
      const listInner = olMatch[2];
      const items: Run[][] = [];
      const liRe = /<li[^>]*>([\s\S]*?)<\/li>/g;
      let lim: RegExpExecArray | null;
      while ((lim = liRe.exec(listInner))) items.push(parseRuns(lim[1]));
      tokens.push({ kind: "ol", items, alpha });
      i += olMatch[0].length;
      continue;
    }

    const ulMatch = remaining.match(/^<ul[^>]*>([\s\S]*?)<\/ul>/i);
    if (ulMatch) {
      const items: Run[][] = [];
      const liRe = /<li[^>]*>([\s\S]*?)<\/li>/g;
      let lim: RegExpExecArray | null;
      while ((lim = liRe.exec(ulMatch[1]))) items.push(parseRuns(lim[1]));
      tokens.push({ kind: "ul", items });
      i += ulMatch[0].length;
      continue;
    }

    const pMatch = remaining.match(/^<p([^>]*)>([\s\S]*?)<\/p>/i);
    if (pMatch) {
      const cls = (pMatch[1].match(/class\s*=\s*"([^"]*)"/) || [])[1] || "";
      if (cls.includes("label")) {
        tokens.push({ kind: "p", runs: [{ text: stripTags(pMatch[2]), color: COLORS.meta }] });
      } else {
        tokens.push({ kind: "p", runs: parseRuns(pMatch[2]) });
      }
      i += pMatch[0].length;
      continue;
    }

    const divMatch = remaining.match(/^<div[^>]*>/i);
    if (divMatch) {
      i += divMatch[0].length;
      continue;
    }
    const closeMatch = remaining.match(/^<\/(div|html|body)>/i);
    if (closeMatch) {
      i += closeMatch[0].length;
      continue;
    }

    const tagMatch = remaining.match(/^<[^>]+>/);
    if (tagMatch) {
      i += tagMatch[0].length;
      continue;
    }

    // Orphan text outside any recognized block: render as a paragraph.
    const orphanMatch = remaining.match(/^([^<]+)/);
    if (orphanMatch) {
      const text = decodeEntities(orphanMatch[1]).trim();
      if (text.length > 1) {
        tokens.push({ kind: "p", runs: [{ text }] });
      }
      i += orphanMatch[0].length;
      continue;
    }

    i++;
  }

  return tokens;
}

function dataUrlToBuffer(src: string): { buffer: Buffer; type: string } | null {
  const m = src.match(/^data:(image\/[^;,]+)(;base64)?,(.+)$/);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const base64 = !!m[2];
  const data = m[3];
  if (mime !== "image/png" && mime !== "image/jpeg" && mime !== "image/jpg") return null;
  try {
    const buffer = base64 ? Buffer.from(data, "base64") : Buffer.from(decodeURIComponent(data), "binary");
    return { buffer, type: mime };
  } catch {
    return null;
  }
}

function renderRuns(doc: PDFKit.PDFDocument, runs: Run[], opts: PDFKit.Mixins.TextOptions = {}) {
  if (runs.length === 0) {
    doc.text("");
    return;
  }
  runs.forEach((r, idx) => {
    const last = idx === runs.length - 1;
    let font = "Times-Roman";
    if (r.bold && r.italic) font = "Times-BoldItalic";
    else if (r.bold) font = "Times-Bold";
    else if (r.italic) font = "Times-Italic";
    if (r.mono) font = "Courier";
    const color = r.color || COLORS.text;
    doc.font(font).fillColor(color).text(r.text, {
      ...opts,
      continued: !last
    });
  });
  doc.fillColor(COLORS.text).font("Times-Roman");
}

function renderTokens(doc: PDFKit.PDFDocument, tokens: Token[]) {
  for (const t of tokens) {
    switch (t.kind) {
      case "logo": {
        const data = dataUrlToBuffer(t.src);
        if (data) {
          try {
            const xCenter = doc.page.width / 2;
            const targetWidth = 180;
            doc.image(data.buffer, xCenter - targetWidth / 2, doc.y, { fit: [targetWidth, 80], align: "center" });
            doc.y += 88;
          } catch { /* skip on bad image */ }
        }
        break;
      }
      case "h1":
        doc.moveDown(0.4);
        doc.font("Times-Bold").fontSize(18).fillColor(COLORS.primary).text(t.text, { align: "left" });
        doc.moveDown(0.3);
        break;
      case "h2":
        doc.moveDown(0.6);
        doc.font("Times-Bold").fontSize(13).fillColor(COLORS.primary).text(t.text);
        doc
          .strokeColor(COLORS.rule)
          .lineWidth(0.5)
          .moveTo(doc.x, doc.y)
          .lineTo(doc.page.width - doc.page.margins.right, doc.y)
          .stroke();
        doc.moveDown(0.2);
        break;
      case "h3":
        doc.moveDown(0.4);
        doc.font("Times-Bold").fontSize(11).fillColor(COLORS.primary).text(t.text);
        doc.moveDown(0.1);
        break;
      case "p":
        doc.fontSize(10.5);
        renderRuns(doc, t.runs, { align: "justify" });
        doc.moveDown(0.35);
        break;
      case "ol": {
        doc.fontSize(10.5);
        t.items.forEach((runs, idx) => {
          const marker = t.alpha ? `${String.fromCharCode(97 + idx)}) ` : `${idx + 1}. `;
          const startX = doc.x;
          doc.font("Times-Roman").fillColor(COLORS.text).text(marker, { continued: true });
          renderRuns(doc, runs, { align: "left" });
          doc.x = startX;
          doc.moveDown(0.15);
        });
        doc.moveDown(0.2);
        break;
      }
      case "ul": {
        doc.fontSize(10.5);
        t.items.forEach((runs) => {
          doc.font("Times-Roman").fillColor(COLORS.text).text("• ", { continued: true });
          renderRuns(doc, runs, { align: "left" });
          doc.moveDown(0.15);
        });
        doc.moveDown(0.2);
        break;
      }
      case "block": {
        // Render in one pass: draw a thin left border + light background, then the text on top.
        doc.moveDown(0.2);
        const blockY = doc.y;
        const xLeft = doc.page.margins.left;
        const xRight = doc.page.width - doc.page.margins.right;
        const padding = 8;
        const innerLeft = xLeft + padding + (t.tone === "audit" ? 4 : 0);

        // Render text first to compute height, THEN draw background underneath without re-rendering.
        doc.x = innerLeft;
        renderTokens(doc, t.tokens);
        const blockEndY = doc.y + 4;
        const blockHeight = blockEndY - (blockY - 4);

        // Draw background rectangle behind already-rendered text using saved graphics state
        const fillColor = t.tone === "audit" ? COLORS.bgAccent : COLORS.bg;
        doc.save();
        doc
          .rect(xLeft, blockY - 4, xRight - xLeft, blockHeight)
          .fillColor(fillColor)
          .fillOpacity(0.4)
          .fill()
          .fillOpacity(1);
        if (t.tone === "audit") {
          doc.rect(xLeft, blockY - 4, 3, blockHeight).fillColor(COLORS.primary).fill();
        }
        doc.restore();

        doc.x = xLeft;
        doc.y = blockEndY;
        doc.fillColor(COLORS.text);
        doc.moveDown(0.3);
        break;
      }
      case "row": {
        const xLeft = doc.page.margins.left;
        const xRight = doc.page.width - doc.page.margins.right;
        const cellW = (xRight - xLeft - 18) / Math.max(t.cells.length, 1);
        const startY = doc.y;
        let maxBottom = startY;
        t.cells.forEach((c, idx) => {
          const x = xLeft + idx * (cellW + 18);
          doc.x = x;
          doc.y = startY;
          doc.font("Times-Roman").fontSize(8.5).fillColor(COLORS.meta).text(c.label, { width: cellW });
          doc.fontSize(11);
          renderRuns(doc, c.value, { width: cellW });
          if (doc.y > maxBottom) maxBottom = doc.y;
        });
        doc.x = xLeft;
        doc.y = maxBottom + 6;
        break;
      }
      case "table": {
        const xLeft = doc.page.margins.left;
        const xRight = doc.page.width - doc.page.margins.right;
        const totalW = xRight - xLeft;
        const colCount = Math.max(t.headers.length, t.rows[0]?.length || 1);
        const colW = totalW / colCount;
        const padding = 4;
        const lineH = 11;
        const headerH = 16;

        // Render header row
        if (t.headers.length > 0) {
          if (doc.y > doc.page.height - 80) doc.addPage();
          const hy = doc.y;
          doc.save();
          doc.rect(xLeft, hy, totalW, headerH).fillColor(COLORS.bgAccent).fill();
          doc.restore();
          doc.font("Times-Bold").fontSize(9).fillColor(COLORS.primary);
          t.headers.forEach((h, idx) => {
            doc.text(h, xLeft + idx * colW + padding, hy + 4, { width: colW - padding * 2, height: headerH - 4, ellipsis: true });
          });
          doc.strokeColor("#d0d0d0").lineWidth(0.5).rect(xLeft, hy, totalW, headerH).stroke();
          doc.y = hy + headerH;
        }
        // Render rows
        doc.font("Times-Roman").fontSize(9).fillColor(COLORS.text);
        t.rows.forEach((row) => {
          // Compute row height by tallest cell
          let maxH = lineH;
          row.forEach((cell, idx) => {
            const h = doc.heightOfString(cell, { width: colW - padding * 2 });
            if (h + padding * 2 > maxH) maxH = h + padding * 2;
          });
          if (doc.y + maxH > doc.page.height - 60) doc.addPage();
          const ry = doc.y;
          row.forEach((cell, idx) => {
            doc.text(cell, xLeft + idx * colW + padding, ry + padding, { width: colW - padding * 2, height: maxH - padding * 2 });
          });
          // Draw cell borders
          doc.strokeColor("#e0e0e0").lineWidth(0.4);
          for (let c = 0; c <= colCount; c++) {
            const cx = xLeft + c * colW;
            doc.moveTo(cx, ry).lineTo(cx, ry + maxH).stroke();
          }
          doc.moveTo(xLeft, ry + maxH).lineTo(xRight, ry + maxH).stroke();
          doc.y = ry + maxH;
        });
        doc.x = xLeft;
        doc.moveDown(0.4);
        break;
      }
      case "image": {
        const data = dataUrlToBuffer(t.src);
        if (data) {
          try {
            doc.image(data.buffer, { width: 180, height: 60, fit: [180, 60] });
          } catch {/* ignore */}
        }
        doc.moveDown(0.3);
        break;
      }
      case "rule":
        doc.moveDown(0.2);
        doc
          .strokeColor(COLORS.primary)
          .lineWidth(1.5)
          .moveTo(doc.page.margins.left, doc.y)
          .lineTo(doc.page.width - doc.page.margins.right, doc.y)
          .stroke();
        doc.moveDown(0.4);
        break;
      case "spacer":
        doc.y += t.size;
        break;
      case "signatures": {
        const xLeft = doc.page.margins.left;
        const xRight = doc.page.width - doc.page.margins.right;
        const cellW = (xRight - xLeft - 24) / Math.max(t.blocks.length, 1);
        if (doc.y > doc.page.height - 220) doc.addPage();
        const startY = doc.y;
        let maxBottom = startY;
        t.blocks.forEach((b, idx) => {
          const x = xLeft + idx * (cellW + 24);
          doc.x = x;
          doc.y = startY;
          doc
            .strokeColor("#333333")
            .lineWidth(0.6)
            .moveTo(x, startY)
            .lineTo(x + cellW, startY)
            .stroke();
          doc.y = startY + 4;
          doc.font("Times-Roman").fontSize(9).fillColor(COLORS.meta).text(b.role, x, doc.y, { width: cellW });
          doc.moveDown(0.2);
          if (b.img) {
            const data = dataUrlToBuffer(b.img);
            if (data) {
              try {
                doc.image(data.buffer, x, doc.y, { fit: [Math.min(cellW, 180), 50] });
                doc.y += 54;
              } catch {/* skip */}
            }
          }
          doc.font("Times-Bold").fontSize(11).fillColor(COLORS.text).text(b.name, x, doc.y, { width: cellW });
          if (b.sub) {
            doc.font("Times-Roman").fontSize(9).fillColor(COLORS.meta).text(b.sub, x, doc.y + 2, { width: cellW });
          }
          if (doc.y > maxBottom) maxBottom = doc.y;
        });
        doc.x = xLeft;
        doc.y = maxBottom + 12;
        break;
      }
      case "footer":
        doc.moveDown(0.6);
        doc
          .strokeColor(COLORS.rule)
          .lineWidth(0.4)
          .moveTo(doc.page.margins.left, doc.y)
          .lineTo(doc.page.width - doc.page.margins.right, doc.y)
          .stroke();
        doc.moveDown(0.2);
        doc.font("Times-Italic").fontSize(8.5).fillColor(COLORS.light).text(t.text, { align: "center" });
        break;
    }
  }
}

export async function htmlToPdf(html: string): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 56, bottom: 56, left: 56, right: 56 },
        info: { Title: "Onboarding Document", Producer: "Kadernani Onboarding" }
      });
      const chunks: Buffer[] = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const tokens = tokenizeBody(html);
      doc.font("Times-Roman").fontSize(11).fillColor(COLORS.text);
      renderTokens(doc, tokens);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

export async function closePdfBrowser() {
  // No-op: pdfkit has no persistent state.
}
