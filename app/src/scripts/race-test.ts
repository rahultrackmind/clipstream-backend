import { pool } from "../db/pool";
import { uuidv7 } from "../lib/ids";
import { transitionStatus } from "../modules/videos/videos.repository";

async function createVideo(): Promise<string> {
  const userId = uuidv7();
  const videoId = uuidv7();
  await pool.query(
    `INSERT INTO users(id, email, password_hash, display_name) VALUES ($1, $2, 'x', 'Race tester')`,
    [userId, `race-${userId}@test.local`],
  );

  await pool.query(
    `INSERT INTO videos (id, owner_id, title) VALUES ($1,$2, 'Race video')`,
    [videoId, userId],
  );
  return videoId;
}
async function naiveTransition(videoId: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT status FROM videos WHERE id = $1", [
    videoId,
  ]);
  if (rows[0].status !== "uploading") return false;
  await pool.query(`UPDATE videos SET status = 'uploaded' WHERE id = $1`, [
    videoId,
  ]);
  return true;
}
async function race(name: string, fn: (id: string) => Promise<boolean>) {
  const videoId = await createVideo();
  const results = await Promise.all(
    Array.from({ length: 10 }, () => fn(videoId)),
  );
  console.log(
    `${name}: ${results.filter(Boolean).length} of 10 think they won`,
  );
}

async function main() {
  await race("naive", naiveTransition);
  await race("compare-and-set", (id) =>
    transitionStatus(id, "uploading", "uploaded"),
  );
  await pool.end();
}
main();
