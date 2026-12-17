import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getServiceSupabaseClient } from "../services/supabase.js";
import { getR2SignedPlaybackUrl, getR2SignedPutUrl } from "../services/r2.js";
import { writeApiAudit } from "../services/audit.js";

const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function extFromMime(mime: string): string {
  if (mime === "application/pdf") return "pdf";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

export async function assignmentRoutes(app: FastifyInstance) {
  app.post(
    "/api/assignments/:id/upload-url",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "student") {
        return reply.code(403).send({ error: "Only students can upload assignment files." });
      }
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const { mimeType, fileName } = z
        .object({
          mimeType: z.string().min(3).max(120),
          fileName: z.string().min(1).max(200),
        })
        .parse(request.body);

      if (!ALLOWED_MIME.has(mimeType)) {
        return reply.code(400).send({ error: "Only PDF, PNG, JPG, or WEBP files are allowed." });
      }

      const supabase = getServiceSupabaseClient();
      const { data: assign } = await supabase
        .from("assignments")
        .select("id, classroom_id, is_published")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!assign || !assign.is_published) {
        return reply.code(404).send({ error: "Published assignment not found." });
      }

      const { data: member } = await supabase
        .from("classroom_members")
        .select("id")
        .eq("classroom_id", assign.classroom_id)
        .eq("student_id", profile.id)
        .eq("status", "approved")
        .maybeSingle();

      if (!member) {
        return reply.code(403).send({ error: "You are not enrolled in this classroom." });
      }

      const ext = extFromMime(mimeType);
      const objectKey = `inst/${profile.institution_id}/assignments/${id}/${profile.id}/${randomUUID()}.${ext}`;
      const uploadUrl = await getR2SignedPutUrl(objectKey, mimeType, 900);

      return { objectKey, uploadUrl, fileName };
    }
  );

  app.post(
    "/api/assignments/:id/submit",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "student") {
        return reply.code(403).send({ error: "Only students can submit assignments." });
      }

      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const input = z
        .object({
          targetTeacherId: z.string().uuid(),
          textAnswer: z.string().max(10000).optional(),
          file: z
            .object({
              objectKey: z.string().min(5).max(500),
              fileName: z.string().min(1).max(200),
              mimeType: z.string().min(3).max(120),
            })
            .optional(),
        })
        .parse(request.body);

      if (!input.textAnswer?.trim() && !input.file) {
        return reply.code(400).send({ error: "Provide a PDF/image file or a text response." });
      }

      const supabase = getServiceSupabaseClient();
      const { data: assign } = await supabase
        .from("assignments")
        .select("id, title, classroom_id, is_published")
        .eq("id", id)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!assign || !assign.is_published) {
        return reply.code(404).send({ error: "Published assignment not found." });
      }

      if (input.file && !input.file.objectKey.startsWith(`inst/${profile.institution_id}/assignments/${id}/`)) {
        return reply.code(403).send({ error: "Invalid file key for this assignment." });
      }

      const { data: teacher } = await supabase
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", input.targetTeacherId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!teacher || teacher.role !== "teacher") {
        return reply.code(400).send({ error: "Selected teacher not found in your institution." });
      }

      const metaPayload = {
        targetTeacherId: teacher.id,
        targetTeacherName: teacher.full_name,
        reviewStatus: "pending",
        reviewComment: null as string | null,
        files: input.file ? [input.file] : [],
      };

      const { data: sub, error } = await supabase
        .from("assignment_submissions")
        .upsert(
          {
            institution_id: profile.institution_id,
            assignment_id: id,
            student_id: profile.id,
            text_answer: input.textAnswer?.trim() || null,
            file_keys: metaPayload,
            submitted_at: new Date().toISOString(),
            feedback: null,
            marks_obtained: null,
            graded_by: null,
            graded_at: null,
          },
          { onConflict: "assignment_id,student_id" }
        )
        .select("id")
        .single();

      if (error || !sub) {
        return reply.code(500).send({ error: error?.message ?? "Failed to submit assignment" });
      }

      await supabase.from("notifications").insert({
        institution_id: profile.institution_id,
        user_id: teacher.id,
        type: "assignment_submitted",
        title: `Assignment submitted: ${assign.title}`,
        body: `${profile.full_name} submitted ${input.file ? input.file.fileName : "a response"} for your review.`,
        link: "/teacher/assignments",
      });

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "assignment.submitted",
        entityType: "assignment_submission",
        entityId: sub.id,
        meta: { assignmentId: id, targetTeacherId: teacher.id, hasFile: Boolean(input.file) },
      });

      return { id: sub.id, reviewStatus: "pending", targetTeacherName: teacher.full_name };
    }
  );

  app.get(
    "/api/assignments/file-url",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { key } = z.object({ key: z.string().min(5).max(500) }).parse(request.query);

      if (!key.startsWith(`inst/${profile.institution_id}/assignments/`)) {
        return reply.code(403).send({ error: "Access denied for this file." });
      }

      const url = await getR2SignedPlaybackUrl(key, 900);
      return { url };
    }
  );

  app.post(
    "/api/assignments/submissions/:submissionId/review",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "teacher" && profile.role !== "admin") {
        return reply.code(403).send({ error: "Only teachers can accept or decline submissions." });
      }

      const { submissionId } = z.object({ submissionId: z.string().uuid() }).parse(request.params);
      const input = z
        .object({
          decision: z.enum(["accepted", "declined"]),
          reason: z.string().max(1000).optional(),
          marksObtained: z.number().min(0).max(1000).optional(),
        })
        .parse(request.body);

      if (input.decision === "declined" && !input.reason?.trim()) {
        return reply.code(400).send({ error: "A reason is required when declining a submission." });
      }

      const supabase = getServiceSupabaseClient();
      const { data: sub } = await supabase
        .from("assignment_submissions")
        .select("id, assignment_id, student_id, file_keys, assignments(title)")
        .eq("id", submissionId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!sub) {
        return reply.code(404).send({ error: "Submission not found." });
      }

      const existingMeta =
        sub.file_keys && typeof sub.file_keys === "object" && !Array.isArray(sub.file_keys)
          ? (sub.file_keys as Record<string, unknown>)
          : { files: Array.isArray(sub.file_keys) ? sub.file_keys : [] };

      const commentText =
        input.decision === "accepted"
          ? input.reason?.trim() || "Accepted"
          : input.reason!.trim();

      const nextMeta = {
        ...existingMeta,
        reviewStatus: input.decision,
        reviewComment: commentText,
        reviewedByName: profile.full_name,
      };

      const updatePayload: Record<string, unknown> = {
        file_keys: nextMeta,
        feedback:
          input.decision === "accepted"
            ? `Accepted${input.reason?.trim() ? `: ${input.reason.trim()}` : ""}`
            : `Declined: ${commentText}`,
        graded_by: profile.id,
        graded_at: new Date().toISOString(),
      };
      if (input.marksObtained !== undefined) {
        updatePayload.marks_obtained = input.marksObtained;
      }

      const { error } = await supabase
        .from("assignment_submissions")
        .update(updatePayload)
        .eq("id", sub.id);

      if (error) {
        return reply.code(500).send({ error: error.message });
      }

      const assignRaw = Array.isArray(sub.assignments) ? sub.assignments[0] : sub.assignments;
      const assignTitle = assignRaw?.title ?? "Assignment";

      await supabase.from("notifications").insert({
        institution_id: profile.institution_id,
        user_id: sub.student_id,
        type: `assignment_${input.decision}`,
        title:
          input.decision === "accepted"
            ? `Assignment accepted: ${assignTitle}`
            : `Assignment declined: ${assignTitle}`,
        body:
          input.decision === "accepted"
            ? `${profile.full_name} accepted your submission.`
            : `${profile.full_name} declined your submission: ${commentText}`,
        link: "/student/assignments",
      });

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: `assignment.submission_${input.decision}`,
        entityType: "assignment_submission",
        entityId: sub.id,
        meta: { reason: commentText },
      });

      return { status: input.decision, comment: commentText };
    }
  );
}
