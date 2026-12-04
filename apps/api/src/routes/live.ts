import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getServiceSupabaseClient } from "../services/supabase.js";
import { writeApiAudit } from "../services/audit.js";
import { getR2SignedPutUrl } from "../services/r2.js";

const uuidLike = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

const createLiveSessionSchema = z.object({
  classroomId: uuidLike,
  subjectId: uuidLike,
  title: z.string().min(2).max(160),
  mode: z.enum(["online", "physical", "stream"]),
  scheduledStart: z.string().datetime(),
  scheduledEnd: z.string().datetime(),
  roomId: uuidLike.optional().nullable(),
  streamEmbedUrl: z.string().url().optional().nullable(),
});

const updateStatusSchema = z.object({
  status: z.enum(["scheduled", "live", "ended", "cancelled"]),
});

const saveLiveRecordingSchema = z.object({
  objectKey: z.string().min(5).max(500),
  title: z.string().min(2).max(160),
  mimeType: z.string().min(3).max(120).default("video/webm"),
  sizeBytes: z.number().int().nonnegative().optional(),
  durationSec: z.number().int().nonnegative().optional(),
});

async function notifyClassroomStudents(params: {
  institutionId: string;
  classroomId: string;
  title: string;
  body: string;
  link: string;
}) {
  const supabase = getServiceSupabaseClient();
  const { data: members } = await supabase
    .from("classroom_members")
    .select("student_id")
    .eq("classroom_id", params.classroomId);

  if (!members || members.length === 0) return;

  await supabase.from("notifications").insert(
    members.map((m) => ({
      institution_id: params.institutionId,
      user_id: m.student_id,
      type: "live_session",
      title: params.title,
      body: params.body,
      link: params.link,
    }))
  );
}

export async function liveRoutes(app: FastifyInstance) {
  app.post(
    "/api/live/sessions",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "teacher" && profile.role !== "admin") {
        return reply.code(403).send({ error: "Only teachers or admins can schedule sessions." });
      }

      const input = createLiveSessionSchema.parse(request.body);
      if (new Date(input.scheduledEnd) <= new Date(input.scheduledStart)) {
        return reply.code(400).send({ error: "End time must be after start time." });
      }

      const supabase = getServiceSupabaseClient();

      if (profile.role === "teacher") {
        const [{ data: sa }, { data: ct }] = await Promise.all([
          supabase
            .from("subject_assignments")
            .select("id")
            .eq("teacher_id", profile.id)
            .eq("classroom_id", input.classroomId)
            .limit(1)
            .maybeSingle(),
          supabase
            .from("classroom_teachers")
            .select("id")
            .eq("teacher_id", profile.id)
            .eq("classroom_id", input.classroomId)
            .limit(1)
            .maybeSingle(),
        ]);
        if (!sa && !ct) {
          return reply.code(403).send({ error: "You are not assigned to this classroom." });
        }
      }

      const roomSlug =
        input.mode === "online"
          ? `classefy-${profile.institution_id.slice(0, 6)}-${crypto.randomUUID().slice(0, 8)}`
          : null;

      const { data: session, error } = await supabase
        .from("live_sessions")
        .insert({
          institution_id: profile.institution_id,
          classroom_id: input.classroomId,
          subject_id: input.subjectId,
          teacher_id: profile.id,
          room_id: input.roomId ?? null,
          mode: input.mode,
          title: input.title,
          scheduled_start: input.scheduledStart,
          scheduled_end: input.scheduledEnd,
          livekit_room_name: roomSlug,
          stream_embed_url: input.streamEmbedUrl ?? null,
          status: "scheduled",
        })
        .select("id, livekit_room_name, status")
        .single();

      if (error || !session) {
        return reply.code(500).send({ error: error?.message ?? "Failed to create live session" });
      }

      await notifyClassroomStudents({
        institutionId: profile.institution_id,
        classroomId: input.classroomId,
        title: `New ${input.mode === "online" ? "Live Class" : "Class Session"}: ${input.title}`,
        body: `Scheduled for ${new Date(input.scheduledStart).toLocaleString()}`,
        link: input.mode === "online" ? `/student/live/${session.id}` : "/student/classrooms",
      });

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "live_session.created",
        entityType: "live_session",
        entityId: session.id,
        meta: { mode: input.mode, classroomId: input.classroomId },
      });

      return session;
    }
  );

  app.patch(
    "/api/live/sessions/:id/status",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { id } = z.object({ id: uuidLike }).parse(request.params);
      const { status } = updateStatusSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: session } = await supabase
        .from("live_sessions")
        .select("id, institution_id, teacher_id, classroom_id, title, mode")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!session) {
        return reply.code(404).send({ error: "Session not found." });
      }
      if (profile.role !== "admin" && session.teacher_id !== profile.id) {
        return reply.code(403).send({ error: "Only the session teacher or admin can update status." });
      }

      const { error } = await supabase
        .from("live_sessions")
        .update({ status })
        .eq("id", id);

      if (error) return reply.code(500).send({ error: error.message });

      if (status === "live" && session.mode === "online") {
        await notifyClassroomStudents({
          institutionId: profile.institution_id,
          classroomId: session.classroom_id,
          title: `Live Class Started: ${session.title}`,
          body: "Your teacher is live now. Click to join the classroom.",
          link: `/student/live/${session.id}`,
        });
      }

      return { id, status };
    }
  );

  app.post(
    "/api/live/sessions/:id/upload-url",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { id } = z.object({ id: uuidLike }).parse(request.params);
      const { mimeType } = z
        .object({ mimeType: z.string().min(3).max(120).default("video/webm") })
        .parse(request.body ?? {});

      const supabase = getServiceSupabaseClient();
      const { data: session } = await supabase
        .from("live_sessions")
        .select("id, institution_id, teacher_id")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!session) {
        return reply.code(404).send({ error: "Live session not found." });
      }
      if (profile.role !== "admin" && session.teacher_id !== profile.id) {
        return reply.code(403).send({ error: "Only the session teacher can upload its recording." });
      }

      const ext = mimeType.includes("mp4") ? "mp4" : "webm";
      const objectKey = `inst/${profile.institution_id}/live/${id}/${crypto.randomUUID()}.${ext}`;
      const uploadUrl = await getR2SignedPutUrl(objectKey, mimeType, 900);

      return { objectKey, uploadUrl };
    }
  );

  app.post(
    "/api/live/sessions/:id/save-recording",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { id } = z.object({ id: uuidLike }).parse(request.params);
      const input = saveLiveRecordingSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const expectedPrefix = `inst/${profile.institution_id}/`;
      if (!input.objectKey.startsWith(expectedPrefix)) {
        return reply.code(403).send({ error: "Invalid recording object key for your institution." });
      }

      const { data: session } = await supabase
        .from("live_sessions")
        .select("id, institution_id, teacher_id, classroom_id, subject_id, room_id")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!session) {
        return reply.code(404).send({ error: "Live session not found." });
      }
      if (profile.role !== "admin" && session.teacher_id !== profile.id) {
        return reply.code(403).send({ error: "Only the session teacher can save its recording." });
      }

      const { data: rec, error: recErr } = await supabase
        .from("recordings")
        .insert({
          institution_id: profile.institution_id,
          uploaded_by: profile.id,
          classroom_id: session.classroom_id,
          subject_id: session.subject_id,
          room_id: session.room_id,
          title: input.title,
          remarks: "Recorded directly from Live Class",
          original_object_key: input.objectKey,
          mime_type: input.mimeType,
          size_bytes: input.sizeBytes ?? null,
          duration_sec: input.durationSec ?? null,
          status: "accepted",
        })
        .select("id")
        .single();

      if (recErr || !rec) {
        return reply.code(500).send({ error: recErr?.message ?? "Failed to save recording" });
      }

      const { data: assign, error: assignErr } = await supabase
        .from("recording_assignments")
        .insert({
          institution_id: profile.institution_id,
          recording_id: rec.id,
          teacher_id: session.teacher_id,
          status: "accepted",
        })
        .select("id")
        .single();

      if (assignErr || !assign) {
        return reply.code(500).send({ error: assignErr?.message ?? "Failed to create studio assignment" });
      }

      await supabase.from("live_sessions").update({ status: "ended" }).eq("id", id);

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "live_session.recording_saved",
        entityType: "recording",
        entityId: rec.id,
        meta: { liveSessionId: id, assignmentId: assign.id },
      });

      return { recordingId: rec.id, assignmentId: assign.id };
    }
  );

  app.delete(
    "/api/live/sessions/:id",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { id } = z.object({ id: uuidLike }).parse(request.params);
      const supabase = getServiceSupabaseClient();

      const { data: session } = await supabase
        .from("live_sessions")
        .select("id, institution_id, teacher_id, title")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!session) {
        return reply.code(404).send({ error: "Live session not found." });
      }
      if (profile.role !== "admin" && session.teacher_id !== profile.id) {
        return reply.code(403).send({ error: "Only the session teacher or admin can delete this session." });
      }

      const { error: delErr } = await supabase
        .from("live_sessions")
        .delete()
        .eq("id", id)
        .eq("institution_id", profile.institution_id);

      if (delErr) {
        return reply.code(500).send({ error: delErr.message });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "live_session.deleted",
        entityType: "live_session",
        entityId: id,
        meta: { title: session.title },
      });

      return { deleted: true, id };
    }
  );
}
