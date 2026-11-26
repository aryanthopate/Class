import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getServiceSupabaseClient } from "../services/supabase.js";

const markAttendanceSchema = z.object({
  sessionId: z.string().uuid(),
  code: z.string().min(4).max(16),
});

export async function attendanceRoutes(app: FastifyInstance) {
  app.post(
    "/api/attendance/mark",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "student") {
        return reply.code(403).send({ error: "Only students can mark attendance via session code." });
      }

      const input = markAttendanceSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: session } = await supabase
        .from("attendance_sessions")
        .select("id, institution_id, classroom_id, active_code, code_expires_at, is_open")
        .eq("id", input.sessionId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!session || !session.is_open) {
        return reply.code(400).send({ error: "Attendance session is closed or not found." });
      }

      if (new Date(session.code_expires_at).getTime() < Date.now()) {
        return reply.code(400).send({ error: "Attendance code has expired. Scan the latest QR/code." });
      }

      if (session.active_code.trim().toUpperCase() !== input.code.trim().toUpperCase()) {
        return reply.code(400).send({ error: "Invalid attendance code." });
      }

      // Verify student belongs to the classroom
      const { data: member } = await supabase
        .from("classroom_members")
        .select("id")
        .eq("classroom_id", session.classroom_id)
        .eq("student_id", profile.id)
        .maybeSingle();

      if (!member) {
        return reply.code(403).send({ error: "You are not enrolled in this classroom." });
      }

      const { data: record, error } = await supabase
        .from("attendance_records")
        .upsert(
          {
            institution_id: profile.institution_id,
            session_id: session.id,
            student_id: profile.id,
            status: "present",
            marked_at: new Date().toISOString(),
          },
          { onConflict: "session_id,student_id" }
        )
        .select("id, status, marked_at")
        .single();

      if (error) {
        return reply.code(500).send({ error: error.message });
      }

      return { record };
    }
  );
}
