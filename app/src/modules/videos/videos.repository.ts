import { pool } from "../../db/pool";
import type { VideoStatus } from "./video-status";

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
