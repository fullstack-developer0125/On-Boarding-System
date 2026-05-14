#!/usr/bin/env node
// Force a Phusion Passenger restart by touching kdn-app/app.js via cron.

import https from "https";
import { Buffer } from "buffer";

const HOST = "onboarding-kclc.com";
const PORT = 2083;
const USER = "onboardi";
const PASS = process.env.CPANEL_PASS || "RP2b6ez26i";

const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });
let cookies = "";
let sess = "";

function setCookies(setCookieArr) {
  if (!setCookieArr) return;
  const arr = Array.isArray(setCookieArr) ? setCookieArr : [setCookieArr];
  const map = new Map();
  cookies.split(";").map((c) => c.trim()).filter(Boolean).forEach((c) => {
    const [k, ...v] = c.split("="); map.set(k, v.join("="));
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
    const opts = { method, hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search,
      agent, headers: { Cookie: cookies, "User-Agent": "claude-deploy/1.0", ...headers } };
    const req = https.request(opts, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => { setCookies(res.headers["set-cookie"]); resolve({ status: res.statusCode, body: Buffer.concat(chunks) }); });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function login() {
  const body = `user=${encodeURIComponent(USER)}&pass=${encodeURIComponent(PASS)}`;
  const res = await request({ method: "POST", url: `https://${HOST}:${PORT}/login/?login_only=1`,
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": body.length }, body });
  const j = JSON.parse(res.body.toString("utf8"));
  if (j.status !== 1) throw new Error("Login failed: " + JSON.stringify(j));
  sess = j.security_token;
  console.log(`auth ok → ${sess}`);
}

async function api2(module, func, params = {}) {
  const qs = new URLSearchParams({
    cpanel_jsonapi_user: USER, cpanel_jsonapi_module: module,
    cpanel_jsonapi_func: func, cpanel_jsonapi_apiversion: "2", ...params
  }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/json-api/cpanel?${qs}` });
  return JSON.parse(res.body.toString("utf8")).cpanelresult;
}

await login();

// Drop a small wrapper script that does the work
const wrapper = `#!/bin/bash
date > /home/onboardi/restart-marker.txt
echo "before:" >> /home/onboardi/restart-marker.txt
ps -u onboardi -o pid,comm 2>&1 | head -20 >> /home/onboardi/restart-marker.txt
pkill -9 -u onboardi -f 'lsnode' 2>/dev/null
pkill -9 -u onboardi -f 'node /home/onboardi' 2>/dev/null
sleep 2
touch /home/onboardi/kdn-app/app.js
echo "after:" >> /home/onboardi/restart-marker.txt
ps -u onboardi -o pid,comm 2>&1 | head -20 >> /home/onboardi/restart-marker.txt
`;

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
const bnd = "----b" + Math.random().toString(36).slice(2);
const upBody = multipart(bnd, { dir: "/home/onboardi", overwrite: "1" }, { name: "restart-now.sh", buffer: Buffer.from(wrapper, "utf8") });
const upRes = await request({ method: "POST", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/upload_files`,
  headers: { "Content-Type": `multipart/form-data; boundary=${bnd}`, "Content-Length": upBody.length }, body: upBody });
console.log("wrapper upload:", JSON.parse(upRes.body.toString()).status);

// Wipe marker so we can detect new run
const wipe = await api2("Fileman", "fileop", { op: "unlink", sourcefiles: "/home/onboardi/restart-marker.txt" });
console.log("wipe marker:", JSON.stringify(wipe.data || wipe.error));

// Add a one-shot cron that touches app.js and writes a marker.
// Use a wrapper script for kill+touch (cron one-liner with quotes is fragile).
const cronCmd = `bash /home/onboardi/restart-now.sh`;
const add = await api2("Cron", "add_line", {
  command: cronCmd, minute: "*", hour: "*", day: "*", month: "*", weekday: "*"
});
console.log("cron add:", JSON.stringify(add.data || add.error));

// Wait for marker file to exist
console.log("waiting for cron to fire...");
const start = Date.now();
let touched = false;
while (Date.now() - start < 90000) {
  await new Promise((r) => setTimeout(r, 8000));
  const qs = new URLSearchParams({ dir: "/home/onboardi", file: "restart-marker.txt" }).toString();
  const res = await request({ method: "GET", url: `https://${HOST}:${PORT}${sess}/execute/Fileman/get_file_content?${qs}` });
  const j = JSON.parse(res.body.toString("utf8"));
  if (j?.data?.content) {
    console.log("✓ touched at:", j.data.content.trim());
    touched = true; break;
  }
  console.log("  ...still waiting");
}

// Cleanup cron
const list = await api2("Cron", "listcron");
const our = (list.data || []).find((l) => l.command === cronCmd);
if (our) {
  await api2("Cron", "remove_line", { linekey: String(our.linekey) });
  console.log("cron removed");
}
process.exit(touched ? 0 : 1);
