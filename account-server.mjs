import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const sessionSeconds = 60 * 60 * 24 * 30;
const cooldown = 15 * 60 * 1000;
const sessionDigest = (token) => createHash("sha256").update(token).digest("hex");

export function createAccounts(db, { workIds, json, problem, readPayload }) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS reader_accounts (
      id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reader_sessions (
      token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES reader_accounts(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reader_sessions_expiry ON reader_sessions(expires);
    CREATE TABLE IF NOT EXISTS reader_marks (
      account_id INTEGER NOT NULL REFERENCES reader_accounts(id) ON DELETE CASCADE,
      work TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('want', 'seen')),
      updated TEXT NOT NULL, PRIMARY KEY (account_id, work)
    );
    CREATE TABLE IF NOT EXISTS reader_rankings (
      account_id INTEGER NOT NULL REFERENCES reader_accounts(id) ON DELETE CASCADE,
      work TEXT NOT NULL, position INTEGER NOT NULL,
      PRIMARY KEY (account_id, work)
    );
  `);

  const lookupAccount = db.prepare("SELECT id, username, salt, password_hash FROM reader_accounts WHERE username = ?");
  const insertAccount = db.prepare("INSERT OR IGNORE INTO reader_accounts(username, salt, password_hash) VALUES (?, ?, ?)");
  const lookupSession = db.prepare(`
    SELECT reader_accounts.id, username FROM reader_sessions
    JOIN reader_accounts ON reader_accounts.id = reader_sessions.account_id
    WHERE token_hash = ? AND expires > ?
  `);
  const insertSession = db.prepare("INSERT INTO reader_sessions VALUES (?, ?, ?)");
  const deleteSession = db.prepare("DELETE FROM reader_sessions WHERE token_hash = ?");
  const expireSessions = db.prepare("DELETE FROM reader_sessions WHERE expires <= ?");
  const listMarks = db.prepare("SELECT work, status, updated FROM reader_marks WHERE account_id = ? ORDER BY updated DESC, work");
  const saveMark = db.prepare(`
    INSERT INTO reader_marks VALUES (?, ?, ?, ?)
    ON CONFLICT(account_id, work) DO UPDATE SET status = excluded.status, updated = excluded.updated
    WHERE reader_marks.status != excluded.status
  `);
  const deleteMark = db.prepare("DELETE FROM reader_marks WHERE account_id = ? AND work = ?");
  const listRanking = db.prepare("SELECT work, position FROM reader_rankings WHERE account_id = ? ORDER BY position, work");
  const addRank = db.prepare(`
    INSERT INTO reader_rankings(account_id, work, position)
    SELECT ?, ?, COALESCE(MAX(position), 0) + 1 FROM reader_rankings WHERE account_id = ?
    ON CONFLICT(account_id, work) DO NOTHING
  `);
  const deleteRank = db.prepare("DELETE FROM reader_rankings WHERE account_id = ? AND work = ?");
  const setRank = db.prepare("UPDATE reader_rankings SET position = ? WHERE account_id = ? AND work = ?");
  const attempts = new Map();

  function setSessionCookie(req, res, token, maxAge) {
    const secure = req.socket.encrypted || process.env.ARCHIVE_SECURE_COOKIES === "1" ? "; Secure" : "";
    const cookie = `cross_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
    res.appendHeader("Set-Cookie", cookie);
  }

  function validateMark(mark, allowRemove = false) {
    if (!workIds.has(mark?.work)) throw problem(404, "找不到这部作品。");
    if (mark.status !== "want" && mark.status !== "seen" && !(allowRemove && mark.status === null)) {
      throw problem(400, "请选择「想看」或「已看」。");
    }
  }

  function snapshot(account) {
    return account
      ? {
          user: { username: account.username },
          marks: listMarks.all(account.id).filter(({ work }) => workIds.has(work)),
          ranking: listRanking.all(account.id).map(({ work }) => work).filter((work) => workIds.has(work)),
        }
      : { user: null, marks: [], ranking: [] };
  }

  function moveRank(accountId, work, direction) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const entries = listRanking.all(accountId).filter((entry) => workIds.has(entry.work));
      const index = entries.findIndex((entry) => entry.work === work);
      const neighbor = entries[index + direction];
      if (index >= 0 && neighbor) {
        setRank.run(neighbor.position, accountId, work);
        setRank.run(entries[index].position, accountId, neighbor.work);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function digestFor(req) {
    const token = req.headers.cookie?.match(/(?:^|;\s*)cross_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    return token && sessionDigest(token);
  }

  function sessionAccount(req) {
    const digest = digestFor(req);
    return digest ? lookupSession.get(digest, Date.now()) : null;
  }

  async function handle(req, res, path) {
    const existingDigest = digestFor(req);
    if (path === "/api/account") {
      if (req.method !== "GET") throw problem(405, "这个地址不接受该请求。");
      const account = existingDigest ? lookupSession.get(existingDigest, Date.now()) : null;
      return json(res, 200, snapshot(account));
    }

    const action = path.match(/^\/api\/account\/(register|login|logout|marks|ranking)$/)?.[1];
    if (!action) throw problem(404, "找不到页面。");
    if (req.method !== "POST") throw problem(405, "这个地址不接受该请求。");
    const body = await readPayload(req);

    if (action === "logout") {
      if (existingDigest) deleteSession.run(existingDigest);
      setSessionCookie(req, res, "", 0);
      return json(res, 200, snapshot(null));
    }
    if (action === "marks") {
      const account = existingDigest ? lookupSession.get(existingDigest, Date.now()) : null;
      if (!account) throw problem(401, "请先登录。");
      validateMark(body, true);
      if (body.status === null) deleteMark.run(account.id, body.work);
      else saveMark.run(account.id, body.work, body.status, new Date().toISOString());
      return json(res, 200, snapshot(account));
    }
    if (action === "ranking") {
      const account = sessionAccount(req);
      if (!account) throw problem(401, "请先登录。");
      if (!workIds.has(body.work)) throw problem(404, "找不到这部作品。");
      if (body.action === "add") addRank.run(account.id, body.work, account.id);
      else if (body.action === "remove") deleteRank.run(account.id, body.work);
      else if (body.action === "up" || body.action === "down") moveRank(account.id, body.work, body.action === "up" ? -1 : 1);
      else throw problem(400, "无法识别个人排行操作。");
      return json(res, 200, snapshot(account));
    }

    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const register = action === "register";
    if (!/^[a-z0-9_]{3,24}$/.test(username)) throw problem(400, "用户名需为 3 至 24 位字母、数字或下划线。");
    if (password.length < 8 || password.length > 128) throw problem(400, "密码需为 8 至 128 个字符。");
    if (body.mark !== undefined) validateMark(body.mark);
    if (body.rankWork !== undefined && !workIds.has(body.rankWork)) throw problem(404, "找不到这部作品。");

    const now = Date.now();
    for (const [address, entry] of attempts) {
      if (entry.until <= now) attempts.delete(address);
    }
    const address = req.socket.remoteAddress;
    const budget = attempts.get(address) ?? { count: 0, until: now + cooldown };
    if (budget.count >= 20) throw problem(429, "尝试次数过多，请稍后再试。");
    budget.count++;
    attempts.set(address, budget);

    let reader = register ? null : lookupAccount.get(username);
    const salt = reader?.salt ?? randomBytes(16).toString("hex");
    const hash = await derive(password, salt, 64);
    if (!register && (!reader || !timingSafeEqual(hash, Buffer.from(reader.password_hash, "hex")))) {
      throw problem(401, "用户名或密码有误。");
    }

    const token = randomBytes(32).toString("hex");
    db.exec("BEGIN IMMEDIATE");
    try {
      if (register) {
        const result = insertAccount.run(username, salt, hash.toString("hex"));
        if (!result.changes) throw problem(409, "这个用户名已被使用。");
        reader = { id: result.lastInsertRowid, username };
      }
      const issuedAt = Date.now();
      expireSessions.run(issuedAt);
      if (existingDigest) deleteSession.run(existingDigest);
      insertSession.run(sessionDigest(token), reader.id, issuedAt + sessionSeconds * 1000);
      if (body.mark) saveMark.run(reader.id, body.mark.work, body.mark.status, new Date(issuedAt).toISOString());
      if (body.rankWork) addRank.run(reader.id, body.rankWork, reader.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    budget.count--;
    setSessionCookie(req, res, token, sessionSeconds);
    return json(res, register ? 201 : 200, snapshot(reader));
  }
  return { handle, sessionAccount };
}
