import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { userRoleSchema } from "@classefy/shared";
import { getServiceSupabaseClient } from "../services/supabase.js";
import { writeApiAudit } from "../services/audit.js";

const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  fullName: z.string().trim().min(2).max(120),
  role: userRoleSchema,
  password: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => v === undefined || (v.length >= 8 && v.length <= 128), {
      message: "Password must be between 8 and 128 characters",
    }),
  classroomId: z.string().uuid().optional(),
});

const sendAnnouncementSchema = z.object({
  title: z.string().min(2).max(160),
  body: z.string().min(2).max(4000),
  priority: z.enum(["normal", "important", "urgent"]).default("normal"),
  targetAudience: z.enum(["all", "student", "teacher", "peon"]).default("all"),
});

export async function adminRoutes(app: FastifyInstance) {
  app.post(
    "/api/admin/users",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "admin") {
        return reply.code(403).send({ error: "Only institution admins can create users." });
      }

      const input = createUserSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: authData, error: authErr } =
        await supabase.auth.admin.createUser({
          email: input.email,
          password: input.password ?? crypto.randomUUID(),
          email_confirm: true,
          user_metadata: { full_name: input.fullName },
        });

      if (authErr || !authData.user) {
        return reply.code(400).send({ error: authErr?.message ?? "Failed to create auth user" });
      }

      const newUserId = authData.user.id;
      const { error: profErr } = await supabase.from("profiles").insert({
        id: newUserId,
        institution_id: profile.institution_id,
        role: input.role,
        full_name: input.fullName,
        email: input.email,
        approval_status: "approved",
        is_active: true,
      });

      if (profErr) {
        await supabase.auth.admin.deleteUser(newUserId).catch(() => {});
        return reply.code(500).send({ error: profErr.message });
      }

      if (input.classroomId && input.role === "student") {
        await supabase.from("classroom_members").insert({
          institution_id: profile.institution_id,
          classroom_id: input.classroomId,
          student_id: newUserId,
        });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "user.created",
        entityType: "profile",
        entityId: newUserId,
        meta: { role: input.role, email: input.email },
      });

      return { id: newUserId, email: input.email, role: input.role };
    }
  );

  app.post(
    "/api/admin/announcements",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "admin") {
        return reply.code(403).send({ error: "Only institution admins can broadcast announcements." });
      }

      const input = sendAnnouncementSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { data: ann, error: annErr } = await supabase
        .from("announcements")
        .insert({
          institution_id: profile.institution_id,
          author_id: profile.id,
          scope: "public",
          title: input.title,
          body: input.body,
          priority: input.priority,
          status: "published",
          attachments: [{ type: "audience", target: input.targetAudience }],
        })
        .select("id")
        .single();

      if (annErr || !ann) {
        return reply.code(500).send({ error: annErr?.message ?? "Failed to create announcement" });
      }

      let usersQuery = supabase
        .from("profiles")
        .select("id, role")
        .eq("institution_id", profile.institution_id)
        .eq("is_active", true)
        .eq("approval_status", "approved");

      if (input.targetAudience !== "all") {
        usersQuery = usersQuery.eq("role", input.targetAudience);
      }

      const { data: recipients } = await usersQuery;
      const roleLink = (role: string) =>
        role === "student"
          ? "/student/dashboard"
          : role === "teacher"
            ? "/teacher/announcements"
            : role === "peon"
              ? "/peon/dashboard"
              : "/admin/announcements";

      if (recipients && recipients.length > 0) {
        const rows = recipients.map((u) => ({
          institution_id: profile.institution_id,
          user_id: u.id,
          type: "announcement",
          title: input.title,
          body: input.body.slice(0, 240),
          link: roleLink(u.role),
        }));
        await supabase.from("notifications").insert(rows);
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "announcement.targeted",
        entityType: "announcement",
        entityId: ann.id,
        meta: {
          targetAudience: input.targetAudience,
          priority: input.priority,
          recipientCount: recipients?.length ?? 0,
        },
      });

      return {
        id: ann.id,
        targetAudience: input.targetAudience,
        notifiedCount: recipients?.length ?? 0,
      };
    }
  );
}
