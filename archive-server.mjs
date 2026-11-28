import { createServer } from "node:http";
import { createReadStream, mkdirSync } from "node:fs";
import { stat } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import catalog from "./catalog.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const dataDir = resolve(root, process.env.ARCHIVE_DATA_DIR || ".archive-data");
const host = process.env.ARCHIVE_HOST || "127.0.0.1";
const port = Number(process.env.ARCHIVE_PORT || 4196);
const workIds = new Set(catalog.works.map(({ id }) => id));
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, "community.sqlite"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS votes (
    work TEXT NOT NULL, visitor TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 5),
    PRIMARY KEY (work, visitor)
  );
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY, work TEXT NOT NULL, name TEXT NOT NULL,
    body TEXT NOT NULL, created TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS comment_work ON comments(work, id);
`);
const standings = db.prepare("SELECT work, AVG(score) AS average, COUNT(*) AS count FROM votes GROUP BY work");
const scoreFor = db.prepare("SELECT AVG(score) AS average, COUNT(*) AS count FROM votes WHERE work = ?");
const ownVote = db.prepare("SELECT score FROM votes WHERE work = ? AND visitor = ?");
const recentComments = db.prepare("SELECT id, name, body, created FROM comments WHERE work = ? ORDER BY id DESC LIMIT 100");
const saveVote = db.prepare("INSERT INTO votes VALUES (?, ?, ?) ON CONFLICT(work, visitor) DO UPDATE SET score=excluded.score");
const addComment = db.prepare("INSERT INTO comments(work, name, body, created) VALUES (?, ?, ?, ?)");

function visitorId(req, res) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)archive_reader=([a-f0-9]{48})(?:;|$)/)?.[1];
  if (token) return token;
  const id = randomBytes(24).toString("hex");
  res.setHeader("Set-Cookie", `archive_reader=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`);
  return id;
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readPayload(req) {
  if (!req.headers["content-type"]?.startsWith("application/json")) throw problem(415, "请使用 JSON 提交。");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) throw problem(413, "提交内容过长。");
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw problem(400, "提交内容格式有误。");
  }
}

function discussion(work, visitor) {
  return { ...scoreFor.get(work), myScore: ownVote.get(work, visitor)?.score ?? null, comments: recentComments.all(work) };
}

async function community(req, res, path) {
  if (path === "/api/community" && req.method === "GET") {
    return json(res, 200, { scores: standings.all().filter(({ work }) => workIds.has(work)) });
  }
  const route = path.match(/^\/api\/works\/([a-z0-9-]+)(?:\/(rating|comments))?$/);
  if (!route || !workIds.has(route[1])) throw problem(404, "找不到这部作品。");
  const [, work, action] = route;
  if (req.method === "GET" && !action) return json(res, 200, discussion(work, visitorId(req, res)));
  if (req.method !== "POST" || !action) throw problem(405, "这个地址不接受该请求。");
  if (req.headers.origin && !["http://", "https://"].some((scheme) => req.headers.origin === scheme + req.headers.host)) {
    throw problem(403, "请在档案馆页面内提交。");
  }
  if (req.headers["sec-fetch-site"] === "cross-site") throw problem(403, "请在档案馆页面内提交。");
  const visitor = visitorId(req, res);
  const body = await readPayload(req);
  if (action === "rating") {
    if (!Number.isInteger(body.score) || body.score < 1 || body.score > 5) throw problem(400, "请选择 1 至 5 星。");
    saveVote.run(work, visitor, body.score);
  } else {
    const name = typeof body.name === "string" ? body.name.trim() || "匿名读者" : "匿名读者";
    const comment = typeof body.body === "string" ? body.body.trim() : "";
    if (name.length > 24 || !comment || comment.length > 800) throw problem(400, "昵称最多 24 字，评论需为 1 至 800 字。");
    addComment.run(work, name, comment, new Date().toISOString());
  }
  return json(res, action === "comments" ? 201 : 200, discussion(work, visitor));
}

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".wav": "audio/wav", ".mp3": "audio/mpeg",
};
const pages = new Set(["/index.html", "/styles.css", "/experience.css", "/reading.css",
  "/catalog.js", "/archive.js", "/app.js", "/experience.js", "/community.js"]);

async function serve(req, res, path) {
  if (path === "/") path = "/index.html";
  const type = types[extname(path)];
  if (!type || (!pages.has(path) && !/^\/assets\/(?:covers\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(path))) {
    throw problem(404, "找不到页面。");
  }
  if (req.method !== "GET" && req.method !== "HEAD") throw problem(405, "这个地址不接受该请求。");
  const file = resolve(root, "." + path);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw problem(404, "找不到文件。");
  if (path === "/index.html") visitorId(req, res);
  const headers = { "Content-Type": type, "Content-Length": info.size, "Cache-Control": "no-cache" };
  let start = 0;
  let end = info.size - 1;
  const audio = type.startsWith("audio/");
  if (audio) headers["Accept-Ranges"] = "bytes";
  if (audio && req.headers.range) {
    const range = req.headers.range.match(/^bytes=(\d*)-(\d*)$/);
    if (range?.[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else if (range?.[2]) {
      start = Math.max(0, info.size - Number(range[2]));
    } else {
      start = info.size;
    }
    if (start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${info.size}` });
      return res.end();
    }
    headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
    headers["Content-Length"] = end - start + 1;
  }
  res.writeHead(headers["Content-Range"] ? 206 : 200, headers);
  if (req.method === "HEAD") return res.end();
  createReadStream(file, audio ? { start, end } : undefined).on("error", () => res.destroy()).pipe(res);
}

const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname.startsWith("/api/")) return await community(req, res, pathname);
    return await serve(req, res, pathname);
  } catch (error) {
    if (!error.status) console.error(error);
    if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : "档案馆暂时无法处理请求。" });
    else res.destroy();
  }
});

server.listen(port, host, () => console.log(`悬疑档案馆 http://${host}:${port}/`));
