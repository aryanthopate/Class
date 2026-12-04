import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getApiEnv } from "../env.js";

let r2Client: S3Client | null = null;

export function isR2Configured(): boolean {
  const env = getApiEnv();
  return Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET
  );
}

function getR2Client(): { client: S3Client; bucket: string } {
  const env = getApiEnv();
  if (
    !env.R2_ACCOUNT_ID ||
    !env.R2_ACCESS_KEY_ID ||
    !env.R2_SECRET_ACCESS_KEY ||
    !env.R2_BUCKET
  ) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET."
    );
  }

  if (!r2Client) {
    r2Client = new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  return { client: r2Client, bucket: env.R2_BUCKET };
}

export async function initR2MultipartUpload(params: {
  key: string;
  contentType: string;
  partCount: number;
}): Promise<{ uploadId: string; partUrls: Array<{ partNumber: number; url: string }> }> {
  const { client, bucket } = getR2Client();

  const createRes = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: params.key,
      ContentType: params.contentType,
    })
  );

  if (!createRes.UploadId) {
    throw new Error("Failed to initiate R2 multipart upload");
  }

  const uploadId = createRes.UploadId;
  const partUrls: Array<{ partNumber: number; url: string }> = [];

  for (let partNumber = 1; partNumber <= params.partCount; partNumber++) {
    const cmd = new UploadPartCommand({
      Bucket: bucket,
      Key: params.key,
      UploadId: uploadId,
      PartNumber: partNumber,
    });
    const url = await getSignedUrl(client, cmd, { expiresIn: 3600 });
    partUrls.push({ partNumber, url });
  }

  return { uploadId, partUrls };
}

export async function completeR2MultipartUpload(params: {
  key: string;
  uploadId: string;
  parts: Array<{ partNumber: number; etag: string }>;
}) {
  const { client, bucket } = getR2Client();

  await client.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: params.key,
      UploadId: params.uploadId,
      MultipartUpload: {
        Parts: params.parts
          .slice()
          .sort((a, b) => a.partNumber - b.partNumber)
          .map((p) => ({
            PartNumber: p.partNumber,
            ETag: p.etag,
          })),
      },
    })
  );
}

export async function abortR2MultipartUpload(params: {
  key: string;
  uploadId: string;
}) {
  const { client, bucket } = getR2Client();
  await client.send(
    new AbortMultipartUploadCommand({
      Bucket: bucket,
      Key: params.key,
      UploadId: params.uploadId,
    })
  );
}

export async function getR2SignedPlaybackUrl(
  key: string,
  expiresInSeconds = 900
): Promise<string> {
  const { client, bucket } = getR2Client();
  const cmd = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });
  return getSignedUrl(client, cmd, { expiresIn: expiresInSeconds });
}

export async function getR2SignedPutUrl(
  key: string,
  contentType: string,
  expiresInSeconds = 900
): Promise<string> {
  const { client, bucket } = getR2Client();
  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(client, cmd, { expiresIn: expiresInSeconds });
}

export async function deleteR2Object(key: string): Promise<void> {
  if (!isR2Configured() || !key) return;
  const { client, bucket } = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}
