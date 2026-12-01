import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = fileURLToPath(new URL(".", import.meta.url));
const portSetting = process.env.ARCHIVE_PORT || "4196";
const port = Number(portSetting);
const origin = `http://127.0.0.1:${port}`;
const logDirectory = resolve(root, ".archive-data");
const logPath = resolve(logDirectory, "cross-startup.log");

async function probe() {
  try {
    const response = await fetch(origin + "/api/soups", { signal: AbortSignal.timeout(900) });
    if (!response.ok) return "incompatible";
    const body = await response.json();
    if (!Array.isArray(body.featured) || !body.featured.some(({ id }) => id === "rainy-night-restaurant") ||
      !Array.isArray(body.published)) return "incompatible";
    const guestbook = await fetch(origin + "/api/guestbook", { signal: AbortSignal.timeout(900) });
    if (!guestbook.ok || !Array.isArray((await guestbook.json()).comments)) return "incompatible";
    const account = await fetch(origin + "/api/account", { signal: AbortSignal.timeout(900) });
    if (!account.ok || !Array.isArray((await account.json()).ranking)) return "incompatible";
    const background = await fetch(origin + "/assets/reelmark-lake.mp4", { method: "HEAD", signal: AbortSignal.timeout(900) });
    if (!background.ok || background.headers.get("content-type") !== "video/mp4") return "incompatible";
    return "ready";
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return "absent";
    return "unreachable";
  }
}

async function startCross() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 13)) throw new Error("请安装 Node.js 22.13 或更新版本。");
  if (!/^\d{1,5}$/.test(portSetting) || port < 1 || port > 65535) throw new Error("ARCHIVE_PORT 必须是有效的本机端口。");

  const existing = await probe();
  if (existing === "ready") return;
  if (existing === "incompatible") throw new Error(`端口 ${port} 已有旧版 Cross 或其他服务。请先关闭那个服务，再打开 Cross。`);
  if (existing !== "absent") throw new Error(`端口 ${port} 上的服务没有正常响应。请检查该服务后重试。`);

  mkdirSync(logDirectory, { recursive: true });
  const log = openSync(logPath, "w");
  let child;
  try {
    child = spawn(process.execPath, [resolve(root, "archive-server.mjs")], {
      cwd: root,
      env: { ...process.env, ARCHIVE_HOST: "127.0.0.1", ARCHIVE_PORT: String(port) },
      detached: true,
      windowsHide: true,
      stdio: ["ignore", log, log],
    });
  } finally {
    closeSync(log);
  }
  let failed = false;
  child.on("error", () => { failed = true; });
  child.on("exit", () => { failed = true; });
  child.unref();

  const deadline = Date.now() + 12000;
  do {
    const status = await probe();
    if (status === "ready") return;
    if (failed || status === "incompatible") break;
    await delay(200);
  } while (Date.now() < deadline);
  if (!failed) child.kill();
  throw new Error(`Cross 未能启动。启动日志位于 ${logPath}`);
}

try {
  await startCross();
  console.log(`Cross 已就绪 ${origin}/`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
