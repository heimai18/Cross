import { copyFile, mkdir, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { archivePages, archivePublicType } from "./archive-public.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const output = join(root, "vercel-static");
const assets = await readdir(join(root, "assets"), { recursive: true, withFileTypes: true });
const assetPaths = assets.filter((entry) => entry.isFile())
  .map((entry) => "/" + join(entry.parentPath, entry.name).slice(root.length).replaceAll("\\", "/"))
  .filter(archivePublicType);

for (const pathname of [...archivePages, ...assetPaths]) {
  const path = pathname.slice(1);
  const destination = join(output, path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(join(root, path), destination);
}
