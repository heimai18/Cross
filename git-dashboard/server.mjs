import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readGitState } from "./git-state.mjs";
import { renderState, reportPage } from "./report.mjs";

const directory = fileURLToPath(new URL("../", import.meta.url));
const repository = basename(directory);
const identity = createHash("sha256").update(directory.toLowerCase()).digest("hex");
const token = randomUUID();
const report = join(directory, "Git 状态报告.html");
const openOnStart = process.argv.includes("--open");
const interval = 2000;
let origin;
let refreshTimer;
let stopped = false;
let previousState;
let snapshot = { revision: randomUUID(), ok: false, content: "<h1>正在读取 Git 状态</h1>" };

async function updateStatus() {
  let state;
  try {
    state = await readGitState(directory);
  } catch (error) {
    console.error("Cannot read Git status:", error.message);
    state = null;
  }
  const serialized = JSON.stringify(state);
  if (serialized === previousState) return;

  const content = renderState(state, new Date().toISOString());
  const revision = randomUUID();
  let reportSaved = false;
  if (state) {
    try {
      await writeFile(report + ".tmp", reportPage({ repository, content }), "utf8");
      await rename(report + ".tmp", report);
      reportSaved = true;
    } catch (error) {
      console.error("Cannot save Git status report:", error.message);
    }
  }
  snapshot = { revision, ok: Boolean(state), reportSaved, content };
  if (!state || reportSaved) previousState = serialized;
}

async function checkAgain() {
  await updateStatus();
  if (!stopped) refreshTimer = setTimeout(checkAgain, interval);
}

function send(response, status, type, body = "") {
  response.writeHead(status, {
    "Content-Type": type + "; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(body);
}

const server = createServer((request, response) => {
  if (request.headers.host !== new URL(origin).host || request.headers["sec-fetch-site"] === "cross-site") {
    send(response, 403, "text/plain");
    return;
  }
  if (request.method === "GET" && request.url === "/") {
    send(response, 200, "text/html", reportPage({ repository, content: snapshot.content, liveToken: token }));
    return;
  }
  if (request.method === "GET" && request.url === "/api/status") {
    send(response, 200, "application/json", JSON.stringify(snapshot));
    return;
  }
  if (request.method === "GET" && request.url === "/api/identity") {
    send(response, 200, "text/plain", identity);
    return;
  }
  if (request.method === "POST" && request.url === "/api/stop" &&
      request.headers.origin === origin && request.headers["x-dashboard-token"] === token) {
    stopped = true;
    clearTimeout(refreshTimer);
    send(response, 200, "text/plain", "OK");
    server.close();
    return;
  }
  send(response, 404, "text/plain");
});

function listen(port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
}

async function sameDashboard(address) {
  try {
    const response = await fetch(address + "/api/identity", { signal: AbortSignal.timeout(700) });
    return response.ok && (await response.text()) === identity;
  } catch {
    return false;
  }
}

async function start() {
  for (let port = 4174; port <= 4178; port += 1) {
    origin = `http://127.0.0.1:${port}`;
    try {
      await listen(port);
    } catch (error) {
      if (error.code !== "EADDRINUSE") throw error;
      if (await sameDashboard(origin)) return origin;
      continue;
    }
    void checkAgain();
    return origin;
  }
  throw new Error("All Git dashboard ports are in use.");
}

const address = await start();
console.log(`Git dashboard: ${address}/`);
if (openOnStart) {
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Start-Process '${address}/'`],
    { windowsHide: true }, (error) => {
      if (error) console.error("Cannot open the default browser:", error.message);
    });
}
