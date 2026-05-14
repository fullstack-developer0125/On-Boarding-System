// LD_LIBRARY_PATH for Chromium (libatk-bridge, libgbm, libasound, libatspi, libwayland)
process.env.LD_LIBRARY_PATH = "/home/onboardi/lib" + (process.env.LD_LIBRARY_PATH ? ":" + process.env.LD_LIBRARY_PATH : "");

// stdin EEXIST workaround for lsnode
try {
  const { Readable } = require("stream");
  const stubStdin = new Readable({ read() { this.push(null); } });
  Object.defineProperty(process, "stdin", { value: stubStdin, configurable: true, writable: false });
} catch (e) { console.error("[kdn] stdin stub failed:", e); }

process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || "2";
const PORT = parseInt(process.env.PORT || "3000", 10);
process.env.NODE_ENV = "production";

try {
  const { loadEnvConfig } = require("@next/env");
  loadEnvConfig(__dirname, false);
  console.log("[kdn] env loaded from", __dirname);
} catch (e) { console.error("[kdn] env load error:", e); }

const next = require("next");
const http = require("http");

const app = next({ dev: false, dir: __dirname });
const handler = app.getRequestHandler();

app.prepare()
  .then(() => {
    const server = http.createServer((req, res) => handler(req, res));
    server.listen(PORT, "0.0.0.0", () => {
      console.log("[kdn] Ready on port " + PORT);
    });
    server.on("error", (err) => {
      console.error("[kdn] Server error:", err);
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error("[kdn] Failed to start:", err);
    process.exit(1);
  });
