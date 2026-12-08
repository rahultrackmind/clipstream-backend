import { CreateBucketCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
import { BUCKET, s3 } from "./s3.js";

async function main() {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    console.log(`Bucket ${BUCKET} already exists`);
  } catch (err) {
    if ((err as { name?: string }).name !== "NotFound") throw err;
    await s3.send(new CreateBucketCommand({ Bucket: BUCKET }));
    console.log(`Created bucker ${BUCKET}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
const MIN_PART = 8 * 1024 * 1024;
const MAX_PARTS = 10_000;

export function choosePartSize(sizeBytes: number) {
  return Math.max(MIN_PART, Math.ceil(sizeBytes / MAX_PARTS));
}
