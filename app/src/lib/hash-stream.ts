import { createHash } from "node:crypto";
import { Transform } from "node:stream";

export function hashStream() {
  const hash = createHash("sha256");
  let bytes = 0;
  let digest: string | undefined;

  const stream = new Transform({
    transform(chunk: Buffer, _enc, callback) {
      hash.update(chunk);
      bytes += chunk.length;
      callback(null, chunk); // pass through unchanged
    },
    flush(callback) {
      digest = hash.digest("hex");
      callback();
    },
  });

  return {
    stream,
    result: () => {
      if (!digest) throw new Error("Stream not finished");
      return { sha256: digest, bytes };
    },
  };
}
