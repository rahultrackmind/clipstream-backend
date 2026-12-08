import { pool } from "../../db/pool.js";
import type { VideoStatus } from "./video-status.js";

export async function transitionStatus(
  videoId: string,
  from: VideoStatus,
  to: VideoStatus,
): Promise<boolean> {
  const result = await pool.query(
    `UPDATE videos SET status = $3, updated_at = now() WHERE id = $1 AND status = $2`,
    [videoId, from, to],
  );
  return result.rowCount === 1;
}
export type VideoRow = {
  id: string;
  owner_id: string;
  title: string;
  status: VideoStatus;
  raw_key: string | null;
  upload_id: string | null;
  size_bytes: string | null;
  part_size: number | null;
  content_type: string | null;
};

export async function insertUploadingVideo(v: {
  id: string;
  ownerId: string;
  title: string;
  rawKey: string;
  uploadId: string;
  sizeBytes: number;
  partSize: number;
  contentType: string;
}) {
  await pool.query(
    `INSERT INTO videos (id, owner_id, title, raw_key, upload_id, size_bytes, part_size, content_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      v.id,
      v.ownerId,
      v.title,
      v.rawKey,
      v.uploadId,
      v.sizeBytes,
      v.partSize,
      v.contentType,
    ],
  );
}
export async function findOwnedVideo(
  id: string,
  ownerId: string,
): Promise<VideoRow | null> {
  const { rows } = await pool.query<VideoRow>(
    `SELECT id, owner_id, title, status, raw_key, upload_id, size_bytes, part_size, content_type
     FROM videos WHERE id = $1 AND owner_id = $2`,
    [id, ownerId],
  );
  return rows[0] ?? null;
}

export async function markUploadFailed(id: string, reason: string) {
  await pool.query(
    `UPDATE videos SET status = 'failed', failure_reason = $2, updated_at = now()
     WHERE id = $1 AND status = 'uploading'`,
    [id, reason],
  );
}
