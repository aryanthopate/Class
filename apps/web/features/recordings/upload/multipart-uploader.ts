import { apiFetch } from "@/lib/api-client";

export const PART_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB parts
const MAX_RETRIES = 3;
const CONCURRENCY = 3;

export interface MultipartInitMeta {
  classroomId: string;
  subjectId: string;
  roomId?: string | null;
  title: string;
  description?: string | null;
  remarks?: string | null;
  lectureDate: string;
  startTime?: string | null;
  endTime?: string | null;
}

export interface UploadProgressState {
  percent: number;
  uploadedBytes: number;
  totalBytes: number;
}

async function uploadPartWithRetry(
  url: string,
  chunk: Blob,
  signal: AbortSignal
): Promise<string> {
  let attempt = 0;
  while (attempt < MAX_RETRIES) {
    try {
      const res = await fetch(url, {
        method: "PUT",
        body: chunk,
        signal,
      });
      if (!res.ok) {
        throw new Error(`Part upload failed with HTTP ${res.status}`);
      }
      const etag = res.headers.get("ETag") ?? res.headers.get("etag") ?? "";
      if (!etag) {
        throw new Error("Missing ETag header from R2 (check R2 CORS ExposeHeaders: ETag)");
      }
      return etag.replaceAll('"', "");
    } catch (err) {
      if (signal.aborted) throw err;
      attempt++;
      if (attempt >= MAX_RETRIES) throw err;
      await new Promise((r) => setTimeout(r, 600 * 2 ** attempt));
    }
  }
  throw new Error("Exhausted part upload retries");
}

export async function uploadRecordingMultipart(params: {
  file: File;
  meta: MultipartInitMeta;
  token: string;
  signal: AbortSignal;
  onProgress: (state: UploadProgressState) => void;
  onWakingUp?: (waking: boolean) => void;
}): Promise<{ recordingId: string; uploadId: string }> {
  const { file, meta, token, signal, onProgress, onWakingUp } = params;
  const partCount = Math.max(1, Math.ceil(file.size / PART_SIZE_BYTES));

  const init = await apiFetch<{
    recordingId: string;
    uploadId: string;
    partUrls: Array<{ partNumber: number; url: string }>;
  }>("/api/uploads/init", {
    method: "POST",
    token,
    onWakingUp,
    body: JSON.stringify({
      ...meta,
      filename: file.name,
      mimeType: file.type || "video/mp4",
      sizeBytes: file.size,
      partCount,
    }),
  });

  const completedParts: Array<{ partNumber: number; etag: string }> = [];
  let uploadedBytes = 0;
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < init.partUrls.length) {
      if (signal.aborted) return;
      const idx = nextIndex++;
      const part = init.partUrls[idx]!;
      const start = (part.partNumber - 1) * PART_SIZE_BYTES;
      const end = Math.min(file.size, start + PART_SIZE_BYTES);
      const chunk = file.slice(start, end);

      const etag = await uploadPartWithRetry(part.url, chunk, signal);
      completedParts.push({ partNumber: part.partNumber, etag });
      uploadedBytes += chunk.size;
      onProgress({
        uploadedBytes,
        totalBytes: file.size,
        percent: Math.min(99, Math.round((uploadedBytes / file.size) * 100)),
      });
    }
  }

  try {
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, partCount) }, () => worker())
    );

    await apiFetch("/api/uploads/complete", {
      method: "POST",
      token,
      onWakingUp,
      body: JSON.stringify({
        recordingId: init.recordingId,
        uploadId: init.uploadId,
        parts: completedParts,
      }),
    });

    onProgress({ uploadedBytes: file.size, totalBytes: file.size, percent: 100 });
    return { recordingId: init.recordingId, uploadId: init.uploadId };
  } catch (err) {
    if (signal.aborted) {
      await apiFetch("/api/uploads/abort", {
        method: "POST",
        token,
        body: JSON.stringify({
          recordingId: init.recordingId,
          uploadId: init.uploadId,
          reason: "Aborted by user",
        }),
      }).catch(() => {});
    }
    throw err;
  }
}
