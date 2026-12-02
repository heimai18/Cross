import { extname } from "node:path";

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".woff2": "font/woff2",
};
export const archivePages = new Set(["/index.html", "/styles.css", "/home.css", "/reading.css", "/features.css",
  "/catalog.js", "/case-catalog.js", "/cases.js", "/archive.js", "/app.js", "/community.js", "/reader.js", "/soups.js", "/ghost-cursor.js"]);

export function archivePublicType(path) {
  if (path === "/assets/reelmark-lake.mp4") return "video/mp4";
  if (archivePages.has(path) || /^\/assets\/(?:covers\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(path)) return types[extname(path)];
}
