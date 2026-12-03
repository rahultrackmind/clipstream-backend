import { Transform } from "node:stream";
import { HttpError } from "./http-error.js";

export function byteLimit(maxBytes: number) {
  let seen = 0;
  return new Transform({
    transform(chunk: Buffer, _enc, callback) {
      seen += chunk.length;
      if (seen > maxBytes) {
        return callback(new HttpError(413, "File too large", "FILE_TOO_LARGE"));
      }
      callback(null, chunk);
    },
  });
}
