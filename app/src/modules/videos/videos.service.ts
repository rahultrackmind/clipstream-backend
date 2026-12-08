import { env } from "../../config/env.js";
import { HttpError } from "../../lib/http-error.js";
import { uuidv7 } from "../../lib/ids.js";
import { detectVideoContainer } from "../../lib/file-signature.js";
import * as storage from "../../storage/multipart.js";
import * as videos from "./videos.repository.js";
import { enqueueProcessing } from "../../queue/queues.js";

const ALLOWED_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm"]);
const MIN_PART = 8 * 1024 * 1024;
const MAX_PARTS = 10_000;
const choosePartSize = (size: number) =>
  Math.max(MIN_PART, Math.ceil(size / MAX_PARTS));

export async function createUpload(
  ownerId: string,
  input: {
    title: string;
    sizeBytes: number;
    contentType: string;
  },
) {
  if (!ALLOWED_TYPES.has(input.contentType)) {
    throw new HttpError(415, "Unsupported video type", "UNSUPPORTED_TYPE");
  }
  if (input.sizeBytes > env.maxUploadBytes) {
    throw new HttpError(413, "File too large", "FILE_TOO_LARGE");
  }

  const id = uuidv7();
  const rawKey = `raw/${id}`;
  const partSize = choosePartSize(input.sizeBytes);
  const uploadId = await storage.startMultipart(rawKey, input.contentType);

  try {
    await videos.insertUploadingVideo({
      id,
      ownerId,
      rawKey,
      uploadId,
      partSize,
      ...input,
    });
  } catch (err) {
    await storage.abortMultipart(rawKey, uploadId).catch(() => {}); // compensate
    throw err;
  }
  return {
    videoId: id,
    partSize,
    partCount: Math.ceil(input.sizeBytes / partSize),
  };
}
async function getActiveUpload(ownerId: string, videoId: string) {
  const v = await videos.findOwnedVideo(videoId, ownerId);
  if (!v) throw new HttpError(404, "Video not found", "NOT_FOUND");
  if (!v.raw_key || !v.upload_id || !v.size_bytes || !v.part_size) {
    throw new HttpError(409, "Video has no upload", "NO_UPLOAD");
  }
  const sizeBytes = Number(v.size_bytes);
  return {
    ...v,
    rawKey: v.raw_key,
    uploadId: v.upload_id,
    sizeBytes,
    partSize: v.part_size,
    partCount: Math.ceil(sizeBytes / v.part_size),
  };
}
export async function presignParts(
  ownerId: string,
  videoId: string,
  partNumbers: number[],
) {
  const v = await getActiveUpload(ownerId, videoId);
  if (v.status !== "uploading")
    throw new HttpError(409, "Upload is not active", "NOT_UPLOADING");
  if (partNumbers.some((n) => n < 1 || n > v.partCount)) {
    throw new HttpError(400, "Part number out of range", "BAD_PART");
  }
  const urls = await Promise.all(
    partNumbers.map(async (partNumber) => ({
      partNumber,
      url: await storage.presignPart(v.rawKey, v.uploadId, partNumber),
    })),
  );
  return { urls };
}

export async function uploadStatus(ownerId: string, videoId: string) {
  const v = await getActiveUpload(ownerId, videoId);
  if (v.status !== "uploading")
    return { status: v.status, uploadedParts: [], partCount: v.partCount };
  const parts = await storage.listUploadedParts(v.rawKey, v.uploadId);
  return {
    status: v.status,
    uploadedParts: parts.map((p) => p.PartNumber),
    partCount: v.partCount,
  };
}
function verifyParts(
  v: { partCount: number; partSize: number; sizeBytes: number },
  parts: storage.UploadedPart[],
) {
  const have = new Set(parts.map((p) => p.PartNumber));
  const missing: number[] = [];
  for (let n = 1; n <= v.partCount; n++) if (!have.has(n)) missing.push(n);
  if (missing.length) {
    throw new HttpError(
      409,
      `Missing parts: ${missing.slice(0, 20).join(", ")}`,
      "PARTS_MISSING",
    );
  }
  const total = parts.reduce((sum, p) => sum + p.Size, 0);
  const badSize = parts.some(
    (p) => p.PartNumber < v.partCount && p.Size !== v.partSize,
  );
  if (badSize || total !== v.sizeBytes) {
    throw new HttpError(422, "Uploaded size does not match", "SIZE_MISMATCH");
  }
}
async function finishInStorage(v: {
  rawKey: string;
  uploadId: string;
  sizeBytes: number;
  partCount: number;
  partSize: number;
}) {
  try {
    const parts = await storage.listUploadedParts(v.rawKey, v.uploadId);
    verifyParts(v, parts);
    await storage.completeMultipart(v.rawKey, v.uploadId, parts);
  } catch (err) {
    if ((err as { name?: string }).name !== "NoSuchUpload") throw err;
    const size = await storage.objectSize(v.rawKey); // completed by an earlier attempt?
    if (size !== v.sizeBytes) throw err;
  }
}
export async function completeUpload(ownerId: string, videoId: string) {
  const v = await getActiveUpload(ownerId, videoId);
  if (v.status !== "uploading") {
    if (v.status === "failed")
      throw new HttpError(409, "Upload failed", "UPLOAD_FAILED");
    return { status: v.status }; // already completed: idempotent success
  }

  await finishInStorage(v);

  const head = await storage.readFirstBytes(v.rawKey, 16);
  if (!detectVideoContainer(head)) {
    await storage.deleteObject(v.rawKey);
    await videos.markUploadFailed(v.id, "Not a recognised video file");
    throw new HttpError(422, "File is not a valid video", "INVALID_VIDEO");
  }

  await videos.transitionStatus(v.id, "uploading", "uploaded");
  const won = await videos.transitionStatus(v.id, "uploading", "uploaded");
  if (won) {
    await enqueueProcessing(v.id, v.rawKey);
    await publishStatus(v.id, "uploaded");
  }
  return { status: "uploaded" as const };
}
export async function abortUpload(ownerId: string, videoId: string) {
  const v = await getActiveUpload(ownerId, videoId);
  if (v.status !== "uploading") return;
  await storage.abortMultipart(v.rawKey, v.uploadId).catch(() => {});
  await videos.markUploadFailed(v.id, "Cancelled by user");
}
