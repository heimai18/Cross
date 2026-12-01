import { createServer } from "node:http";
import { createReadStream, mkdirSync } from "node:fs";
import { stat } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import catalog from "./catalog.js";
import caseCatalog from "./case-catalog.js";
import { createAccounts } from "./account-server.mjs";
import { createSoups } from "./soup-server.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const dataDir = resolve(root, process.env.ARCHIVE_DATA_DIR || ".archive-data");
const host = process.env.ARCHIVE_HOST || "127.0.0.1";
const port = Number(process.env.ARCHIVE_PORT || 4196);
const workIds = new Set(catalog.works.map(({ id }) => id));
const cases = new Map(caseCatalog.caseReports.map((entry) => [entry.id, entry]));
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
    body TEXT NOT NULL, created TEXT NOT NULL, spoiler INTEGER NOT NULL DEFAULT 0 CHECK(spoiler IN (0, 1)),
    timeline_ref TEXT
  );
  CREATE INDEX IF NOT EXISTS comment_work ON comments(work, id);
  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    email TEXT PRIMARY KEY, registered_at TEXT NOT NULL
  );
`);
db.exec("BEGIN IMMEDIATE");
try {
  const columns = new Set(db.prepare("PRAGMA table_info(comments)").all().map(({ name }) => name));
  if (!columns.has("spoiler")) {
    db.exec("ALTER TABLE comments ADD COLUMN spoiler INTEGER NOT NULL DEFAULT 0 CHECK(spoiler IN (0, 1))");
  }
  if (!columns.has("timeline_ref")) db.exec("ALTER TABLE comments ADD COLUMN timeline_ref TEXT");
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}
const standings = db.prepare("SELECT work, AVG(score) AS average, COUNT(*) AS count FROM votes GROUP BY work");
const scoreFor = db.prepare("SELECT AVG(score) AS average, COUNT(*) AS count FROM votes WHERE work = ?");
const ownVote = db.prepare("SELECT score FROM votes WHERE work = ? AND visitor = ?");
const recentComments = db.prepare("SELECT id, name, body, created, spoiler, timeline_ref AS reference FROM comments WHERE work = ? ORDER BY id DESC");
const discussionSummaries = db.prepare("SELECT work, COUNT(*) AS count, MAX(created) AS latest FROM comments GROUP BY work");
const saveVote = db.prepare("INSERT INTO votes VALUES (?, ?, ?) ON CONFLICT(work, visitor) DO UPDATE SET score=excluded.score");
const addComment = db.prepare("INSERT INTO comments(work, name, body, created, spoiler, timeline_ref) VALUES (?, ?, ?, ?, ?, ?)");
const accounts = createAccounts(db, { workIds, json, problem, readPayload });
const soups = createSoups(db, { sessionAccount: accounts.sessionAccount, visitorId, json, problem, readPayload });
const registerSubscriber = db.prepare("INSERT INTO newsletter_subscribers VALUES (?, ?) ON CONFLICT(email) DO NOTHING");
const guestbookThread = "site:guestbook";

function visitorId(req, res) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)archive_reader=([a-f0-9]{48})(?:;|$)/)?.[1];
  if (token) return token;
  const id = randomBytes(24).toString("hex");
  const secure = req.socket.encrypted || process.env.ARCHIVE_SECURE_COOKIES === "1" ? "; Secure" : "";
  res.appendHeader("Set-Cookie", `archive_reader=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000${secure}`);
  return id;
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function problem(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readPayload(req, maxBytes = 8192) {
  if (!req.headers["content-type"]?.startsWith("application/json")) throw problem(415, "请使用 JSON 提交。");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw problem(413, "提交内容过长。");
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

function checkPostOrigin(req) {
  if (req.headers["sec-fetch-site"] === "cross-site" || (req.headers.origin &&
    !["http://", "https://"].some((scheme) => req.headers.origin === scheme + req.headers.host))) {
    throw problem(403, "请在档案馆页面内提交。");
  }
}

async function guestbook(req, res) {
  const account = accounts.sessionAccount(req);
  const snapshot = () => ({ signedIn: Boolean(account), comments: recentComments.all(guestbookThread) });
  if (req.method === "GET") return json(res, 200, snapshot());
  if (req.method !== "POST") throw problem(405, "这个地址不接受该请求。");
  if (!account) throw problem(401, "请先登录后再发表留言。");
  const payload = await readPayload(req);
  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  if (!body || body.length > 800) throw problem(400, "留言需为 1 至 800 字。");
  addComment.run(guestbookThread, account.username, body, new Date().toISOString(), 0, null);
  return json(res, 201, snapshot());
}

async function subscribe(req, res) {
  if (req.method !== "POST") throw problem(405, "这个地址不接受该请求。");
  const body = await readPayload(req, 2048);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw problem(400, "请输入有效的邮箱地址。");
  }
  const { changes } = registerSubscriber.run(email, new Date().toISOString());
  return json(res, changes ? 201 : 200, {
    message: changes ? "订阅已登记，周报投递尚未开启。" : "这个邮箱已经登记订阅，周报投递尚未开启。",
  });
}

async function community(req, res, path) {
  if (path === "/api/community" && req.method === "GET") {
    const summaries = discussionSummaries.all();
    return json(res, 200, {
      scores: standings.all().filter(({ work }) => workIds.has(work)),
      discussions: summaries.filter(({ work }) => workIds.has(work)),
      caseDiscussions: summaries.filter(({ work }) => work.startsWith("case:") && cases.has(work.slice(5)))
        .map(({ work, count, latest }) => ({ id: work.slice(5), count, latest })),
    });
  }
  const route = path.match(/^\/api\/(works|cases)\/([a-z0-9-]+)(?:\/(rating|comments))?$/);
  if (!route) throw problem(404, "找不到讨论。");
  const [, type, id, action] = route;
  const entry = type === "cases" ? cases.get(id) : null;
  if (type === "cases" ? !entry : !workIds.has(id)) throw problem(404, "找不到讨论。");
  const work = entry ? "case:" + id : id;
  const visitor = entry ? null : visitorId(req, res);
  const snapshot = () => entry ? { comments: recentComments.all(work) } : discussion(work, visitor);
  if (req.method === "GET" && !action) return json(res, 200, snapshot());
  if (req.method !== "POST" || !action) throw problem(405, "这个地址不接受该请求。");
  const body = await readPayload(req);
  if (action === "rating") {
    if (entry) throw problem(405, "案件讨论不提供评分。");
    if (!Number.isInteger(body.score) || body.score < 1 || body.score > 5) throw problem(400, "请选择 1 至 5 星。");
    saveVote.run(work, visitor, body.score);
  } else {
    const name = typeof body.name === "string" ? body.name.trim() || "匿名读者" : "匿名读者";
    const comment = typeof body.body === "string" ? body.body.trim() : "";
    if (name.length > 24 || !comment || comment.length > 800) throw problem(400, "昵称最多 24 字，评论需为 1 至 800 字。");
    const reference = entry && body.reference ? body.reference : null;
    if (reference !== null && !entry.timeline.some((row) => row.id === reference)) throw problem(400, "请选择本案的时间线记录。");
    addComment.run(work, name, comment, new Date().toISOString(), body.spoiler === true ? 1 : 0, reference);
  }
  return json(res, action === "comments" ? 201 : 200, snapshot());
}

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".woff2": "font/woff2",
};
const pages = new Set(["/index.html", "/styles.css", "/home.css", "/reading.css", "/features.css",
  "/catalog.js", "/case-catalog.js", "/cases.js", "/archive.js", "/app.js", "/community.js", "/reader.js", "/soups.js", "/ghost-cursor.js"]);

async function serve(req, res, path) {
  if (path === "/") path = "/index.html";
  const isHomeVideo = path === "/assets/reelmark-lake.mp4";
  const type = isHomeVideo ? "video/mp4" : types[extname(path)];
  if (!type || (!pages.has(path) && !/^\/assets\/(?:covers\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(path))) {
    throw problem(404, "找不到页面。");
  }
  if (req.method !== "GET" && req.method !== "HEAD") throw problem(405, "这个地址不接受该请求。");
  const file = resolve(root, "." + path);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw problem(404, "找不到文件。");
  if (path === "/index.html") visitorId(req, res);
  const headers = { "Content-Type": type, "Content-Length": info.size, "Cache-Control": "no-cache" };
  let range;
  if (isHomeVideo) {
    headers["Accept-Ranges"] = "bytes";
    const match = req.method === "GET" && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
    if (match && (match[1] || match[2])) {
      const start = match[1] ? Number(match[1]) : Math.max(0, info.size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(info.size - 1, Number(match[2])) : info.size - 1;
      if (start > end) {
        res.writeHead(416, { "Accept-Ranges": "bytes", "Content-Range": `bytes */${info.size}` });
        return res.end();
      }
      range = { start, end };
      headers["Content-Length"] = end - start + 1;
      headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
    }
  }
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === "HEAD") return res.end();
  createReadStream(file, range).on("error", () => res.destroy()).pipe(res);
}

const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname.startsWith("/api/")) {
      if (req.method === "POST") checkPostOrigin(req);
      if (pathname === "/api/account" || pathname.startsWith("/api/account/")) return await accounts.handle(req, res, pathname);
      if (pathname === "/api/soups" || pathname.startsWith("/api/soups/")) return await soups(req, res, pathname);
      if (pathname === "/api/guestbook") return await guestbook(req, res);
      if (pathname === "/api/newsletter") return await subscribe(req, res);
      return await community(req, res, pathname);
    }
    return await serve(req, res, pathname);
  } catch (error) {
    if (!error.status) console.error(error);
    if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : "档案馆暂时无法处理请求。" });
    else res.destroy();
  }
});

server.listen(port, host, () => console.log(`Cross http://${host}:${server.address().port}/`));
