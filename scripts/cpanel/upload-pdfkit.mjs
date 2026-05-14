#!/usr/bin/env node
// Upload pdfkit.tar.gz to the server and extract it into kdn-app/node_modules/.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import https from "https";
import { Buffer } from "buffer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const HOST = "onboarding-kclc.com", PORT = 2083, USER = "onboardi", PASS = process.env.CPANEL_PASS || "RP2b6ez26i";
const REMOTE_HOME = "/home/onboardi";
const TARBALL = path.join(ROOT, "pdfkit.tar.gz");

const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });
let cookies = "", sess = "";

function setCookies(arr) {
  if (!arr) return;
  arr = Array.isArray(arr) ? arr : [arr];
  const m = new Map();
  cookies.split(";").map((c) => c.trim()).filter(Boolean).forEach((c) => { const [k, ...v] = c.split("="); m.set(k, v.join("=")); });
  arr.forEach((l) => { const [p] = l.split(";"); const [k, ...v] = p.split("="); m.set(k.trim(), v.join("=")); });
  cookies = [...m.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function request({ method = "GET", url, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = { method, hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search,
      agent, headers: { Cookie: cookies, "User-Agent": "claude-deploy/1.0", ...headers } };
    const req = https.request(opts, (res) => {
      const chunks = []; res.on("data", (c) => chunks.push(c));
      res.on("end", () => { setCookies(res.headers["set-cookie"]); resolve({ status: res.statusCode, body: Buffer.concat(chunks) }); });
    });
    req.on("error", reject); if (body) req.write(body); req.end();
  });
}

async function login() {
  const body = `user=${encodeURIComponent(USER)}&pass=${encodeURIComponent(PASS)}`;
  const res = await request({ method: "POST", url: `https://${HOST}:${PORT}/login/?login_only=1`,
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": body.length }, body });
  sess = JSON.parse(res.body.toString()).security_token;
  console.log("auth ok →", sess);
}

function multipart(boundary, fields, file) {
  const parts = [];
  for (const [k, v] of Object.entries(fields)) parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file-1"; filename="${file.name}"\r\nContent-Type: application/octet-stream\r\n\r\n`));
  parts.push(file.buffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return Buffer.concat(parts);
}

async function uploadBuffer(remoteDir, fileName, buffer) {
  const bnd = "----b" + Math.random().toString(36).slice(2);
  const body = multipart(bnd, { dir: remoteDir, overwrite: "1" }, { name: fileName, buffer });
  const res = await request({ method: "POST", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/upload_files`,
    headers: { "Content-Type": `multipart/form-data; boundary=${bnd}`, "Content-Length": body.length }, body });
  return JSON.parse(res.body.toString());
}

async function api2(module, func, params = {}) {
  const qs = new URLSearchParams({ cpanel_jsonapi_user: USER, cpanel_jsonapi_module: module,
    cpanel_jsonapi_func: func, cpanel_jsonapi_apiversion: "2", ...params }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/json-api/cpanel?${qs}` });
  return JSON.parse(res.body.toString()).cpanelresult;
}

async function getContent(dir, file) {
  const qs = new URLSearchParams({ dir, file }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/get_file_content?${qs}` });
  return JSON.parse(res.body.toString());
}

async function listDir(dir) {
  const qs = new URLSearchParams({ dir, include_mime: "0", show_hidden: "1" }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/list_files?${qs}` });
  return JSON.parse(res.body.toString());
}

await login();

const buf = fs.readFileSync(TARBALL);
console.log(`\n=== Upload pdfkit.tar.gz (${(buf.length/1048576).toFixed(1)} MB) ===`);
const u = await uploadBuffer(REMOTE_HOME, "pdfkit.tar.gz", buf);
console.log("upload:", u?.data?.uploads?.[0]?.reason);

const script = `#!/bin/bash
LOCK=/home/onboardi/pdfkit-extract-done
LOG=/home/onboardi/pdfkit-extract.log
if [ -f "$LOCK" ]; then exit 0; fi
touch "$LOCK"
exec >> "$LOG" 2>&1
echo "=== $(date) ==="
cd /home/onboardi/kdn-app/node_modules || exit 1
rm -rf pdfkit
tar -xzf /home/onboardi/pdfkit.tar.gz -C /home/onboardi/kdn-app/node_modules
echo "tar exit=$?"
ls -la /home/onboardi/kdn-app/node_modules/pdfkit/js/data/ | head -10
rm -f /home/onboardi/pdfkit.tar.gz
# Also restart Phusion so the new pdfkit is loaded
pkill -9 -u onboardi -f 'lsnode' 2>/dev/null
sleep 1
touch /home/onboardi/kdn-app/app.js
echo "restarted"
echo "=== done $(date) ==="
`;
const sUp = await uploadBuffer(REMOTE_HOME, "pdfkit-extract.sh", Buffer.from(script, "utf8"));
console.log("script upload:", sUp?.data?.uploads?.[0]?.reason);

await api2("Fileman", "fileop", { op: "chmod", sourcefiles: `${REMOTE_HOME}/pdfkit-extract.sh`, multiform: "0755" });
for (const stale of [`${REMOTE_HOME}/pdfkit-extract-done`, `${REMOTE_HOME}/pdfkit-extract.log`]) {
  await api2("Fileman", "fileop", { op: "unlink", sourcefiles: stale });
}

const cronCmd = `[ ! -f /home/onboardi/pdfkit-extract-done ] && bash /home/onboardi/pdfkit-extract.sh`;
const add = await api2("Cron", "add_line", { command: cronCmd, minute: "*", hour: "*", day: "*", month: "*", weekday: "*" });
console.log("cron:", JSON.stringify(add.data || add.error));

console.log("\n=== Waiting for extract ===");
const start = Date.now(); let done = false;
while (Date.now() - start < 180000) {
  await new Promise((r) => setTimeout(r, 12000));
  const list = await listDir(REMOTE_HOME);
  const items = list.data || [];
  if (items.find((x) => x.file === "pdfkit-extract.log")) {
    const log = await getContent(REMOTE_HOME, "pdfkit-extract.log");
    const text = log?.data?.content || "";
    console.log(`[${new Date().toISOString()}] ${text.slice(-400)}\n---`);
    if (text.includes("=== done")) { done = true; break; }
  } else {
    console.log("...waiting");
  }
}

const list = await api2("Cron", "listcron");
const our = (list.data || []).find((l) => l.command === cronCmd);
if (our) await api2("Cron", "remove_line", { linekey: String(our.linekey) });
console.log("cron removed:", our ? "yes" : "(already gone)");
console.log(done ? "\n✅ Done." : "\n⚠ Timed out.");
