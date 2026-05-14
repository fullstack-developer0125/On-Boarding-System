#!/usr/bin/env node
// One-command production deploy to https://onboarding-kclc.com.
//
//   node scripts/deploy.mjs
//
// What it does (in order):
//   1. Runs `next build` locally (server SWC/CageFS can't build).
//   2. Copies pdfkit's .afm font files into .next/server/chunks/data/
//      — webpack rewrites pdfkit's __dirname to the chunk path, so the .afm
//      files must live there for runtime PDF generation to work.
//   3. tar-czfs .next/ into .next.tar.gz
//   4. Uploads modified source files (templates + src) via cPanel UAPI
//      (kept fresh so any future server-side rebuild has correct sources).
//   5. Uploads .next.tar.gz to /home/onboardi/.
//   6. Drops an extract.sh that atomically swaps in the new .next/ and
//      touches app.js (Phusion Passenger restart trigger).
//   7. Schedules a one-shot cron line to run extract.sh.
//   8. Polls extract.log until success (or timeout).
//   9. Force-restarts stale Passenger workers via pkill (sometimes needed
//      because Passenger's "touch app.js" reload is lazy).
//  10. Verifies /api/health returns 200 with all subsystems "ok".
//
// CPANEL_PASS env var overrides the default password if set.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";
import https from "https";
import { Buffer } from "buffer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const HOST = "onboarding-kclc.com";
const PORT = 2083;
const USER = "onboardi";
const PASS = process.env.CPANEL_PASS || "RP2b6ez26i";
const REMOTE_HOME = "/home/onboardi";
const REMOTE_APP = `${REMOTE_HOME}/kdn-app`;
const TARBALL = path.join(ROOT, ".next.tar.gz");

// Source files to keep in sync on the server.
const SOURCE_FILES = [
  ["src/lib/db.ts",                                                    "src/lib/db.ts"],
  ["src/lib/pdf.ts",                                                   "src/lib/pdf.ts"],
  ["src/app/api/admin/invitations/route.ts",                           "src/app/api/admin/invitations/route.ts"],
  ["src/app/api/admin/file-review/[id]/route.ts",                      "src/app/api/admin/file-review/[id]/route.ts"],
  ["src/app/api/admin/submissions/[id]/kyc/route.ts",                  "src/app/api/admin/submissions/[id]/kyc/route.ts"],
  ["src/app/api/admin/submissions/[id]/risk/route.ts",                 "src/app/api/admin/submissions/[id]/risk/route.ts"],
  ["src/app/api/admin/submissions/[id]/screen/route.ts",               "src/app/api/admin/submissions/[id]/screen/route.ts"],
  ["src/app/api/invite/[token]/submit/route.ts",                       "src/app/api/invite/[token]/submit/route.ts"],
  ["src/app/api/invite/[token]/reupload/route.ts",                     "src/app/api/invite/[token]/reupload/route.ts"],
  ["src/app/invite/[token]/page.tsx",                                  "src/app/invite/[token]/page.tsx"],
  ["src/app/invite/[token]/ReuploadForm.tsx",                          "src/app/invite/[token]/ReuploadForm.tsx"],
  ["src/app/invite/[token]/OnboardingForm.tsx",                        "src/app/invite/[token]/OnboardingForm.tsx"],
  ["src/app/api/health/route.ts",                                      "src/app/api/health/route.ts"],
  ["src/app/admin/new/page.tsx",                                       "src/app/admin/new/page.tsx"],
  ["src/app/admin/invitations/[id]/page.tsx",                          "src/app/admin/invitations/[id]/page.tsx"],
  ["src/app/admin/invitations/[id]/ReviewWidgets.tsx",                 "src/app/admin/invitations/[id]/ReviewWidgets.tsx"],
  ["templates/engagement-agreement.html",                              "templates/engagement-agreement.html"],
  ["templates/terms-of-services.html",                                 "templates/terms-of-services.html"],
  ["templates/declaration.html",                                       "templates/declaration.html"],
  ["templates/welcome-letter.html",                                    "templates/welcome-letter.html"],
  ["next.config.mjs",                                                  "next.config.mjs"],
];

const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });
let cookies = "";
let sess = "";

function setCookies(setCookieArr) {
  if (!setCookieArr) return;
  const arr = Array.isArray(setCookieArr) ? setCookieArr : [setCookieArr];
  const map = new Map();
  cookies.split(";").map((c) => c.trim()).filter(Boolean).forEach((c) => {
    const [k, ...v] = c.split("=");
    map.set(k, v.join("="));
  });
  arr.forEach((line) => {
    const [pair] = line.split(";");
    const [k, ...v] = pair.split("=");
    map.set(k.trim(), v.join("="));
  });
  cookies = [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function request({ method = "GET", url, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const opts = {
      method,
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      agent,
      headers: { Cookie: cookies, "User-Agent": "claude-deploy/1.0", ...headers }
    };
    const req = https.request(opts, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        setCookies(res.headers["set-cookie"]);
        resolve({ status: res.statusCode, body: Buffer.concat(chunks) });
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function login() {
  const body = `user=${encodeURIComponent(USER)}&pass=${encodeURIComponent(PASS)}`;
  const res = await request({
    method: "POST",
    url: `https://${HOST}:${PORT}/login/?login_only=1`,
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": body.length },
    body
  });
  const j = JSON.parse(res.body.toString("utf8"));
  if (j.status !== 1) throw new Error("Login failed: " + JSON.stringify(j));
  sess = j.security_token;
}

function multipart(boundary, fields, file) {
  const parts = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file-1"; filename="${file.name}"\r\nContent-Type: application/octet-stream\r\n\r\n`));
  parts.push(file.buffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return Buffer.concat(parts);
}

async function uploadBuffer(remoteDir, fileName, buffer) {
  const boundary = "----b" + Math.random().toString(36).slice(2);
  const body = multipart(boundary, { dir: remoteDir, overwrite: "1" }, { name: fileName, buffer });
  const res = await request({
    method: "POST",
    url: `https://${HOST}:${PORT}${sess}/execute/Fileman/upload_files`,
    headers: { "Content-Type": `multipart/form-data; boundary=${boundary}`, "Content-Length": body.length },
    body
  });
  return JSON.parse(res.body.toString("utf8"));
}

async function api2(module, func, params = {}) {
  const qs = new URLSearchParams({
    cpanel_jsonapi_user: USER,
    cpanel_jsonapi_module: module,
    cpanel_jsonapi_func: func,
    cpanel_jsonapi_apiversion: "2",
    ...params
  }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/json-api/cpanel?${qs}` });
  return JSON.parse(res.body.toString("utf8")).cpanelresult;
}

async function getFileContent(dir, file) {
  const qs = new URLSearchParams({ dir, file }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/get_file_content?${qs}` });
  return JSON.parse(res.body.toString("utf8"));
}

async function listFiles(dir) {
  const qs = new URLSearchParams({ dir, include_mime: "0", show_hidden: "1" }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/list_files?${qs}` });
  return JSON.parse(res.body.toString("utf8"));
}

async function uploadSourceFiles() {
  let ok = 0;
  for (const [local, remote] of SOURCE_FILES) {
    const localPath = path.join(ROOT, local);
    if (!fs.existsSync(localPath)) {
      console.log(`  SKIP ${local} (not present locally)`);
      continue;
    }
    const buf = fs.readFileSync(localPath);
    const remoteAbs = `${REMOTE_APP}/${remote}`;
    const remoteDir = path.posix.dirname(remoteAbs);
    const fileName = path.posix.basename(remoteAbs);
    const r = await uploadBuffer(remoteDir, fileName, buf);
    const u = r?.data?.uploads?.[0];
    if (u && u.status === 1) {
      console.log(`  OK   ${remote} (${u.size}B) ${u.reason.includes("overwrote") ? "[overwrote]" : "[new]"}`);
      ok++;
    } else {
      console.log(`  FAIL ${remote}: ${JSON.stringify(r).slice(0, 200)}`);
    }
  }
  return ok;
}

async function dropExtractScript() {
  const script = `#!/bin/bash
LOCK=/home/onboardi/extract-done
LOG=/home/onboardi/extract.log

if [ -f "$LOCK" ]; then exit 0; fi
touch "$LOCK"

exec >> "$LOG" 2>&1
echo "=== $(date) extract start ==="
cd /home/onboardi/kdn-app || { echo "no app dir"; exit 1; }

if [ ! -f /home/onboardi/.next.tar.gz ]; then
  echo "ERROR: /home/onboardi/.next.tar.gz missing"
  exit 1
fi

rm -rf /home/onboardi/kdn-app/.next.new
mkdir -p /home/onboardi/kdn-app/.next.new
tar -xzf /home/onboardi/.next.tar.gz -C /home/onboardi/kdn-app/.next.new --strip-components=1
TAR=$?
echo "tar exit=$TAR"
if [ "$TAR" != "0" ]; then echo "tar failed"; exit 1; fi

rm -rf /home/onboardi/kdn-app/.next.old 2>/dev/null
[ -d /home/onboardi/kdn-app/.next ] && mv /home/onboardi/kdn-app/.next /home/onboardi/kdn-app/.next.old
mv /home/onboardi/kdn-app/.next.new /home/onboardi/kdn-app/.next
rm -rf /home/onboardi/kdn-app/.next.old &
echo "swap done"

touch /home/onboardi/kdn-app/app.js
echo "app.js touched at $(date)"

rm -f /home/onboardi/.next.tar.gz
echo "=== $(date) extract end ==="
`;
  const r = await uploadBuffer(REMOTE_HOME, "extract.sh", Buffer.from(script, "utf8"));
  if (r?.data?.uploads?.[0]?.status !== 1) throw new Error("extract.sh upload failed: " + JSON.stringify(r));
  await api2("Fileman", "fileop", { op: "chmod", sourcefiles: `${REMOTE_HOME}/extract.sh`, multiform: "0755" });
  for (const stale of [`${REMOTE_HOME}/extract-done`, `${REMOTE_HOME}/extract.log`]) {
    await api2("Fileman", "fileop", { op: "unlink", sourcefiles: stale });
  }
}

async function triggerExtract(timeoutMs = 240000) {
  const cronCmd = `[ ! -f /home/onboardi/extract-done ] && bash /home/onboardi/extract.sh`;
  await api2("Cron", "add_line", { command: cronCmd, minute: "*", hour: "*", day: "*", month: "*", weekday: "*" });

  const start = Date.now();
  let ok = false;
  while (Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 12000));
    const list = await listFiles(REMOTE_HOME);
    const log = (list.data || []).find((x) => x.file === "extract.log");
    if (!log) { process.stdout.write("."); continue; }
    const c = await getFileContent(REMOTE_HOME, "extract.log");
    const text = c?.data?.content || "";
    if (text.includes("extract end")) { ok = true; break; }
    if (text.includes("extract failed") || text.includes("tar failed")) {
      console.log("\n--- extract.log ---\n" + text);
      break;
    }
    process.stdout.write(".");
  }
  console.log();

  // Cleanup cron
  const list = await api2("Cron", "listcron");
  const our = (list.data || []).find((l) => l.command === cronCmd);
  if (our) await api2("Cron", "remove_line", { linekey: String(our.linekey) });

  if (!ok) {
    const c = await getFileContent(REMOTE_HOME, "extract.log");
    throw new Error("extract timed out. Server log:\n" + (c?.data?.content || "(empty)"));
  }
}

async function forceRestart() {
  const wrapper = `#!/bin/bash
date > /home/onboardi/restart-marker.txt
pkill -9 -u onboardi -f 'lsnode' 2>/dev/null
sleep 1
touch /home/onboardi/kdn-app/app.js
echo "done" >> /home/onboardi/restart-marker.txt
`;
  const u = await uploadBuffer(REMOTE_HOME, "restart-now.sh", Buffer.from(wrapper, "utf8"));
  if (u?.data?.uploads?.[0]?.status !== 1) throw new Error("restart-now.sh upload failed");
  await api2("Fileman", "fileop", { op: "unlink", sourcefiles: `${REMOTE_HOME}/restart-marker.txt` });

  const cronCmd = `bash /home/onboardi/restart-now.sh`;
  await api2("Cron", "add_line", { command: cronCmd, minute: "*", hour: "*", day: "*", month: "*", weekday: "*" });

  const start = Date.now();
  let touched = false;
  while (Date.now() - start < 90000) {
    await new Promise((r) => setTimeout(r, 8000));
    const c = await getFileContent(REMOTE_HOME, "restart-marker.txt");
    if (c?.data?.content?.includes("done")) { touched = true; break; }
    process.stdout.write(".");
  }
  console.log();

  const list = await api2("Cron", "listcron");
  const our = (list.data || []).find((l) => l.command === cronCmd);
  if (our) await api2("Cron", "remove_line", { linekey: String(our.linekey) });

  if (!touched) throw new Error("Force-restart cron did not fire within 90s.");
}

function step(n, label) {
  console.log(`\n=== [${n}] ${label} ===`);
}

async function main() {
  console.log("Production deploy → https://onboarding-kclc.com");

  step(1, "Build (next build)");
  // Clean old build to be safe.
  fs.rmSync(path.join(ROOT, ".next"), { recursive: true, force: true });
  fs.rmSync(TARBALL, { force: true });
  execSync("npm run build", { cwd: ROOT, stdio: "inherit" });

  step(2, "Copy pdfkit .afm fonts into .next/server/chunks/data/");
  // Webpack rewrites pdfkit's __dirname to the chunk dir, so its data lookups
  // resolve to .next/server/chunks/data/. The build doesn't copy them; we do.
  const dataSrc = path.join(ROOT, "node_modules", "pdfkit", "js", "data");
  const dataDst = path.join(ROOT, ".next", "server", "chunks", "data");
  fs.mkdirSync(dataDst, { recursive: true });
  for (const f of fs.readdirSync(dataSrc)) {
    fs.copyFileSync(path.join(dataSrc, f), path.join(dataDst, f));
  }
  console.log(`  copied ${fs.readdirSync(dataDst).length} font files`);

  step(3, "Create .next.tar.gz");
  execSync("tar -czf .next.tar.gz .next/", { cwd: ROOT, stdio: "inherit" });
  const tarSize = (fs.statSync(TARBALL).size / 1048576).toFixed(1);
  console.log(`  ${tarSize} MB`);

  step(4, "cPanel login");
  await login();
  console.log(`  session ${sess}`);

  step(5, "Upload modified source files");
  const ok = await uploadSourceFiles();
  console.log(`  ${ok}/${SOURCE_FILES.length} synced`);

  step(6, "Upload .next.tar.gz");
  const tarBuf = fs.readFileSync(TARBALL);
  const upRes = await uploadBuffer(REMOTE_HOME, ".next.tar.gz", tarBuf);
  const u = upRes?.data?.uploads?.[0];
  if (!u || u.status !== 1) throw new Error("tarball upload failed: " + JSON.stringify(upRes));
  console.log(`  ${u.size}B uploaded`);

  step(7, "Drop extract.sh & trigger via cron");
  await dropExtractScript();
  await triggerExtract();
  console.log("  extract complete");

  step(8, "Force-restart Passenger workers");
  await forceRestart();
  console.log("  workers killed; new ones will spawn on next request");

  step(9, "Verify /api/health (allow up to 60s for cold start)");
  const start = Date.now();
  let ok9 = false;
  let lastBody = "";
  while (Date.now() - start < 60000) {
    try {
      const res = await request({ method: "GET", url: `https://${HOST}/api/health?n=${Date.now()}` });
      lastBody = res.body.toString("utf8").slice(0, 600);
      if (res.status === 200 && lastBody.includes('"db":"ok"') && lastBody.includes('"puppeteer":"ok"')) {
        ok9 = true; break;
      }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 5000));
    process.stdout.write(".");
  }
  console.log();
  if (!ok9) {
    console.error("Health check did not go green. Last response:\n" + lastBody);
    process.exit(1);
  }
  console.log(`  ${lastBody}`);

  console.log("\n✅ Deploy complete — https://onboarding-kclc.com");
}

main().catch((e) => { console.error("\nFATAL:", e?.stack || e); process.exit(1); });
