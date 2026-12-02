import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import catalog from "./catalog.js";
import caseCatalog from "./case-catalog.js";
import { openArchiveDatabase } from "./archive-database.mjs";
import { createAccounts } from "./account-server.mjs";
import { createSoups } from "./soup-server.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const dataDir = resolve(root, process.env.ARCHIVE_DATA_DIR || ".archive-data");
const workIds = new Set(catalog.works.map(({ id }) => id));
const cases = new Map(caseCatalog.caseReports.map((entry) => [entry.id, entry]));

export function visitorId(req, res) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)archive_reader=([a-f0-9]{48})(?:;|$)/)?.[1];
  if (token) return token;
  const id = randomBytes(24).toString("hex");
  const secure = req.socket?.encrypted || process.env.ARCHIVE_SECURE_COOKIES === "1" ||
    process.env.VERCEL === "1" ? "; Secure" : "";
  res.appendHeader("Set-Cookie", `archive_reader=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000${secure}`);
  return id;
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

export function problem(status, message) {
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

function checkPostOrigin(req) {
  if (req.headers["sec-fetch-site"] === "cross-site" || (req.headers.origin &&
    !["http://", "https://"].some((scheme) => req.headers.origin === scheme + req.headers.host))) {
    throw problem(403, "请在档案馆页面内提交。");
  }
}

async function createRoutes() {
  const db = await openArchiveDatabase(dataDir);
  await db.exec(`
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
  const columnQuery = "PRAGMA table_info(comments)";
  const currentColumns = new Set((await db.all(columnQuery)).map(({ name }) => name));
  if (!currentColumns.has("spoiler") || !currentColumns.has("timeline_ref")) {
    await db.transaction(async (tx) => {
      const columns = new Set((await tx.all(columnQuery)).map(({ name }) => name));
      if (!columns.has("spoiler")) {
        await tx.run("ALTER TABLE comments ADD COLUMN spoiler INTEGER NOT NULL DEFAULT 0 CHECK(spoiler IN (0, 1))");
      }
      if (!columns.has("timeline_ref")) await tx.run("ALTER TABLE comments ADD COLUMN timeline_ref TEXT");
    });
  }
  const standings = "SELECT work, AVG(score) AS average, COUNT(*) AS count FROM votes GROUP BY work";
  const scoreFor = "SELECT AVG(score) AS average, COUNT(*) AS count FROM votes WHERE work = ?";
  const ownVote = "SELECT score FROM votes WHERE work = ? AND visitor = ?";
  const recentComments = "SELECT id, name, body, created, spoiler, timeline_ref AS reference FROM comments WHERE work = ? ORDER BY id DESC";
  const discussionSummaries = "SELECT work, COUNT(*) AS count, MAX(created) AS latest FROM comments GROUP BY work";
  const saveVote = "INSERT INTO votes VALUES (?, ?, ?) ON CONFLICT(work, visitor) DO UPDATE SET score=excluded.score";
  const addComment = "INSERT INTO comments(work, name, body, created, spoiler, timeline_ref) VALUES (?, ?, ?, ?, ?, ?)";
  const accounts = await createAccounts(db, { workIds, json, problem, readPayload });
  const soups = await createSoups(db, { sessionAccount: accounts.sessionAccount, visitorId, json, problem, readPayload });
  const registerSubscriber = "INSERT INTO newsletter_subscribers VALUES (?, ?) ON CONFLICT(email) DO NOTHING";
  const guestbookThread = "site:guestbook";

  async function discussion(work, visitor) {
    const [score, own, comments] = await Promise.all([
      db.get(scoreFor, work), db.get(ownVote, work, visitor), db.all(recentComments, work),
    ]);
    return { ...score, myScore: own?.score ?? null, comments };
  }

  async function guestbook(req, res) {
    const account = await accounts.sessionAccount(req);
    const snapshot = async () => ({ signedIn: Boolean(account), comments: await db.all(recentComments, guestbookThread) });
    if (req.method === "GET") return json(res, 200, await snapshot());
    if (req.method !== "POST") throw problem(405, "这个地址不接受该请求。");
    if (!account) throw problem(401, "请先登录后再发表留言。");
    const payload = await readPayload(req);
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (!body || body.length > 800) throw problem(400, "留言需为 1 至 800 字。");
    await db.run(addComment, guestbookThread, account.username, body, new Date().toISOString(), 0, null);
    return json(res, 201, await snapshot());
  }

  async function subscribe(req, res) {
    if (req.method !== "POST") throw problem(405, "这个地址不接受该请求。");
    const body = await readPayload(req, 2048);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
      throw problem(400, "请输入有效的邮箱地址。");
    }
    const { changes } = await db.run(registerSubscriber, email, new Date().toISOString());
    return json(res, changes ? 201 : 200, {
      message: changes ? "订阅已登记，周报投递尚未开启。" : "这个邮箱已经登记订阅，周报投递尚未开启。",
    });
  }

  async function community(req, res, path) {
    if (path === "/api/community" && req.method === "GET") {
      const [summaries, scores] = await Promise.all([db.all(discussionSummaries), db.all(standings)]);
      return json(res, 200, {
        scores: scores.filter(({ work }) => workIds.has(work)),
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
    const snapshot = async () => entry ? { comments: await db.all(recentComments, work) } : discussion(work, visitor);
    if (req.method === "GET" && !action) return json(res, 200, await snapshot());
    if (req.method !== "POST" || !action) throw problem(405, "这个地址不接受该请求。");
    const body = await readPayload(req);
    if (action === "rating") {
      if (entry) throw problem(405, "案件讨论不提供评分。");
      if (!Number.isInteger(body.score) || body.score < 1 || body.score > 5) throw problem(400, "请选择 1 至 5 星。");
      await db.run(saveVote, work, visitor, body.score);
    } else {
      const name = typeof body.name === "string" ? body.name.trim() || "匿名读者" : "匿名读者";
      const comment = typeof body.body === "string" ? body.body.trim() : "";
      if (name.length > 24 || !comment || comment.length > 800) throw problem(400, "昵称最多 24 字，评论需为 1 至 800 字。");
      const reference = entry && body.reference ? body.reference : null;
      if (reference !== null && !entry.timeline.some((row) => row.id === reference)) throw problem(400, "请选择本案的时间线记录。");
      await db.run(addComment, work, name, comment, new Date().toISOString(), body.spoiler === true ? 1 : 0, reference);
    }
    return json(res, action === "comments" ? 201 : 200, await snapshot());
  }

  return async function dispatch(req, res, pathname) {
    if (pathname === "/api/account" || pathname.startsWith("/api/account/")) return accounts.handle(req, res, pathname);
    if (pathname === "/api/soups" || pathname.startsWith("/api/soups/")) return soups(req, res, pathname);
    if (pathname === "/api/guestbook") return guestbook(req, res);
    if (pathname === "/api/newsletter") return subscribe(req, res);
    return community(req, res, pathname);
  };
}

let pendingRoutes;

export function initializeArchiveApi() {
  pendingRoutes ??= createRoutes().catch((error) => {
    pendingRoutes = undefined;
    throw error;
  });
  return pendingRoutes;
}

export function handleArchiveError(error, res) {
  if (!error.status) console.error(error);
  if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : "档案馆暂时无法处理请求。" });
  else res.destroy();
}

export async function handleArchiveApi(req, res, pathname = new URL(req.url, "http://localhost").pathname) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    if (!pathname.startsWith("/api/")) throw problem(404, "找不到页面。");
    if (req.method === "POST") checkPostOrigin(req);
    const dispatch = await initializeArchiveApi();
    return await dispatch(req, res, pathname);
  } catch (error) {
    handleArchiveError(error, res);
  }
}
