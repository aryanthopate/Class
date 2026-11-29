import type { FastifyInstance } from "fastify";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getServiceSupabaseClient } from "../services/supabase.js";
import { writeApiAudit } from "../services/audit.js";

function generateSecureCode(prefix: string, bytes = 5): string {
  return `${prefix}-${randomBytes(bytes).toString("hex").toUpperCase()}`;
}

const registerInstitutionSchema = z.object({
  institutionName: z.string().trim().min(2).max(150),
  institutionCode: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/, "Code must be alphanumeric with - or _"),
  address: z.string().trim().max(300).optional(),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(25).optional(),
  password: z.string().min(8).max(128),
});

const joinStaffSchema = z.object({
  inviteCode: z.string().trim().min(4).max(32),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(25).optional(),
  employeeId: z.string().trim().max(40).optional(),
  password: z.string().min(8).max(128),
});

const joinStudentSchema = z.object({
  classroomCode: z.string().trim().min(4).max(32),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  rollNumber: z.string().trim().min(1).max(40),
  prn: z.string().trim().max(40).optional(),
  phone: z.string().trim().max(25).optional(),
  password: z.string().min(8).max(128),
});

const createInviteSchema = z.object({
  role: z.enum(["teacher", "peon"]),
  maxUses: z.number().int().min(1).max(500).default(25),
  expiresInDays: z.number().int().min(1).max(90).default(14),
});

const joinClassroomSchema = z.object({
  classroomCode: z.string().min(4).max(32),
});

export async function onboardingRoutes(app: FastifyInstance) {
  /**
   * 1. New Institution + Admin registration (Admin is immediately approved)
   */
  app.post(
    "/api/onboarding/register-institution",
    { config: { rateLimit: { max: 5, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = registerInstitutionSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();

      const normCode = input.institutionCode.trim().toUpperCase();
      const { data: existingInst } = await supabase
        .from("institutions")
        .select("id")
        .eq("code", normCode)
        .maybeSingle();

      if (existingInst) {
        return reply.code(409).send({ error: "An institution with this code already exists." });
      }

      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName.trim() },
      });

      if (authErr || !authData.user) {
        return reply.code(400).send({ error: authErr?.message ?? "Could not create admin account." });
      }

      const { data: inst, error: instErr } = await supabase
        .from("institutions")
        .insert({
          name: input.institutionName.trim(),
          code: normCode,
          address: input.address?.trim() ?? null,
          staff_onboarding_enabled: true,
        })
        .select("id, name, code")
        .single();

      if (instErr || !inst) {
        await supabase.auth.admin.deleteUser(authData.user.id).catch(() => {});
        return reply.code(500).send({ error: instErr?.message ?? "Failed to create institution." });
      }

      const { error: profErr } = await supabase.from("profiles").insert({
        id: authData.user.id,
        institution_id: inst.id,
        role: "admin",
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone?.trim() || null,
        approval_status: "approved",
        is_active: true,
      });

      if (profErr) {
        await supabase.from("institutions").delete().eq("id", inst.id);
        await supabase.auth.admin.deleteUser(authData.user.id).catch(() => {});
        return reply.code(500).send({ error: profErr.message });
      }

      await writeApiAudit({
        institutionId: inst.id,
        actorId: authData.user.id,
        action: "institution.created",
        entityType: "institution",
        entityId: inst.id,
        meta: { code: inst.code },
      });

      return { institution: inst, userId: authData.user.id };
    }
  );

  /**
   * 2. Teacher or Peon signs up via invite code -> status = 'pending' until Admin approves
   */
  app.post(
    "/api/onboarding/join-staff",
    { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = joinStaffSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();
      const normCode = input.inviteCode.trim().toUpperCase();

      const { data: invite } = await supabase
        .from("institution_invites")
        .select("id, institution_id, role, max_uses, uses_count, expires_at, is_active, institutions(staff_onboarding_enabled)")
        .eq("code", normCode)
        .maybeSingle();

      if (!invite) {
        const { data: instMatch } = await supabase
          .from("institutions")
          .select("id")
          .eq("code", normCode)
          .maybeSingle();
        if (instMatch) {
          return reply.code(400).send({
            error:
              "That is an Institution Short Code. Staff must sign up using a Staff Invite Code (TCH-XXXX or STF-XXXX) generated by your Institution Admin in Users & Roles.",
          });
        }
        return reply.code(400).send({ error: "Invalid or expired invite code." });
      }

      if (
        !invite.is_active ||
        invite.uses_count >= invite.max_uses ||
        new Date(invite.expires_at).getTime() < Date.now()
      ) {
        return reply.code(400).send({ error: "Invalid or expired invite code." });
      }

      const instRaw = Array.isArray(invite.institutions) ? invite.institutions[0] : invite.institutions;
      const inst = Array.isArray(instRaw) ? instRaw[0] : instRaw;
      if (inst && inst.staff_onboarding_enabled === false) {
        return reply.code(403).send({ error: "Staff onboarding is currently turned off by the Institution Admin." });
      }

      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName.trim() },
      });

      if (authErr || !authData.user) {
        return reply.code(400).send({ error: authErr?.message ?? "Could not create account." });
      }

      const { error: profErr } = await supabase.from("profiles").insert({
        id: authData.user.id,
        institution_id: invite.institution_id,
        role: invite.role,
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone?.trim() || null,
        employee_id: input.employeeId?.trim() || null,
        approval_status: "pending",
        is_active: false,
      });

      if (profErr) {
        await supabase.auth.admin.deleteUser(authData.user.id).catch(() => {});
        return reply.code(500).send({ error: profErr.message });
      }

      await supabase
        .from("institution_invites")
        .update({ uses_count: invite.uses_count + 1 })
        .eq("id", invite.id);

      await writeApiAudit({
        institutionId: invite.institution_id,
        actorId: authData.user.id,
        action: "staff.requested_onboarding",
        entityType: "profile",
        entityId: authData.user.id,
        meta: { role: invite.role, inviteId: invite.id },
      });

      return {
        userId: authData.user.id,
        role: invite.role,
        approvalStatus: "pending",
      };
    }
  );

  /**
   * 3. Student signs up via classroom code/link -> status = 'pending' until GFM/Admin approves
   */
  app.post(
    "/api/onboarding/join-student",
    { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const input = joinStudentSchema.parse(request.body);
      const supabase = getServiceSupabaseClient();
      const normCode = input.classroomCode.trim().toUpperCase();

      const { data: classroom } = await supabase
        .from("classrooms")
        .select("id, institution_id, name, join_enabled")
        .eq("join_code", normCode)
        .maybeSingle();

      if (!classroom || !classroom.join_enabled) {
        return reply.code(400).send({ error: "Invalid or disabled classroom join code." });
      }

      const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName.trim() },
      });

      if (authErr || !authData.user) {
        return reply.code(400).send({ error: authErr?.message ?? "Could not create student account." });
      }

      const { error: profErr } = await supabase.from("profiles").insert({
        id: authData.user.id,
        institution_id: classroom.institution_id,
        role: "student",
        full_name: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        roll_number: input.rollNumber.trim(),
        prn: input.prn?.trim() || null,
        phone: input.phone?.trim() || null,
        approval_status: "pending",
        is_active: false,
      });

      if (profErr) {
        await supabase.auth.admin.deleteUser(authData.user.id).catch(() => {});
        return reply.code(500).send({ error: profErr.message });
      }

      await supabase.from("classroom_members").insert({
        institution_id: classroom.institution_id,
        classroom_id: classroom.id,
        student_id: authData.user.id,
        status: "pending",
      });

      await writeApiAudit({
        institutionId: classroom.institution_id,
        actorId: authData.user.id,
        action: "student.requested_onboarding",
        entityType: "classroom",
        entityId: classroom.id,
        meta: { classroomName: classroom.name, rollNumber: input.rollNumber.trim() },
      });

      return {
        userId: authData.user.id,
        classroomId: classroom.id,
        classroomName: classroom.name,
        approvalStatus: "pending",
      };
    }
  );

  /**
   * 4. Approved student joins an additional classroom within their own institution
   */
  app.post(
    "/api/classrooms/join",
    {
      preHandler: [app.authenticate],
      config: { rateLimit: { max: 15, timeWindow: "1 minute" } },
    },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "student") {
        return reply.code(403).send({ error: "Only students can join classrooms with a class code." });
      }

      const input = joinClassroomSchema.parse(request.body);
      const normCode = input.classroomCode.trim().toUpperCase();
      const supabase = getServiceSupabaseClient();

      const { data: classroom } = await supabase
        .from("classrooms")
        .select("id, institution_id, name, join_enabled")
        .eq("join_code", normCode)
        .maybeSingle();

      if (!classroom || !classroom.join_enabled || classroom.institution_id !== profile.institution_id) {
        return reply.code(400).send({ error: "Invalid or disabled classroom code for your institution." });
      }

      const { error } = await supabase.from("classroom_members").upsert(
        {
          institution_id: profile.institution_id,
          classroom_id: classroom.id,
          student_id: profile.id,
          status: "pending",
        },
        { onConflict: "classroom_id,student_id" }
      );

      if (error) {
        return reply.code(500).send({ error: error.message });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "classroom.join_requested",
        entityType: "classroom",
        entityId: classroom.id,
        meta: { classroomName: classroom.name },
      });

      return { classroomId: classroom.id, classroomName: classroom.name, status: "pending" };
    }
  );

  /**
   * 5. Admin toggles staff onboarding ON / OFF
   */
  app.post(
    "/api/admin/onboarding-toggle",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "admin") {
        return reply.code(403).send({ error: "Only institution admins can toggle staff onboarding." });
      }

      const { enabled } = z.object({ enabled: z.boolean() }).parse(request.body);
      const supabase = getServiceSupabaseClient();

      const { error } = await supabase
        .from("institutions")
        .update({ staff_onboarding_enabled: enabled, updated_at: new Date().toISOString() })
        .eq("id", profile.institution_id);

      if (error) return reply.code(500).send({ error: error.message });

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "institution.staff_onboarding_toggled",
        entityType: "institution",
        entityId: profile.institution_id,
        meta: { enabled },
      });

      return { enabled };
    }
  );

  /**
   * 6. Admin approves, rejects, or deletes a user (Teacher / Peon / Student) in their institution
   */
  app.post(
    "/api/admin/users/:userId/review",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "admin") {
        return reply.code(403).send({ error: "Only institution admins can review or delete users." });
      }

      const { userId } = z.object({ userId: z.string().uuid() }).parse(request.params);
      const { action } = z
        .object({ action: z.enum(["approve", "reject", "delete"]) })
        .parse(request.body);

      if (userId === profile.id) {
        return reply.code(400).send({ error: "You cannot modify or delete your own admin account." });
      }

      const supabase = getServiceSupabaseClient();
      const { data: target } = await supabase
        .from("profiles")
        .select("id, institution_id, role, email")
        .eq("id", userId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!target) {
        return reply.code(404).send({ error: "User not found in your institution." });
      }

      if (action === "delete") {
        await supabase.from("profiles").delete().eq("id", target.id);
        await supabase.auth.admin.deleteUser(target.id).catch(() => {});
        await writeApiAudit({
          institutionId: profile.institution_id,
          actorId: profile.id,
          action: "user.deleted",
          entityType: "profile",
          entityId: target.id,
          meta: { email: target.email, role: target.role },
        });
        return { status: "deleted" };
      }

      const approvalStatus = action === "approve" ? "approved" : "rejected";
      const isActive = action === "approve";

      await supabase
        .from("profiles")
        .update({ approval_status: approvalStatus, is_active: isActive, updated_at: new Date().toISOString() })
        .eq("id", target.id);

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: `user.${approvalStatus}`,
        entityType: "profile",
        entityId: target.id,
        meta: { role: target.role },
      });

      return { status: approvalStatus, isActive };
    }
  );

  /**
   * 7. Admin assigns a teacher to one or more classrooms
   */
  app.post(
    "/api/admin/teachers/:teacherId/classrooms",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "admin") {
        return reply.code(403).send({ error: "Only institution admins can assign teachers to classrooms." });
      }

      const { teacherId } = z.object({ teacherId: z.string().uuid() }).parse(request.params);
      const { classroomIds } = z.object({ classroomIds: z.array(z.string().uuid()) }).parse(request.body);
      const supabase = getServiceSupabaseClient();

      await supabase
        .from("classroom_teachers")
        .delete()
        .eq("institution_id", profile.institution_id)
        .eq("teacher_id", teacherId);

      if (classroomIds.length > 0) {
        const rows = classroomIds.map((cid) => ({
          institution_id: profile.institution_id,
          classroom_id: cid,
          teacher_id: teacherId,
        }));
        const { error } = await supabase.from("classroom_teachers").insert(rows);
        if (error) return reply.code(500).send({ error: error.message });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "teacher.classrooms_updated",
        entityType: "profile",
        entityId: teacherId,
        meta: { classroomIds },
      });

      return { classroomIds };
    }
  );

  /**
   * 8. GFM (or Admin) approves, rejects, or removes a student in their classroom
   */
  app.post(
    "/api/gfm/members/:memberId/review",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { memberId } = z.object({ memberId: z.string().uuid() }).parse(request.params);
      const { action } = z
        .object({ action: z.enum(["approve", "reject", "delete"]) })
        .parse(request.body);

      const supabase = getServiceSupabaseClient();
      const { data: member } = await supabase
        .from("classroom_members")
        .select("id, institution_id, classroom_id, student_id")
        .eq("id", memberId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!member) {
        return reply.code(404).send({ error: "Student membership not found." });
      }

      let allowed = profile.role === "admin";
      if (!allowed && profile.role === "teacher") {
        const { data: gfm } = await supabase
          .from("classroom_roles")
          .select("id")
          .eq("classroom_id", member.classroom_id)
          .eq("teacher_id", profile.id)
          .eq("role", "gfm")
          .maybeSingle();
        allowed = Boolean(gfm);
      }

      if (!allowed) {
        return reply.code(403).send({ error: "Only the classroom GFM or Admin can review students." });
      }

      if (action === "delete") {
        await supabase.from("classroom_members").delete().eq("id", member.id);
        await writeApiAudit({
          institutionId: profile.institution_id,
          actorId: profile.id,
          action: "student.removed_from_classroom",
          entityType: "classroom_member",
          entityId: member.id,
          meta: { studentId: member.student_id, classroomId: member.classroom_id },
        });
        return { status: "deleted" };
      }

      const nextStatus = action === "approve" ? "approved" : "rejected";
      await supabase
        .from("classroom_members")
        .update({ status: nextStatus })
        .eq("id", member.id);

      if (action === "approve") {
        await supabase
          .from("profiles")
          .update({ approval_status: "approved", is_active: true })
          .eq("id", member.student_id);
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: `student.${nextStatus}`,
        entityType: "classroom_member",
        entityId: member.id,
        meta: { studentId: member.student_id, classroomId: member.classroom_id },
      });

      return { status: nextStatus };
    }
  );

  /**
   * 9. Admin generates a secure teacher/peon invite link/code
   */
  app.post(
    "/api/admin/invites",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      if (profile.role !== "admin") {
        return reply.code(403).send({ error: "Only institution admins can generate invite codes." });
      }

      const input = createInviteSchema.parse(request.body);
      const code = generateSecureCode(input.role === "teacher" ? "TCH" : "STF", 4);
      const expiresAt = new Date(Date.now() + input.expiresInDays * 86_400_000).toISOString();

      const supabase = getServiceSupabaseClient();
      const { data: invite, error } = await supabase
        .from("institution_invites")
        .insert({
          institution_id: profile.institution_id,
          code,
          role: input.role,
          created_by: profile.id,
          max_uses: input.maxUses,
          expires_at: expiresAt,
        })
        .select("id, code, role, max_uses, uses_count, expires_at, is_active, created_at")
        .single();

      if (error || !invite) {
        return reply.code(500).send({ error: error?.message ?? "Could not create invite." });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "invite.created",
        entityType: "institution_invite",
        entityId: invite.id,
        meta: { role: input.role, maxUses: input.maxUses },
      });

      return { invite };
    }
  );

  /**
   * 10. Admin or GFM rotates a classroom's student join code
   */
  app.post(
    "/api/classrooms/:classroomId/rotate-code",
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { profile } = request.auth!;
      const { classroomId } = z.object({ classroomId: z.string().uuid() }).parse(request.params);
      const supabase = getServiceSupabaseClient();

      const { data: classroom } = await supabase
        .from("classrooms")
        .select("id, institution_id, name")
        .eq("id", classroomId)
        .eq("institution_id", profile.institution_id)
        .single();

      if (!classroom) {
        return reply.code(404).send({ error: "Classroom not found." });
      }

      let allowed = profile.role === "admin";
      if (!allowed && profile.role === "teacher") {
        const { data: gfm } = await supabase
          .from("classroom_roles")
          .select("id")
          .eq("classroom_id", classroom.id)
          .eq("teacher_id", profile.id)
          .eq("role", "gfm")
          .maybeSingle();
        allowed = Boolean(gfm);
      }

      if (!allowed) {
        return reply.code(403).send({ error: "Only Admin or the classroom GFM can rotate join codes." });
      }

      const newCode = generateSecureCode("CLS", 4);
      const { error } = await supabase
        .from("classrooms")
        .update({
          join_code: newCode,
          join_code_rotated_at: new Date().toISOString(),
        })
        .eq("id", classroom.id);

      if (error) {
        return reply.code(500).send({ error: error.message });
      }

      await writeApiAudit({
        institutionId: profile.institution_id,
        actorId: profile.id,
        action: "classroom.join_code_rotated",
        entityType: "classroom",
        entityId: classroom.id,
      });

      return { joinCode: newCode };
    }
  );
}
