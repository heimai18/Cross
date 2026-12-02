import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

function openLocalDatabase(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const database = new DatabaseSync(resolve(dataDir, "community.sqlite"));
  database.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");

  const statements = new Map();
  function prepare(sql) {
    if (!statements.has(sql)) statements.set(sql, database.prepare(sql));
    return statements.get(sql);
  }

  const local = {
    exec: (sql) => database.exec(sql),
    all: (sql, ...args) => prepare(sql).all(...args),
    get: (sql, ...args) => prepare(sql).get(...args),
    run: (sql, ...args) => prepare(sql).run(...args),
  };

  let pending = Promise.resolve();
  function queue(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  return {
    exec: (sql) => queue(() => local.exec(sql)),
    all: (sql, ...args) => queue(() => local.all(sql, ...args)),
    get: (sql, ...args) => queue(() => local.get(sql, ...args)),
    run: (sql, ...args) => queue(() => local.run(sql, ...args)),
    transaction: (operation) => queue(async () => {
      database.exec("BEGIN IMMEDIATE");
      try {
        const result = await operation(local);
        database.exec("COMMIT");
        return result;
      } catch (error) {
        try { database.exec("ROLLBACK"); } catch {}
        throw error;
      }
    }),
  };
}

function connectedQueries(connection) {
  return {
    async all(sql, ...args) {
      const result = await connection.execute({ sql, args });
      return result.rows.map((row) => Object.fromEntries(result.columns.map((column) => [column, row[column]])));
    },
    async get(sql, ...args) {
      const { columns, rows: [row] } = await connection.execute({ sql, args });
      return row && Object.fromEntries(columns.map((column) => [column, row[column]]));
    },
    async run(sql, ...args) {
      const { rowsAffected, lastInsertRowid } = await connection.execute({ sql, args });
      return { changes: rowsAffected, lastInsertRowid: Number(lastInsertRowid ?? 0) };
    },
  };
}

export async function openArchiveDatabase(dataDir) {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken, VERCEL } = process.env;
  if (!url && !authToken && VERCEL !== "1") return openLocalDatabase(dataDir);
  if (!url || !authToken) throw new Error("Cross needs TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.");

  const { createClient } = await import("@libsql/client/web");
  const client = createClient({ url: url.replace(/^libsql:/, "https:"), authToken });
  return {
    ...connectedQueries(client),
    exec: (sql) => client.executeMultiple(sql),
    async transaction(operation) {
      const transaction = await client.transaction("write");
      try {
        const result = await operation(connectedQueries(transaction));
        await transaction.commit();
        return result;
      } catch (error) {
        await transaction.rollback().catch(() => {});
        throw error;
      } finally {
        transaction.close();
      }
    },
  };
}
