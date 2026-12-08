import { S3Client } from "@aws-sdk/client-s3";
import { env } from "../config/env.js";

function makeClient(endpoint: string) {
  return new S3Client({
    endpoint,
    region: env.s3Region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.s3AccessKey,
      secretAccessKey: env.s3SecretKey,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

export const s3 = makeClient(env.s3Endpoint); // server to storage calls
export const s3Public = makeClient(env.s3PublicEndpoint); //signing browser URL only
export const BUCKET = env.s3Bucket;
