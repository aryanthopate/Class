// Classefy shared types
// Role enum matches the profiles.role column in the database
export type UserRole = "admin" | "teacher" | "peon" | "student";

// Recording workflow statuses — match recordings.status enum in DB
export type RecordingStatus =
  | "draft"
  | "uploading"
  | "uploaded"
  | "processing"
  | "sent_to_teachers"
  | "received"
  | "accepted"
  | "in_review"
  | "published"
  | "rejected"
  | "failed";

// Recording assignment status (per teacher)
export type AssignmentStatus =
  | "pending"
  | "received"
  | "accepted"
  | "in_review"
  | "editing"
  | "ready_to_publish"
  | "published"
  | "rejected";

// Announcement visibility
export type AnnouncementVisibility = "public" | "class" | "subject";

// Announcement priority
export type AnnouncementPriority = "normal" | "important" | "urgent";

// GFM classroom role
export type ClassroomRole = "gfm";

// Live session types
export type LiveSessionType = "physical" | "online" | "stream";

// AI generation status
export type AIGenerationStatus = "draft" | "approved" | "rejected";

// AI generation types
export type AIGenerationType =
  | "transcript"
  | "summary"
  | "chapters"
  | "quiz_questions"
  | "revision_notes";
