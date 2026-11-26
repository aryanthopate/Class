import type { UserProfile, UserRole } from "@classefy/shared";

/**
 * UI-display permission helpers mirroring Supabase RLS policies.
 * Never rely on these alone for security — RLS and apps/api are authoritative.
 */

export function hasRole(profile: Pick<UserProfile, "role"> | null | undefined, roles: UserRole[]): boolean {
  if (!profile) return false;
  return roles.includes(profile.role);
}

export function canManageInstitution(profile: Pick<UserProfile, "role"> | null | undefined): boolean {
  return hasRole(profile, ["admin"]);
}

export function canUploadRecording(profile: Pick<UserProfile, "role"> | null | undefined): boolean {
  return hasRole(profile, ["peon"]);
}

export function canReviewRecording(profile: Pick<UserProfile, "role"> | null | undefined): boolean {
  return hasRole(profile, ["teacher"]);
}

export function canAccessGfmPanel(
  profile: Pick<UserProfile, "role"> | null | undefined,
  gfmClassroomIds: string[],
  classroomId?: string
): boolean {
  if (!profile) return false;
  if (profile.role === "admin") return true;
  if (profile.role !== "teacher") return false;
  if (!classroomId) return gfmClassroomIds.length > 0;
  return gfmClassroomIds.includes(classroomId);
}

export function canPublishAnnouncement(opts: {
  role: UserRole;
  scope: "public" | "class" | "subject";
  classroomId?: string;
  gfmClassroomIds?: string[];
  assignedClassroomIds?: string[];
}): boolean {
  if (opts.role === "student" || opts.role === "peon") return false;
  if (opts.role === "admin") return true;
  if (opts.role === "teacher") {
    if (opts.scope === "public") return false;
    if (!opts.classroomId) return false;
    const isGfm = opts.gfmClassroomIds?.includes(opts.classroomId) ?? false;
    const isAssigned = opts.assignedClassroomIds?.includes(opts.classroomId) ?? false;
    return isGfm || isAssigned;
  }
  return false;
}
