import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { BUCKET, s3, s3Public } from "./s3.js";

export async function startMultipart(key: string, contentType: string) {
  const out = await s3.send(
    new CreateMultipartUploadCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType,
    }),
  );
  if (!out.UploadId) throw new Error("S3 returned no UploadId");
  return out.UploadId;
}

export function presignPart(
  key: string,
  uploadId: string,
  partNumber: number,
  expiresIn = 900,
) {
  return getSignedUrl(
    s3Public,
    new UploadPartCommand({
      Bucket: BUCKET,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
    }),
    { expiresIn },
  );
}
export type UploadedPart = { PartNumber: number; ETag: string; Size: number };

export async function listUploadedParts(key: string, uploadId: string) {
  const parts: UploadedPart[] = [];
  let marker: string | undefined;
  do {
    const out = await s3.send(
      new ListPartsCommand({
        Bucket: BUCKET,
        Key: key,
        UploadId: uploadId,
        PartNumberMarker: marker,
      }),
    );
    for (const p of out.Parts ?? []) {
      if (p.PartNumber && p.ETag && p.Size !== undefined) {
        parts.push({ PartNumber: p.PartNumber, ETag: p.ETag, Size: p.Size });
      }
    }
    marker = out.IsTruncated ? out.NextPartNumberMarker : undefined;
  } while (marker);
  return parts.sort((a, b) => a.PartNumber - b.PartNumber);
}
export async function completeMultipart(
  key: string,
  uploadId: string,
  parts: UploadedPart[],
) {
  await s3.send(
    new CompleteMultipartUploadCommand({
      Bucket: BUCKET,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts.map((p) => ({ PartNumber: p.PartNumber, ETag: p.ETag })),
      },
    }),
  );
}

export async function abortMultipart(key: string, uploadId: string) {
  await s3.send(
    new AbortMultipartUploadCommand({
      Bucket: BUCKET,
      Key: key,
      UploadId: uploadId,
    }),
  );
}
export async function objectSize(key: string): Promise<number | null> {
  try {
    const out = await s3.send(
      new HeadObjectCommand({ Bucket: BUCKET, Key: key }),
    );
    return out.ContentLength ?? null;
  } catch (err) {
    if ((err as { name?: string }).name === "NotFound") return null;
    throw err;
  }
}

export async function readFirstBytes(key: string, n: number) {
  const out = await s3.send(
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Range: `bytes=0-${n - 1}`,
    }),
  );
  return out.Body ? out.Body.transformToByteArray() : new Uint8Array();
}

export async function deleteObject(key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}
