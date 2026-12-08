import { pool } from "../../db/pool.js";
import type { VideoStatus } from "./video-status.js";
import { withTransaction } from "../../db/pool.js";

type Rendition = {
  quality: string;
  width: number;
  height: number;
  bitrateKbps: number;
  playlistKey: string;
};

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
export async function findReadyVideo(id: string) {
  const { rows } = await pool.query<{
    id: string;
    title: string;
    description: string;
    duration_seconds: number;
    thumbnail_key: string | null;
    hls_master_key: string | null;
    published_at: Date;
  }>(
    `SELECT id, title, description, duration_seconds, thumbnail_key, hls_master_key, published_at
     FROM videos WHERE id = $1 AND status = 'ready'`,
    [id],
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
export async function findStuckUploaded(olderThanMinutes: number) {
  const { rows } = await pool.query<{ id: string; raw_key: string }>(
    `SELECT id, raw_key FROM videos
     WHERE status = 'uploaded' AND updated_at < now() - make_interval(mins => $1)
     LIMIT 100`,
    [olderThanMinutes],
  );
  return rows;
}
export async function markProcessing(id: string) {
  const r = await pool.query(
    `UPDATE videos SET status = 'processing', updated_at = now()
     WHERE id = $1 AND status = 'uploaded'`,
    [id],
  );
  return r.rowCount === 1;
}
export async function markReady(
  id: string,
  m: {
    thumbnailKey: string;
    durationSec: number;
    width: number;
    height: number;
    sha256: string;
    masterKey?: string;
    renditions?: Rendition[];
  },
) {
  return withTransaction(async (client) => {
    const r = await client.query(
      `UPDATE videos SET status = 'ready', thumbnail_key = $2, duration_seconds = $3,
         width = $4, height = $5, sha256 = $6, hls_master_key = $7,
         published_at = now(), updated_at = now()
       WHERE id = $1 AND status IN ('uploaded', 'processing')`,
      [
        id,
        m.thumbnailKey,
        Math.round(m.durationSec),
        m.width,
        m.height,
        m.sha256,
        m.masterKey ?? null,
      ],
    );
    if (r.rowCount !== 1) return false;
    for (const x of m.renditions ?? []) {
      await client.query(
        `INSERT INTO renditions (video_id, quality, bitrate_kbps, playlist_key, width, height)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (video_id, quality) DO UPDATE
           SET bitrate_kbps = EXCLUDED.bitrate_kbps, playlist_key = EXCLUDED.playlist_key,
               width = EXCLUDED.width, height = EXCLUDED.height`,
        [id, x.quality, x.bitrateKbps, x.playlistKey, x.width, x.height],
      );
    }
    return true;
  });
}

export async function markProcessingFailed(id: string, reason: string) {
  const r = await pool.query(
    `UPDATE videos SET status = 'failed', failure_reason = $2, updated_at = now()
     WHERE id = $1 AND status IN ('uploaded', 'processing')`,
    [id, reason],
  );
  return r.rowCount === 1;
}
