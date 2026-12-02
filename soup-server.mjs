import { randomUUID } from "node:crypto";
import { featuredSoups } from "./soup-collection.mjs";

export async function createSoups(db, { sessionAccount, visitorId, json, problem, readPayload }) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS soup_puzzles (
      id TEXT PRIMARY KEY, author_id INTEGER NOT NULL REFERENCES reader_accounts(id) ON DELETE CASCADE,
      title TEXT NOT NULL, premise TEXT NOT NULL, solution TEXT NOT NULL, difficulty TEXT NOT NULL,
      hints TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('draft', 'single', 'open', 'revealed')),
      updated TEXT NOT NULL, published TEXT, tags TEXT NOT NULL DEFAULT '[]'
    );
    CREATE INDEX IF NOT EXISTS soup_puzzles_author ON soup_puzzles(author_id, updated);
    CREATE TABLE IF NOT EXISTS soup_questions (
      id INTEGER PRIMARY KEY, puzzle_id TEXT NOT NULL REFERENCES soup_puzzles(id) ON DELETE CASCADE,
      reader_id INTEGER NOT NULL REFERENCES reader_accounts(id) ON DELETE CASCADE,
      question TEXT NOT NULL, created TEXT NOT NULL,
      answer TEXT CHECK(answer IN ('yes', 'no', 'irrelevant')),
      correct INTEGER NOT NULL DEFAULT 0 CHECK(correct IN (0, 1))
    );
    CREATE INDEX IF NOT EXISTS soup_questions_puzzle ON soup_questions(puzzle_id, id);
    CREATE TABLE IF NOT EXISTS soup_reveals (
      puzzle_id TEXT NOT NULL, visitor TEXT NOT NULL, PRIMARY KEY (puzzle_id, visitor)
    );
  `);
  const columnQuery = "PRAGMA table_info(soup_puzzles)";
  if (!(await db.all(columnQuery)).some(({ name }) => name === "tags")) {
    await db.transaction(async (tx) => {
      if (!(await tx.all(columnQuery)).some(({ name }) => name === "tags")) {
        await tx.run("ALTER TABLE soup_puzzles ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'");
      }
    });
  }

  const authors = "JOIN reader_accounts ON reader_accounts.id = p.author_id";
  const publicList = `SELECT p.id, p.title, p.premise, p.difficulty, p.status, p.tags,
    p.published AS publishedAt, username AS author
    FROM soup_puzzles p ${authors} WHERE p.status != 'draft' ORDER BY p.published DESC, p.id`;
  const draftList = "SELECT id, title, updated FROM soup_puzzles WHERE author_id = ? AND status = 'draft' ORDER BY updated DESC, id";
  const lookup = `SELECT p.*, username AS author FROM soup_puzzles p ${authors} WHERE p.id = ?`;
  const insert = `INSERT INTO soup_puzzles(id, author_id, title, premise, solution, difficulty, hints, tags, status, updated)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`;
  const save = `UPDATE soup_puzzles SET title = ?, premise = ?, solution = ?, difficulty = ?, hints = ?, tags = ?,
    updated = ?, status = ?, published = ? WHERE id = ? AND author_id = ? AND status = 'draft'`;
  const featuredIndex = new Map(featuredSoups.map((puzzle) => [puzzle.id, puzzle]));
  const publicQuestions = `SELECT q.id, q.question, q.created, q.answer, q.correct, a.username
    FROM soup_questions q JOIN reader_accounts a ON a.id = q.reader_id
    WHERE q.puzzle_id = ? AND (q.answer IS NOT NULL OR q.reader_id = ? OR ? = 1) ORDER BY q.id`;
  const ask = `INSERT INTO soup_questions(puzzle_id, reader_id, question, created)
    SELECT id, ?, ?, ? FROM soup_puzzles WHERE id = ? AND status = 'open' AND author_id != ?`;
  const reply = `UPDATE soup_questions SET answer = ?, correct = ? WHERE id = ? AND puzzle_id = ? AND answer IS NULL
    AND EXISTS(SELECT 1 FROM soup_puzzles WHERE id = ? AND author_id = ? AND status = 'open')`;
  const reveal = "UPDATE soup_puzzles SET status = 'revealed', updated = ? WHERE id = ? AND author_id = ? AND status = 'open'";
  const rememberReveal = "INSERT OR IGNORE INTO soup_reveals VALUES (?, ?)";
  const soupActivity = `SELECT puzzle_id, SUM(count) AS count FROM (
    SELECT puzzle_id, COUNT(*) AS count FROM soup_reveals GROUP BY puzzle_id
    UNION ALL
    SELECT puzzle_id, COUNT(*) AS count FROM soup_questions GROUP BY puzzle_id
  ) GROUP BY puzzle_id`;

  function fields(body, publish, existingTags = "[]") {
    const text = (key, max) => {
      if (typeof body[key] !== "string" || body[key].length > max) throw problem(400, "题目内容格式有误或超过字数上限。");
      return body[key].trim();
    };
    const title = text("title", 72);
    const premise = text("premise", 1000);
    const solution = text("solution", 1300);
    if (!["easy", "medium", "hard"].includes(body.difficulty)) throw problem(400, "请选择难度。");
    if (!Array.isArray(body.hints) || body.hints.length > 4 ||
      body.hints.some((hint) => typeof hint !== "string" || hint.length > 160)) {
      throw problem(400, "最多四条提示，每条不超过 160 字。");
    }
    const hints = body.hints.map((hint) => hint.trim()).filter(Boolean);
    if (publish && (!title || !premise || !solution || !hints.length)) throw problem(400, "发布前请填写标题、汤面、汤底和至少一条提示。");
    const tags = body.tags;
    if (tags !== undefined && (!Array.isArray(tags) || tags.length > 5 ||
      tags.some((tag) => typeof tag !== "string" || tag.trim().length > 12))) {
      throw problem(400, "最多添加 5 个标签，每个不超过 12 字。");
    }
    const storedTags = tags === undefined ? existingTags : JSON.stringify([...new Set(tags.map((tag) => tag.trim()).filter(Boolean))]);
    return [title, premise, solution, body.difficulty, JSON.stringify(hints), storedTags];
  }

  async function requireReader(req) {
    const reader = await sessionAccount(req);
    if (!reader) throw problem(401, "请先登录。");
    return reader;
  }

  async function visiblePuzzle(puzzle, reader) {
    const owner = reader?.id === puzzle.author_id;
    const { id, title, premise, difficulty, author, status } = puzzle;
    const result = { id, title, premise, difficulty, author, status, owner, signedIn: Boolean(reader),
      hints: JSON.parse(puzzle.hints), tags: JSON.parse(puzzle.tags) };
    const room = status === "open" || status === "revealed";
    if (room) result.questions = await db.all(publicQuestions, id, reader?.id ?? null, Number(owner));
    if (status === "draft" || status === "revealed" || (room && owner)) result.solution = puzzle.solution;
    return result;
  }

  async function updateRoom(action, body, puzzle, reader) {
    if (!reader) throw problem(401, "请先登录。");
    const { id, author_id: owner } = puzzle;
    if (action === "ask") {
      if (reader.id === owner) throw problem(403, "请用出题人身份回答玩家的问题。");
      const question = typeof body.question === "string" ? body.question.trim() : "";
      if (!question || question.length > 300) throw problem(400, "问题需为 1 至 300 字。");
      const result = await db.run(ask, reader.id, question, new Date().toISOString(), id, reader.id);
      if (!result.changes) throw problem(409, "这道题当前无法提问。");
      return visiblePuzzle(await db.get(lookup, id), reader);
    }
    if (reader.id !== owner) throw problem(403, "只有出题人可以回复或揭晓汤底。");
    const correct = action === "reply" && body.correct === true;
    if (action === "reply" && (!Number.isSafeInteger(body.questionId) || body.questionId <= 0 ||
      !["yes", "no", "irrelevant"].includes(body.answer) || (correct && body.answer !== "yes"))) {
      throw problem(400, "请选择有效的回复，猜中时请选择「是」。");
    }
    await db.transaction(async (tx) => {
      if (action === "reply") {
        const result = await tx.run(reply, body.answer, Number(correct), body.questionId, id, id, reader.id);
        if (!result.changes) throw problem(409, "该问题已经回复，或本场开汤已结束。");
      }
      if (correct || action === "reveal") {
        const result = await tx.run(reveal, new Date().toISOString(), id, reader.id);
        if (!result.changes) throw problem(409, "本场开汤当前无法揭晓。");
      }
    });
    return visiblePuzzle(await db.get(lookup, id), reader);
  }

  return async function soups(req, res, path) {
    if (path === "/api/soups" && req.method === "GET") {
      const [reader, activities, publishedPuzzles] = await Promise.all([
        sessionAccount(req), db.all(soupActivity), db.all(publicList),
      ]);
      const activity = new Map(activities.map(({ puzzle_id, count }) => [puzzle_id, count]));
      const featured = featuredSoups.map(({ id, title, premise, difficulty, minutes, number, tags, source, series }) => ({
        id, title, premise, difficulty, minutes, number, tags, source, series: series ?? "Cross 原创",
        author: source ? null : "Cross", publishedAt: "2026-11-30", activity: activity.get(id) ?? 0,
      }));
      const published = publishedPuzzles.map((puzzle) => ({
        ...puzzle, tags: JSON.parse(puzzle.tags), series: "玩家创作", activity: activity.get(puzzle.id) ?? 0,
      }));
      return json(res, 200, { featured, published, drafts: reader ? await db.all(draftList, reader.id) : [], signedIn: Boolean(reader) });
    }
    if (path === "/api/soups/draft" && req.method === "POST") {
      const body = await readPayload(req, 16384);
      const reader = await requireReader(req);
      const id = randomUUID();
      await db.run(insert, id, reader.id, ...fields(body, false), new Date().toISOString());
      return json(res, 201, { id });
    }
    const route = path.match(/^\/api\/soups\/([a-z0-9-]+)(?:\/(save|publish|solution|ask|reply|reveal))?$/);
    if (!route) throw problem(404, "找不到这道题。");
    const [, id, action] = route;
    const featured = featuredIndex.get(id);
    const [puzzle, reader] = await Promise.all([featured ?? db.get(lookup, id), sessionAccount(req)]);
    if (!puzzle || (puzzle.status === "draft" && reader?.id !== puzzle.author_id)) throw problem(404, "找不到这道题。");

    if (!action && req.method === "GET") {
      if (featured) {
        const { title, premise, hints, difficulty, minutes, number, tags, source } = featured;
        return json(res, 200, { id, title, premise, hints, difficulty, minutes, number, tags, source,
          author: source ? null : "Cross", status: "single" });
      }
      return json(res, 200, await visiblePuzzle(puzzle, reader));
    }
    if (req.method !== "POST") throw problem(405, "这个地址不接受该请求。");
    const body = await readPayload(req, 16384);
    if (action === "solution") {
      if (!featured && puzzle.status !== "single" && puzzle.status !== "revealed") {
        throw problem(403, "这道题的汤底尚未公开。");
      }
      await db.run(rememberReveal, id, visitorId(req, res));
      return json(res, 200, { solution: puzzle.solution });
    }
    if (action === "save" || action === "publish") {
      const author = reader;
      if (!author) throw problem(401, "请先登录。");
      if (author.id !== puzzle.author_id) throw problem(404, "找不到这道题。");
      const publish = action === "publish";
      const now = new Date().toISOString();
      if (publish && body.mode !== undefined && !["single", "room"].includes(body.mode)) throw problem(400, "请选择发布玩法。");
      const status = publish ? (body.mode === "room" ? "open" : "single") : "draft";
      const result = await db.run(save, ...fields(body, publish, puzzle.tags), now, status, publish ? now : null, id, author.id);
      if (!result.changes) throw problem(409, "这道题已经发布。");
      return json(res, 200, { id });
    }
    if (["ask", "reply", "reveal"].includes(action) && !featured) {
      return json(res, 200, await updateRoom(action, body, puzzle, reader));
    }
    throw problem(405, "这个地址不接受该请求。");
  };
}
