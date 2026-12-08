try {
  process.loadEnvFile();
} catch {
  // No.env file user real env variables
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env variable: ${name}`);
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 5 * 1024 ** 3), //5 GB
  s3Endpoint: required("S3_ENDPOINT"),
  s3PublicEndpoint: required("S3_PUBLIC_ENDPOINT"),
  s3Region: process.env.S3_REGION ?? "us-east-1",
  s3AccessKey: required("S3_ACCESS_KEY"),
  s3SecretKey: required("S3_SECRET_KEY"),
  s3Bucket: required("S3_BUCKET"),
  redisUrl: required("REDIS_URL"),
};

if (env.jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters");
}

export const isProd = env.nodeEnv === "production";
