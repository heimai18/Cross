import { handleArchiveApi } from "../archive-api.mjs";

export default function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  const route = url.searchParams.get("crossRoute");
  const pathname = url.pathname === "/api/cross-handler" && route ? "/api/" + route : url.pathname;
  return handleArchiveApi(req, res, pathname);
}
