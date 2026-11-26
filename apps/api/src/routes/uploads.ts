import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { uploadInitSchema, uploadCompleteSchema } from "@classefy/shared";
import {
  abortR2MultipartUpload,
  completeR2MultipartUpload,
  initR2MultipartUpload,
} from "../services/r2.js";
import { getServiceSupabaseClient } from "../services/supabase.js";
import { writeApiAudit } from "../services/audit.js";

function extFromMime(mime: string): string {
  if (mime === "video/webm") return "webm";
  if (mime === "video/quicktime") return "mov";
  if (mime === "video/x-matroska") return "mkv";
  return "mp4";
}

export async function uploadRoutes(app: FastifyInstance) {
  app.post(
    "/api/uploads/init",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "peon") {
        return reply.code(403).send({ error: "Only recording staff (peon) can initiate lecture uploads." });
      }

      const input = uploadInitSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      // Verify classroom belongs to caller's institution
      const { data: classroom, error: clsErr } = await supabase
        .from("classrooms")
        .select("id, institution_id")
        .eq("id", input.classroomId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (clsErr || !classroom) {
        return reply.code(403).send({ error: "Classroom not found in your institution." });
      }

      const recordingId = randomUUID();
      const ext = extFromMime(input.mimeType);
      const objectKey = `inst/${profile.institution_id}/recordings/${recordingId}/original.${ext}`;

      const { uploadId, partUrls } = await initR2MultipartUpload({
        key: objectKey,
        contentType: input.mimeType,
        partCount: input.partCount,
      });

      const { error: insertErr } = await supabase.from("recordings").insert({
        id: recordingId,
        institution_id: profile.institution_id,
        uploaded_by: profile.id,
        classroom_id: input.classroomId,
        subject_id: input.subjectId,
        room_id: input.roomId ?? null,
        title: input.title,
        description: input.description ?? null,
        remarks: input.remarks ?? null,
        lecture_date: input.lectureDate,
        start_time: input.startTime ?? null,
        end_time: input.endTime ?? null,
        original_object_key: objectKey,
        size_bytes: input.sizeBytes,
        mime_type: input.mimeType,
        status: "uploading",
      });

      if (insertErr) {
        await abortR2MultipartUpload({ key: objectKey, uploadId }).catch(() => {});
        return reply.code(500).send({ error: insertErr.message });
      }

      return {
        recordingId,
        uploadId,
        objectKey,
        partUrls,
      };
    }
  );

  app.post(
    "/api/uploads/complete",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "peon") {
        return reply.code(403).send({ error: "Only recording staff can complete uploads." });
      }

      const input = uploadCompleteSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: rec, error: recErr } = await supabase
        .from("recordings")
        .select("id, institution_id, uploaded_by, original_object_key")
        .eq("id", input.recordingId)
        .single();

      if (recErr || !rec || rec.uploaded_by !== profile.id) {
        return reply.code(403).send({ error: "Recording not found or not owned by caller." });
      }

      await completeR2MultipartUpload({
        key: rec.original_object_key,
        uploadId: input.uploadId,
        parts: input.parts,
      });

      const { error: updErr } = await supabase
        .from("recordings")
        .update({
          status: "uploaded",
          checksum: input.checksum ?? null,
          duration_sec: input.durationSec ? Math.round(input.durationSec) : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", rec.id);

      if (updErr) {
        return reply.code(500).send({ error: updErr.message });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "recording.uploaded",
        entityType: "recording",
        entityId: rec.id,
        meta: { objectKey: rec.original_object_key },
      });

      return { status: "uploaded", recordingId: rec.id };
    }
  );

  app.post(
    "/api/uploads/abort",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const body = z
        .object({
          recordingId: z.string().uuid(),
          uploadId: z.string().min(1),
          reason: z.string().max(500).optional(),
        })
        .parse(request.body);

      const supabase = getServiceSupabaseClient();
      const { data: rec } = await supabase
        .from("recordings")
        .select("id, uploaded_by, original_object_key")
        .eq("id", body.recordingId)
        .single();

      if (!rec || (rec.uploaded_by !== profile.id && profile.role !== "admin")) {
        return reply.code(403).send({ error: "Forbidden" });
      }

      await abortR2MultipartUpload({
        key: rec.original_object_key,
        uploadId: body.uploadId,
      }).catch(() => {});

      await supabase
        .from("recordings")
        .update({
          status: "failed",
          failure_reason: body.reason ?? "Upload aborted by user",
          updated_at: new Date().toISOString(),
        })
        .eq("id", rec.id);

      return { status: "aborted" };
    }
  );
}
