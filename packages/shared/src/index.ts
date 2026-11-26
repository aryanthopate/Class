import { z } from "zod";

const uuidString = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

// ==========================================
// ROLES & ENUMS
// ==========================================

export const userRoleSchema = z.enum(["admin", "teacher", "peon", "student"]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const recordingStatusSchema = z.enum([
  "draft",
  "uploading",
  "uploaded",
  "processing",
  "sent_to_teachers",
  "received",
  "accepted",
  "in_review",
  "published",
  "rejected",
  "failed",
]);
export type RecordingStatus = z.infer<typeof recordingStatusSchema>;

export const assignmentStatusSchema = z.enum([
  "pending",
  "received",
  "accepted",
  "in_review",
  "editing",
  "ready_to_publish",
  "published",
  "rejected",
  "reupload_requested",
]);
export type AssignmentStatus = z.infer<typeof assignmentStatusSchema>;

export const announcementVisibilitySchema = z.enum(["public", "class", "subject"]);
export type AnnouncementVisibility = z.infer<typeof announcementVisibilitySchema>;

export const announcementPrioritySchema = z.enum(["normal", "important", "urgent"]);
export type AnnouncementPriority = z.infer<typeof announcementPrioritySchema>;

export type ClassroomRole = "gfm";
export type LiveSessionType = "physical" | "online" | "stream";
export type AIGenerationStatus = "draft" | "approved" | "rejected";
export type AIGenerationType =
  | "transcript"
  | "summary"
  | "chapters"
  | "quiz_questions"
  | "revision_notes";

// ==========================================
// EDIT DECISION LIST (EDL)
// ==========================================

export const edlCutReasonSchema = z.enum(["long_pause", "medium_pause", "manual"]);
export type EdlCutReason = z.infer<typeof edlCutReasonSchema>;

export const edlCutSchema = z.object({
  id: z.string().min(1),
  start: z.number().nonnegative(),
  end: z.number().positive(),
  reason: edlCutReasonSchema.default("manual"),
});
export type EdlCut = z.infer<typeof edlCutSchema>;

export const edlChapterSchema = z.object({
  t: z.number().nonnegative(),
  title: z.string().min(1).max(200),
});
export type EdlChapter = z.infer<typeof edlChapterSchema>;

export const edlDocumentSchema = z.object({
  version: z.literal(1),
  source: z.string().min(1),
  cuts: z.array(edlCutSchema),
  trim: z.object({
    start: z.number().nonnegative(),
    end: z.number().nonnegative(),
  }),
  chapters: z.array(edlChapterSchema).default([]),
  subtitles_enabled: z.boolean().default(true),
});
export type EdlDocument = z.infer<typeof edlDocumentSchema>;

// ==========================================
// UPLOAD & RECORDING PIPELINE SCHEMAS
// ==========================================

export const ALLOWED_VIDEO_MIMES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-matroska",
] as const;

export const MAX_VIDEO_SIZE_BYTES = 4 * 1024 * 1024 * 1024; // 4 GB

export const uploadInitSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.enum(ALLOWED_VIDEO_MIMES),
  sizeBytes: z.number().int().positive().max(MAX_VIDEO_SIZE_BYTES),
  classroomId: uuidString,
  subjectId: uuidString,
  roomId: uuidString.optional().nullable(),
  title: z.string().min(2).max(200),
  description: z.string().max(2000).optional().nullable(),
  remarks: z.string().max(1000).optional().nullable(),
  lectureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  partCount: z.number().int().min(1).max(1000),
});
export type UploadInitInput = z.infer<typeof uploadInitSchema>;

export const uploadCompleteSchema = z.object({
  recordingId: uuidString,
  uploadId: z.string().min(1),
  parts: z
    .array(
      z.object({
        partNumber: z.number().int().min(1),
        etag: z.string().min(1),
      })
    )
    .min(1),
  checksum: z.string().optional().nullable(),
  durationSec: z.number().nonnegative().optional().nullable(),
});
export type UploadCompleteInput = z.infer<typeof uploadCompleteSchema>;

export const recordingSubmitSchema = z.object({
  recordingId: uuidString,
  teacherIds: z.array(uuidString).min(1, "Select at least one authorized teacher"),
});
export type RecordingSubmitInput = z.infer<typeof recordingSubmitSchema>;

export const recordingRespondSchema = z.object({
  action: z.enum(["accept", "reject", "request_reupload"]),
  reason: z.string().max(1000).optional(),
});
export type RecordingRespondInput = z.infer<typeof recordingRespondSchema>;

export const publishRecordingSchema = z.object({
  assignmentId: uuidString,
  editId: uuidString.optional().nullable(),
  destination: z.enum(["classroom", "course", "both", "private"]),
  classroomId: uuidString.optional(),
  courseLessonId: uuidString.optional(),
  title: z.string().min(2).max(200).optional(),
  description: z.string().max(2000).optional(),
  visibility: z.enum(["classroom", "institution", "private"]).default("classroom"),
});
export type PublishRecordingInput = z.infer<typeof publishRecordingSchema>;

// ==========================================
// PROFILE & API TYPES
// ==========================================

export interface UserProfile {
  id: string;
  institution_id: string;
  role: UserRole;
  full_name: string;
  email: string;
  avatar_url: string | null;
  is_active: boolean;
}

export interface ApiErrorPayload {
  error: string;
  code?: string;
  details?: unknown;
}

export * from "./edl.js";
