import { existsSync } from "node:fs";
import { open, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const API = process.env.API ?? "http://localhost:3000";
const [file, email, password] = process.argv.slice(2) as [
  string,
  string,
  string,
];
if (!file || !email || !password)
  throw new Error("Usage: upload-client <file> <email> <password>");

const STATE_FILE = `${file}.upload.json`;
const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
};
let cookie = "";

async function api<T>(urlPath: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + urlPath, {
    ...init,
    headers: { "Content-Type": "application/json", cookie, ...init.headers },
  });
  if (!res.ok)
    throw new Error(
      `${init.method ?? "GET"} ${urlPath}: ${res.status} ${await res.text()}`,
    );
  return res.status === 204 ? (undefined as T) : res.json();
}

async function login() {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`Login failed: ${res.status}`);
  cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}
type State = { videoId: string; partSize: number; partCount: number };

async function startOrResume(
  size: number,
): Promise<{ state: State; done: Set<number> }> {
  if (existsSync(STATE_FILE)) {
    const state: State = JSON.parse(await readFile(STATE_FILE, "utf8"));
    const s = await api<{ uploadedParts: number[] }>(
      `/videos/${state.videoId}/upload`,
    );
    console.log(
      `Resuming: ${s.uploadedParts.length}/${state.partCount} parts already uploaded`,
    );
    return { state, done: new Set(s.uploadedParts) };
  }
  const contentType = TYPES[path.extname(file).toLowerCase()];
  if (!contentType) throw new Error("Use a .mp4, .mov or .webm file");
  const state = await api<State>("/videos", {
    method: "POST",
    body: JSON.stringify({
      title: path.basename(file),
      sizeBytes: size,
      contentType,
    }),
  });
  await writeFile(STATE_FILE, JSON.stringify(state));
  return { state, done: new Set() };
}
const urlCache = new Map<number, string>();

async function urlFor(videoId: string, part: number, upcoming: number[]) {
  if (!urlCache.has(part)) {
    const batch = [
      part,
      ...upcoming.filter((p) => !urlCache.has(p)).slice(0, 19),
    ];
    const { urls } = await api<{ urls: { partNumber: number; url: string }[] }>(
      `/videos/${videoId}/upload/part-urls`,
      { method: "POST", body: JSON.stringify({ partNumbers: batch }) },
    );
    for (const u of urls) urlCache.set(u.partNumber, u.url);
  }
  return urlCache.get(part)!;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function uploadPart(
  videoId: string,
  part: number,
  body: Uint8Array,
  upcoming: number[],
) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(await urlFor(videoId, part, upcoming), {
        method: "PUT",
        body,
      });
      if (res.ok) return;
      throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      urlCache.delete(part);
      if (attempt === 5) throw err;
      const wait = 500 * 2 ** attempt + Math.random() * 500;
      console.warn(
        `Part ${part} failed (${(err as Error).message}), retrying in ${wait.toFixed(0)}ms`,
      );
      await sleep(wait);
    }
  }
}
async function main() {
  await login();
  const { size } = await stat(file);
  const { state, done } = await startOrResume(size);
  const queue = Array.from({ length: state.partCount }, (_, i) => i + 1).filter(
    (p) => !done.has(p),
  );
  const fh = await open(file, "r");
  let finished = done.size;

  async function worker() {
    for (let part = queue.shift(); part !== undefined; part = queue.shift()) {
      const offset = (part - 1) * state.partSize;
      const length = Math.min(state.partSize, size - offset);
      const buf = new Uint8Array(length);
      await fh.read(buf, 0, length, offset);
      await uploadPart(state.videoId, part, buf, queue);
      console.log(`Part ${part} done (${++finished}/${state.partCount})`);
    }
  }

  try {
    await Promise.all(Array.from({ length: 4 }, worker));
  } finally {
    await fh.close();
  }
  const result = await api<{ status: string }>(
    `/videos/${state.videoId}/upload/complete`,
    { method: "POST" },
  );
  console.log("Upload complete:", result.status);
  await writeFile(STATE_FILE + ".done", JSON.stringify(state));
  await import("node:fs/promises").then((fs) => fs.rm(STATE_FILE));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
