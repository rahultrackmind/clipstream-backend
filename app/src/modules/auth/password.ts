import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384; // 16mb of memory
const R = 8; // memory block size
const P = 1; //Parallelism
const KEYLEN = 64;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  len: number,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, len, { N: n, r, p }, (err, key) => {
      err ? reject(err) : resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P, KEYLEN);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [algo, n, r, p, saltB64, keyB64] = stored.split("$");
  //scrypt $ 16384 $ 8 $ 1 $ WldsdmFt... $ KjlzZTEz...
  //   │        │    │   │     │            │
  //  algo      N    r   p    salt         hash
  //                           (Base64)   (Base64)

  if (algo !== "scrypt" || !n || !r || !p || !saltB64 || !keyB64) return false;

  const expected = Buffer.from(keyB64, "base64");
  const actual = await derive(
    password,
    Buffer.from(saltB64, "base64"),
    Number(n),
    Number(r),
    Number(p),
    expected.length,
  );
  return timingSafeEqual(actual, expected);
  //   Hackers can send millions of requests and measure microsecond response time differences to figure out which characters matched. This is known as a Timing Side-Channel Attack.

  // What timingSafeEqual does:
  // timingSafeEqual is built into Node's crypto module. It always inspects every single byte from start to finish, guaranteeing that the comparison takes the exact same amount of time whether 0 bytes matched or all bytes matched.

  // This completely eliminates timing attacks.
}
