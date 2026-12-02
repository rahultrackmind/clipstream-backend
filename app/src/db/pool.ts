import { Pool, PoolClient } from "pg";
import { env } from "../config/env.js";

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000, //loses connections nobody has used for 30 seconds
  connectionTimeoutMillis: 5_000, //all 10 connections stay busy, a waiting query gives up after 5 seconds with an error, instead of waiting forever while the user stares at a spinner
  statement_timeout: 10_000, //tells Postgres itself to cancel any query running longer than 10 seconds, so one runaway query can't hold a connection hostage.
});

pool.on("error", (err) => {
  console.log("Idle database connection failed", err);
});

// This will alot 1 connection so the whole transaction will run in one connection at the end it will free the connection.
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
