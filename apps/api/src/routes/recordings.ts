import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  publishRecordingSchema,
  recordingRespondSchema,
  recordingSubmitSchema,
} from "@classefy/shared";
import { deleteR2Object, getR2SignedPlaybackUrl } from "../services/r2.js";
import { getServiceSupabaseClient } from "../services/supabase.js";
import { writeApiAudit } from "../services/audit.js";

export async function recordingRoutes(app: FastifyInstance) {
  /**
   * Peon submits uploaded recording to one or more authorized teachers.
   * Re-verifies every teacherId against subject_assignments server-side.
   */
  app.post(
    "/api/recordings/submit",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "peon") {
        return reply.code(403).send({ error: "Only recording staff can route recordings." });
      }

      const input = recordingSubmitSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: rec, error: recErr } = await supabase
        .from("recordings")
        .select("id, institution_id, uploaded_by, classroom_id, subject_id, title, status")
        .eq("id", input.recordingId)
        .single();

      if (recErr || !rec || rec.uploaded_by !== profile.id) {
        return reply.code(403).send({ error: "Recording not found or not owned by caller." });
      }

      // Server-side verification: every selected teacher must be assigned to this (classroom, subject)
      const { data: allowedAssignments, error: saErr } = await supabase
        .from("subject_assignments")
        .select("teacher_id")
        .eq("institution_id", profile.institution_id)
        .eq("classroom_id", rec.classroom_id)
        .eq("subject_id", rec.subject_id)
        .in("teacher_id", input.teacherIds);

      if (saErr) {
        return reply.code(500).send({ error: saErr.message });
      }

      const allowedIds = new Set((allowedAssignments ?? []).map((a) => a.teacher_id));
      const unauthorized = input.teacherIds.filter((id) => !allowedIds.has(id));
      if (unauthorized.length > 0) {
        return reply.code(403).send({
          error: "One or more selected teachers are not authorized for this subject and classroom.",
          details: { unauthorizedTeacherIds: unauthorized },
        });
      }

      const assignmentRows = input.teacherIds.map((teacherId) => ({
        institution_id: profile.institution_id,
        recording_id: rec.id,
        teacher_id: teacherId,
        status: "pending",
      }));

      const { error: assignErr } = await supabase
        .from("recording_assignments")
        .upsert(assignmentRows, { onConflict: "recording_id,teacher_id" });

      if (assignErr) {
        return reply.code(500).send({ error: assignErr.message });
      }

      await supabase
        .from("recordings")
        .update({ status: "sent_to_teachers", updated_at: new Date().toISOString() })
        .eq("id", rec.id);

      // Notify each assigned teacher
      const notifications = input.teacherIds.map((teacherId) => ({
        institution_id: profile.institution_id,
        user_id: teacherId,
        type: "recording_assigned",
        title: "New lecture recording received",
        body: `"${rec.title}" has been routed to your incoming inbox.`,
        link: `/teacher/inbox/${rec.id}`,
      }));

      await supabase.from("notifications").insert(notifications);

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "recording.submitted",
        entityType: "recording",
        entityId: rec.id,
        meta: { teacherIds: input.teacherIds },
      });

      return { status: "sent_to_teachers", assignedCount: input.teacherIds.length };
    }
  );

  /**
   * Short-lived signed R2 playback URL (15 min) after strict authorization check.
   */
  app.get(
    "/api/recordings/:id/play",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const supabase = getServiceSupabaseClient();

      const { data: rec } = await supabase
        .from("recordings")
        .select("id, institution_id, uploaded_by, original_object_key")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!rec) {
        return reply.code(404).send({ error: "Recording not found" });
      }

      let authorized = false;

      if (profile.role === "admin") {
        authorized = true;
      } else if (profile.role === "peon" && rec.uploaded_by === profile.id) {
        authorized = true;
      } else if (profile.role === "teacher") {
        const { data: assign } = await supabase
          .from("recording_assignments")
          .select("id")
          .eq("recording_id", rec.id)
          .eq("teacher_id", profile.id)
          .maybeSingle();
        authorized = Boolean(assign);
      } else if (profile.role === "student") {
        const { data: pubs } = await supabase
          .from("recording_publications")
          .select("id, target_type, target_id, visibility")
          .eq("recording_id", rec.id)
          .is("unpublished_at", null)
          .neq("visibility", "private");

        if (pubs && pubs.length > 0) {
          const classroomIds = pubs
            .filter((p) => p.target_type === "classroom" && p.target_id)
            .map((p) => p.target_id as string);

          if (pubs.some((p) => p.visibility === "institution")) {
            authorized = true;
          } else if (classroomIds.length > 0) {
            const { data: member } = await supabase
              .from("classroom_members")
              .select("id")
              .eq("student_id", profile.id)
              .in("classroom_id", classroomIds)
              .limit(1)
              .maybeSingle();
            authorized = Boolean(member);
          }

          if (!authorized) {
            const lessonIds = pubs
              .filter((p) => p.target_type === "course_lesson" && p.target_id)
              .map((p) => p.target_id as string);
            if (lessonIds.length > 0) {
              const { data: lessons } = await supabase
                .from("course_lessons")
                .select("id, course_chapters(course_units(courses(id, classroom_id, visibility)))")
                .in("id", lessonIds);

              for (const l of lessons ?? []) {
                const ch = Array.isArray(l.course_chapters) ? l.course_chapters[0] : l.course_chapters;
                const unitRaw = ch && Array.isArray(ch.course_units) ? ch.course_units[0] : ch?.course_units;
                const unit = Array.isArray(unitRaw) ? unitRaw[0] : unitRaw;
                const crsRaw = unit && Array.isArray(unit.courses) ? unit.courses[0] : unit?.courses;
                const crs = Array.isArray(crsRaw) ? crsRaw[0] : crsRaw;
                if (!crs) continue;
                if (crs.visibility === "institution") {
                  authorized = true;
                  break;
                }
                if (crs.classroom_id) {
                  const { data: member } = await supabase
                    .from("classroom_members")
                    .select("id")
                    .eq("student_id", profile.id)
                    .eq("classroom_id", crs.classroom_id)
                    .eq("status", "approved")
                    .limit(1)
                    .maybeSingle();
                  if (member) {
                    authorized = true;
                    break;
                  }
                }
              }
            }
          }
        }
      }

      if (!authorized) {
        return reply.code(403).send({ error: "You are not authorized to play this recording." });
      }

      const url = await getR2SignedPlaybackUrl(rec.original_object_key, 900);
      return { url, expiresIn: 900 };
    }
  );

  /**
   * Teacher responds to an assigned recording independently (accept, reject, request_reupload).
   */
  app.post(
    "/api/recordings/assignments/:assignmentId/respond",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "teacher") {
        return reply.code(403).send({ error: "Only teachers can respond to recording assignments." });
      }

      const { assignmentId } = z
        .object({ assignmentId: z.string().uuid() })
        .parse(request.params);
      const input = recordingRespondSchema.parse(request.body);

      if (
        (input.action === "reject" || input.action === "request_reupload") &&
        !input.reason?.trim()
      ) {
        return reply.code(400).send({ error: "A reason is required when rejecting or requesting re-upload." });
      }

      const supabase = getServiceSupabaseClient();
      const { data: assignment } = await supabase
        .from("recording_assignments")
        .select("id, recording_id, teacher_id, recordings(uploaded_by, title)")
        .eq("id", assignmentId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!assignment || assignment.teacher_id !== profile.id) {
        return reply.code(403).send({ error: "Assignment not found or not owned by caller." });
      }

      const nextStatus =
        input.action === "accept"
          ? "accepted"
          : input.action === "reject"
          ? "rejected"
          : "reupload_requested";

      const { error: updErr } = await supabase
        .from("recording_assignments")
        .update({
          status: nextStatus,
          rejection_reason: input.reason ?? null,
          responded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", assignment.id);

      if (updErr) {
        return reply.code(500).send({ error: updErr.message });
      }

      const recMeta = Array.isArray(assignment.recordings)
        ? assignment.recordings[0]
        : assignment.recordings;

      if (recMeta?.uploaded_by && input.action !== "accept") {
        await supabase.from("notifications").insert({
          institution_id: profile.institution_id,
          user_id: recMeta.uploaded_by,
          type: `recording_${nextStatus}`,
          title:
            input.action === "reject"
              ? "Teacher rejected recording"
              : "Teacher requested re-upload",
          body: `${profile.full_name} (${nextStatus.replace("_", " ")}): ${input.reason}`,
          link: "/peon/history",
        });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: `recording.assignment_${nextStatus}`,
        entityType: "recording_assignment",
        entityId: assignment.id,
        meta: { recordingId: assignment.recording_id, reason: input.reason ?? null },
      });

      return { status: nextStatus, assignmentId: assignment.id };
    }
  );

  /**
   * Teacher publishes an edited recording (creates reference in recording_publications, never copies video).
   * Enforces first-publisher ownership rule per classroom.
   */
  app.post(
    "/api/recordings/publish",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "teacher") {
        return reply.code(403).send({ error: "Only teachers can publish recordings." });
      }

      const input = publishRecordingSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: assignment } = await supabase
        .from("recording_assignments")
        .select("id, recording_id, teacher_id")
        .eq("id", input.assignmentId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!assignment || assignment.teacher_id !== profile.id) {
        return reply.code(403).send({ error: "Assignment not found or not owned by caller." });
      }

      if (input.destination === "private") {
        const { data: pub, error } = await supabase
          .from("recording_publications")
          .insert({
            institution_id: profile.institution_id,
            recording_id: assignment.recording_id,
            recording_assignment_id: assignment.id,
            edit_id: input.editId ?? null,
            target_type: "private",
            target_id: null,
            title: input.title ?? null,
            description: input.description ?? null,
            visibility: "private",
            published_by: profile.id,
          })
          .select("id")
          .single();
        if (error) return reply.code(500).send({ error: error.message });
        return { publicationIds: [pub.id] };
      }

      const targets: Array<{ target_type: "classroom" | "course_lesson"; target_id: string }> = [];
      if ((input.destination === "classroom" || input.destination === "both") && input.classroomId) {
        // Check first-publisher ownership rule
        const { data: existingPub } = await supabase
          .from("recording_publications")
          .select("id, published_by")
          .eq("recording_id", assignment.recording_id)
          .eq("target_type", "classroom")
          .eq("target_id", input.classroomId)
          .is("unpublished_at", null)
          .maybeSingle();

        if (existingPub && existingPub.published_by !== profile.id) {
          return reply.code(409).send({
            error: "Another teacher has already published this recording to this classroom.",
          });
        }
        targets.push({ target_type: "classroom", target_id: input.classroomId });
      }

      if ((input.destination === "course" || input.destination === "both") && input.courseLessonId) {
        targets.push({ target_type: "course_lesson", target_id: input.courseLessonId });
      }

      if (targets.length === 0) {
        return reply.code(400).send({ error: "Specify a classroom or course lesson destination." });
      }

      const rows = targets.map((t) => ({
        institution_id: profile.institution_id,
        recording_id: assignment.recording_id,
        recording_assignment_id: assignment.id,
        edit_id: input.editId ?? null,
        target_type: t.target_type,
        target_id: t.target_id,
        title: input.title ?? null,
        description: input.description ?? null,
        visibility: input.visibility,
        published_by: profile.id,
      }));

      const { data: pubs, error: pubErr } = await supabase
        .from("recording_publications")
        .insert(rows)
        .select("id");

      if (pubErr) return reply.code(500).send({ error: pubErr.message });

      await supabase
        .from("recording_assignments")
        .update({ status: "published", updated_at: new Date().toISOString() })
        .eq("id", assignment.id);

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "recording.published",
        entityType: "recording",
        entityId: assignment.recording_id,
        meta: { destination: input.destination, targets },
      });

      return { publicationIds: (pubs ?? []).map((p) => p.id) };
    }
  );

  /**
   * List published lecture videos attached to lessons of a course.
   */
  app.get(
    "/api/courses/:courseId/videos",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { courseId } = z.object({ courseId: z.string().uuid() }).parse(request.params);
      const supabase = getServiceSupabaseClient();

      const { data: course } = await supabase
        .from("courses")
        .select("id, institution_id, classroom_id, status, visibility")
        .eq("id", courseId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!course) {
        return reply.code(404).send({ error: "Course not found." });
      }

      if (profile.role === "student") {
        if (course.status !== "published") {
          return reply.code(403).send({ error: "Course is not published." });
        }
        let enrolled = course.visibility === "institution";
        if (!enrolled && course.classroom_id) {
          const { data: m } = await supabase
            .from("classroom_members")
            .select("id")
            .eq("classroom_id", course.classroom_id)
            .eq("student_id", profile.id)
            .eq("status", "approved")
            .maybeSingle();
          enrolled = Boolean(m);
        }
        if (!enrolled) {
          return reply.code(403).send({ error: "Not enrolled in this course." });
        }
      }

      const { data: units } = await supabase
        .from("course_units")
        .select("course_chapters(course_lessons(id))")
        .eq("course_id", courseId);

      const lessonIds: string[] = [];
      for (const u of units ?? []) {
        const chs = Array.isArray(u.course_chapters) ? u.course_chapters : [];
        for (const ch of chs) {
          const ls = Array.isArray(ch.course_lessons) ? ch.course_lessons : [];
          for (const l of ls) {
            if (l.id) lessonIds.push(l.id);
          }
        }
      }

      if (lessonIds.length === 0) return { videos: [] };

      const { data: pubs } = await supabase
        .from("recording_publications")
        .select("target_id, recording_id, title, recordings(title)")
        .eq("target_type", "course_lesson")
        .in("target_id", lessonIds)
        .is("unpublished_at", null)
        .neq("visibility", "private");

      const videos = (pubs ?? []).map((p) => {
        const r = Array.isArray(p.recordings) ? p.recordings[0] : p.recordings;
        return {
          lessonId: p.target_id as string,
          recordingId: p.recording_id,
          title: p.title ?? r?.title ?? "Watch Lecture",
        };
      });

      return { videos };
    }
  );

  /**
   * Delete a recording (or remove a teacher's own assignment if shared with other teachers).
   * Cleans up the Cloudflare R2 object when the recording itself is removed.
   */
  app.delete(
    "/api/recordings/:id",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const supabase = getServiceSupabaseClient();

      const { data: rec } = await supabase
        .from("recordings")
        .select("id, institution_id, uploaded_by, original_object_key, title")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!rec) {
        return reply.code(404).send({ error: "Recording not found." });
      }

      if (profile.role === "student") {
        return reply.code(403).send({ error: "Students cannot delete recordings." });
      }

      if (profile.role === "peon" && rec.uploaded_by !== profile.id) {
        return reply.code(403).send({ error: "You can only delete recordings you uploaded." });
      }

      if (profile.role === "teacher") {
        const { data: allAssigns } = await supabase
          .from("recording_assignments")
          .select("id, teacher_id")
          .eq("recording_id", rec.id);

        const mine = (allAssigns ?? []).find((a) => a.teacher_id === profile.id);
        if (!mine && rec.uploaded_by !== profile.id) {
          return reply.code(403).send({ error: "You are not assigned to this recording." });
        }

        // If other teachers also have assignments and this teacher didn't upload it, only remove this teacher's assignment.
        const othersExist = (allAssigns ?? []).some((a) => a.teacher_id !== profile.id);
        if (othersExist && rec.uploaded_by !== profile.id && mine) {
          await supabase.from("recording_publications").delete().eq("recording_assignment_id", mine.id);
          await supabase.from("recording_assignments").delete().eq("id", mine.id);
          await writeApiAudit({
            institutionId: profile.institution_id,
            actorId: profile.id,
            action: "recording.assignment_deleted",
            entityType: "recording_assignment",
            entityId: mine.id,
            meta: { recordingId: rec.id },
          });
          return { deleted: "assignment", id: mine.id };
        }
      }

      await deleteR2Object(rec.original_object_key).catch(() => {});

      const { error: delErr } = await supabase
        .from("recordings")
        .delete()
        .eq("id", rec.id)
        .eq("institution_id", profile.institution_id);

      if (delErr) {
        return reply.code(500).send({ error: delErr.message });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "recording.deleted",
        entityType: "recording",
        entityId: rec.id,
        meta: { title: rec.title },
      });

      return { deleted: "recording", id: rec.id };
    }
  );
}
