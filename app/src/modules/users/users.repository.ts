import { pool } from "../../db/pool.js";

export type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
};

export async function insertUser(u: {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
}) {
  await pool.query(
    `INSERT INTO users (id, email, password_hash, display_name) VALUES ($1,$2,$3,$4)`,
    [u.id, u.email, u.passwordHash, u.displayName],
  );
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(
    `SELECT * FROM users WHERE lower(email) = lower($1)`,
    [email],
  );
  return rows[0] ?? null;
}

export async function findUserById(id: string) {
  const { rows } = await pool.query<Omit<UserRow, "password_hash">>(
    "SELECT id, email, display_name FROM users WHERE id = $1",
    [id],
  );
  return rows[0] ?? null;
}
