import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const DIR = path.join(process.cwd(), "migrations");
const name = (process.argv[2] ?? "migration")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "_")
  .replace(/^_+|_+$/g, "");

await mkdir(DIR, { recursive: true });

const files = (await readdir(DIR)).filter((f) => f.endsWith(".sql"));
const last = files.reduce((max, f) => {
  const n = parseInt(f.split("_")[0], 10);
  return Number.isNaN(n) ? max : Math.max(max, n);
}, 0);

const file = `${String(last + 1).padStart(3, "0")}_${name || "migration"}.sql`;
await writeFile(path.join(DIR, file), `-- Migration: migrations/${file}\n\n`);
console.log(`Created migrations/${file}`);
