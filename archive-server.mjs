import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { handleArchiveApi, handleArchiveError, initializeArchiveApi, problem, visitorId } from "./archive-api.mjs";
import { archivePublicType } from "./archive-public.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const host = process.env.ARCHIVE_HOST || "127.0.0.1";
const port = Number(process.env.ARCHIVE_PORT || 4196);

async function serve(req, res, path) {
  if (path === "/") path = "/index.html";
  const isHomeVideo = path === "/assets/reelmark-lake.mp4";
  const type = archivePublicType(path);
  if (!type) {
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

await initializeArchiveApi();
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname.startsWith("/api/")) return await handleArchiveApi(req, res, pathname);
    return await serve(req, res, pathname);
  } catch (error) {
    handleArchiveError(error, res);
  }
});

server.listen(port, host, () => console.log(`Cross http://${host}:${server.address().port}/`));
