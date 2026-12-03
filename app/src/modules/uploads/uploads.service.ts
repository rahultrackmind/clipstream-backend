import fs from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { hashStream } from "../../lib/hash-stream.js";
import { uuidv7 } from "../../lib/ids.js";
import { byteLimit } from "../../lib/byte-limit.js";

const TMP_DIR = path.join(os.tmpdir(), "clipstream-uploads");

export async function saveUploadToTemp(body: Readable, maxBytes: number) {
  await mkdir(TMP_DIR, { recursive: true });
  const id = uuidv7();
  const filePath = path.join(TMP_DIR, `${id}.bin`);
  const hasher = hashStream();

  try {
    await pipeline(
      body,
      byteLimit(maxBytes),
      hasher.stream,
      fs.createWriteStream(filePath),
    );
  } catch (err) {
    await rm(filePath, { force: true });
    throw err;
  }
  return { id, filePath, ...hasher.result() };
}
