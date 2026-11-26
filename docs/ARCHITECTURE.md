# CLASSEFY — ARCHITECTURE & TECHNICAL BLUEPRINT

Proposed design, not a finalized migration. The agent must validate it against the repo and refine it, logging changes in `STATUS.md`.

---

## 1. SYSTEM OVERVIEW

```
Browser (Next.js frontend on Vercel, 5 role panels, UI only)
   │
   ├─ Supabase Auth (JWT)  ───────────────┐
   ├─ Supabase Postgres + RLS + Realtime ◄┘   (all academic/operational data)
   ├─ Backend API (Node/Fastify on Render): authorization, presigned URLs, AI calls, LiveKit tokens, jobs
   │      ├─ Cloudflare R2   (videos, large files; presigned multipart + signed GET)
   │      ├─ OpenRouter      (:free models: summaries, chapters, quiz drafts, Q&A)
   │      ├─ Groq / Gemini   (transcription, embeddings)
   │      └─ LiveKit         (live classes / streams, later)
   └─ ffmpeg.wasm (in teacher browser) → later: worker (GitHub Actions / Oracle free VM)
```

Principles: secrets only on the server; RLS is the real authority; originals immutable; edits are non-destructive; publishing links, never copies.

---

## 2. FRONTEND / BACKEND SPLIT AND REPOSITORY STRUCTURE

### Split (decided)
- **Frontend** `apps/web` → Vercel. Next.js UI. Talks to Supabase directly **only** for RLS-protected reads, realtime subscriptions and sign-in. Talks to the backend for everything privileged.
- **Backend** `apps/api` → Render free web service. Node + TypeScript + Fastify. Owns all secrets. Endpoints: upload init/complete, recording submit, accept/reject, playback signed URLs, publish, AI tasks, attendance validation, LiveKit tokens, admin user creation.
- **Shared** `packages/shared`: types and zod schemas imported by both.
- **Database/Auth/Realtime**: Supabase, shared by both.

### Request flow
1. User signs in on the frontend through Supabase Auth and gets a JWT.
2. Frontend calls the backend with `Authorization: Bearer <jwt>`.
3. Backend verifies the JWT (Supabase JWKS), loads the profile, checks role and scope, then either queries Supabase with a **user-scoped client** (RLS applies) or, only for privileged steps, the service role client after its own explicit authorization check.
4. Large uploads go **browser → R2 directly** with presigned URLs from the backend. Video bytes never pass through Render or Vercel.
5. Backend CORS allows only the frontend origin(s).

### Render free-tier caveat (handle in design)
Free services sleep after a period of inactivity and take a while to wake. Mitigations: keep reads and realtime on Supabase direct; show a "waking up server" state in the UI; add a `/health` endpoint and an optional free uptime pinger; never make the upload bytes depend on the backend being awake after the presign step. Record the verified limits in STATUS.md.

### Monorepo layout
```
/apps
  /web      Next.js frontend (Vercel)   -> structure below
  /api      Fastify backend (Render)
    /src
      /routes        uploads, recordings, publish, ai, attendance, live, admin
      /plugins       auth (JWT verify), cors, rate-limit, error handler
      /services      r2, supabase (user + service clients), ai providers, audit
      /jobs          silence/transcribe/summary orchestration
      server.ts
/packages
  /shared   types + zod schemas
/supabase   migrations, seed
/docs
```
Note: in the frontend structure below, `/app/api` route handlers and `/lib/r2` and `/lib/ai` are **not** built in the frontend. They live in `apps/api` instead. The frontend keeps only a typed API client (`lib/api-client`) and Supabase browser client.

### Frontend structure (`apps/web`)

```
/app
  /(auth)            login, reset
  /(admin)           institution admin routes
  /(gfm)             class admin routes
  /(teacher)         teacher routes
  /(peon)            recording staff routes
  /(student)         student routes
  /api               route handlers (presign, ai, webhooks)
/components          layout, nav, tables, forms, video, charts, ui (shadcn)
/features            classrooms, recordings, studio, courses, attendance,
                     assignments, quizzes, announcements, ai, live
/lib
  /supabase          browser + server clients
  /r2                presign, signed urls
  /ai                provider wrapper (openrouter, groq, gemini), prompts
  /permissions       role/permission helpers (display only; RLS is authority)
  /validation        zod schemas
/types               user, institution, classroom, recording, course, quiz...
/supabase
  /migrations        numbered SQL files
  seed.sql           dev seed
/docs                FEATURES.md ARCHITECTURE.md CHECKLIST.md STATUS.md
```

Role-based route groups share one layout shell; each role has its own nav config file.

---

## 3. IDENTITY, ROLES AND PERMISSIONS

- `profiles.id = auth.users.id`, with `institution_id`, `role` enum, `full_name`, `avatar_url`, `is_active`.
- Base roles: `institution_admin`, `teacher`, `peon`, `student`.
- **GFM is not a role.** It is a row in `classroom_roles` (`classroom_id`, `teacher_id`, `role = 'gfm'`).
- Teacher scope comes from `subject_assignments` (teacher ↔ subject ↔ classroom).

### RLS helper functions (security definer, stable)
```
current_institution_id()              -> uuid
current_role()                        -> role
is_institution_admin()                -> bool
is_gfm_of(classroom_id)               -> bool
teaches_in(classroom_id)              -> bool
teaches_subject(subject_id, classroom_id) -> bool
is_member_of(classroom_id)            -> bool   -- student membership
can_receive_recording(teacher_id, recording_id) -> bool
```

### Policy pattern
Every table: `institution_id` column, RLS enabled, policies built from helpers above. Rule of thumb:
- Select: same institution AND (admin OR relevant membership/assignment).
- Insert/Update/Delete: narrowest role that should do it.
- Students: select only rows where `published = true` AND they are a member of the target classroom/course.
- Peon: insert recordings and assignments; select only own recordings and assignment *statuses*; never student tables.

Every phase must include **negative RLS tests**: "role X cannot read/write Y".

---

## 4. DATA MODEL (PROPOSED)

All tables include `id uuid pk`, `institution_id`, `created_at`, `updated_at` unless noted.

### Identity and structure
- `institutions`, `profiles`, `departments(hod_id)`, `academic_years`, `semesters`
- `classrooms(department_id, academic_year_id, semester_id, name, division, room_id)`
- `rooms(name, capacity)` physical rooms
- `classroom_members(classroom_id, student_id)`
- `classroom_teachers(classroom_id, teacher_id)`
- `classroom_roles(classroom_id, teacher_id, role)` ← GFM
- `subjects(department_id, name, code)`
- `subject_assignments(subject_id, classroom_id, teacher_id)`

### Recording pipeline (core)
- `recordings`
  - `uploaded_by`, `classroom_id`, `subject_id`, `room_id`, `title`, `description`, `remarks`
  - `lecture_date`, `start_time`, `end_time`
  - `original_object_key` (R2), `size_bytes`, `duration_sec`, `mime_type`, `checksum`
  - `status` enum (see below), `failure_reason`
- `recording_assignments`
  - `recording_id`, `teacher_id`, `status` (`pending, received, accepted, rejected, reupload_requested, in_review, editing, ready, published`)
  - `rejection_reason`, `received_at`, `responded_at`
  - unique(`recording_id`, `teacher_id`)
- `recording_processing_jobs`
  - `recording_id`, `type` (`silence_detect, transcribe, chapters, summary, render`), `status`, `progress`, `error`, `result_ref`
- `recording_edits` (one per teacher draft)
  - `recording_assignment_id`, `version`, `name`, `edl jsonb` (edit decision list), `is_current`, `render_object_key`
- `recording_transcripts(recording_id, language, segments jsonb, vtt_object_key)`
- `recording_publications`
  - `recording_assignment_id`, `edit_id`, `target_type` (`classroom|course_lesson`), `target_id`
  - `visibility`, `published_by`, `published_at`, `unpublished_at`
  - **no copy of the video file**, only a reference
- `recording_ownership` or `authorized_publisher` column rule: the teacher who first publishes for a classroom/lesson holds it; a second teacher's attempt is blocked or needs the owner/GFM/admin approval (decision logged in STATUS.md).

### Recording status state machine
```
draft → uploading → uploaded → processing → sent_to_teachers
sent_to_teachers → received → accepted → in_review → published
(any teacher step) → rejected | reupload_requested
(upload/processing) → failed
```
Top-level `recordings.status` reflects the pipeline up to `sent_to_teachers`; per-teacher progress lives in `recording_assignments.status`. The peon-facing aggregate is derived.

### Edit Decision List (EDL) format (non-destructive)
```json
{
  "version": 1,
  "source": "recordings/<id>/original.mp4",
  "cuts": [{ "start": 12.4, "end": 19.8, "reason": "long_pause|manual" }],
  "trim": { "start": 0, "end": 3540.2 },
  "chapters": [{ "t": 0, "title": "Introduction" }],
  "subtitles_enabled": true
}
```
Playback in the Studio and in the student player applies the EDL (client-side segment playback) until a rendered file exists.

### Courses
`courses`, `course_enrollments`, `course_units`, `course_chapters`, `course_lessons`, `lesson_resources`, `lesson_progress`

### Academic
`announcements(author_id, scope, classroom_id, title, body, priority, pinned, publish_at, expires_at, status)`, `announcement_reads`, `materials`, `assignments`, `submissions`, `quizzes`, `quiz_questions`, `quiz_attempts`, `question_bank`

### Teaching and attendance
`live_sessions(mode: online|physical)`, `session_participants`, `live_streams`, `attendance_sessions`, `attendance_records`, `attendance_risk_flags`, `timetable_entries`

### Communication and ops
`discussions`, `discussion_replies`, `notifications`, `support_tasks`, `room_requests`, `equipment_requests`

### AI
`ai_generations(kind, input_ref, output, model, status, approved_by)`, `document_chunks(embedding vector)`, `lesson_embeddings`

### Security
`audit_logs(actor_id, action, entity_type, entity_id, meta jsonb)`, `moderation_actions`

---

## 5. STORAGE: CLOUDFLARE R2

**Key layout**
```
inst/<institution_id>/recordings/<recording_id>/original.<ext>
inst/<institution_id>/recordings/<recording_id>/renders/<edit_id>.mp4
inst/<institution_id>/recordings/<recording_id>/captions/<lang>.vtt
inst/<institution_id>/materials/<material_id>/<filename>
inst/<institution_id>/submissions/<assignment_id>/<student_id>/<filename>
```

**Upload flow (peon)**
1. Client calls `POST /api/uploads/init` with filename, size, mime, intended classroom/subject.
2. Server: authenticate, confirm role = peon and authorization for that classroom, validate type/size, create `recordings` row (`status=uploading`), create multipart upload on R2, return `uploadId` + part URLs (presigned).
3. Client uploads parts in parallel with retry per part; progress from completed parts; resume by listing parts.
4. Client calls `POST /api/uploads/complete`; server completes the multipart upload, stores size/checksum, sets `status=uploaded`, enqueues processing (`probe duration`, optional silence detection).
5. On submit step, server creates `recording_assignments` for each selected teacher after verifying each is authorized for that subject/classroom, writes notifications and audit log, sets `status=sent_to_teachers`.

Abort/cleanup: abandoned multipart uploads are aborted and R2 lifecycle rule removes incomplete uploads.

**Playback:** server issues short-lived signed GET URLs after RLS-equivalent authorization checks. Students never receive an R2 key or a permanent URL. Range requests supported for seeking.

**R2 CORS** must allow PUT/GET/HEAD from the app origin with `ETag` exposed (needed for multipart).

**Free-tier discipline:** record the current free storage figure in STATUS.md; add a retention policy setting (for example delete rendered intermediates, archive/delete originals after N days if the institution chooses) and a storage-usage indicator for admins.

---

## 6. VIDEO PROCESSING

Phase A (free, no server):
- In the teacher's browser, `ffmpeg.wasm` extracts audio and runs silence detection (`silencedetect`) on a mono low-bitrate audio track (so large video need not be fully loaded in memory). Results become **suggested cuts** in the EDL.
- Studio plays the original through the EDL; "Preview cuts" skips removed ranges.
- Export rendering is optional and deferred (P1).

Phase B (when needed):
- A worker (GitHub Actions workflow dispatch or small Oracle free VM) pulls the original from R2, renders the EDL with FFmpeg, uploads to `renders/`, updates `recording_processing_jobs`.

Pause rules (configurable constants):
- `< 1.5s` keep; `1.5–4s` flag only; `> 4s` suggest cut, with a configurable leave-behind of ~0.4s on each side. Always teacher-approved.

---

## 7. AI LAYER

Single module `lib/ai` with:
- `providers/openrouter.ts` using free models, a model priority list, timeout, retry with backoff, and fallback to the next model.
- `providers/groq.ts` (Whisper transcription) and `providers/gemini.ts` (fallback, embeddings).
- Typed task functions: `summarize`, `suggestChapters`, `draftQuiz`, `answerWithSources`.
- Prompt templates stored in `lib/ai/prompts`. Output validated with zod; invalid output is retried once, then surfaced as an error, never saved as official content.
- All results stored in `ai_generations` with status `draft` until a teacher approves.
- Rate limiting per user/day to protect free quotas. UI shows friendly "AI is busy, try again" and queue-less retry.
- Transcription audio is chunked to respect provider file-size limits; segments stitched with timestamps.

RAG (P2): chunk transcripts and materials, embed with Gemini, store in pgvector, retrieve restricted by the asker's authorized classrooms/courses, answer with citations and timestamps.

---

## 8. REALTIME AND NOTIFICATIONS

Supabase Realtime on `notifications` filtered by user. Notification types: new recording, teacher response (to peon), announcement, assignment/quiz reminders, live class reminders. In-app only at first; scheduled reminders via Supabase cron (`pg_cron`) or Vercel cron within free limits.

---

## 9. LIVE CLASSES AND STREAMS (LATER)

LiveKit: server route issues room tokens after authorization (teacher = publisher, student = subscriber/publisher per settings). Attendance can hook into join events. Streams use viewer-only tokens. Fallback: Jitsi iframe or YouTube unlisted embed. Record-to-R2 only if the free tier allows; otherwise document the limitation.

---

## 10. ATTENDANCE

Teacher starts an `attendance_session` → rotating token (e.g., 20–30s) encoded as QR plus a 6-digit code → student submits token → server validates freshness, membership, duplicates → writes `attendance_records`. Optional signals (IP, device fingerprint hash, coarse geolocation) stored as `attendance_risk_flags` with `needs_review` status only. Never auto-reject on signals. Manual corrections require a reason and write to `audit_logs`.

---

## 11. SECURITY CHECKLIST (APPLIES EVERYWHERE)

- RLS on all tables; helper-function based policies; negative tests.
- Service role key never reaches the browser.
- Presigned URLs short-lived, scoped to one object/key; server verifies authorization first.
- Upload validation: allowlist mime/extension, max size, per-user rate limits.
- Zod validation on all API inputs.
- Security headers and CSRF-safe patterns for route handlers.
- Audit log on: recording submit/accept/reject/publish, announcement publish, grade changes, attendance corrections, role/permission changes, user (de)activation.
- AI: no PII in prompts beyond what's needed; labeled output; approval gates.
- Retention and consent: configurable recording retention; consent notice setting for recording.

---

## 12. ENVIRONMENT VARIABLES (`.env.example`, names only)

**Where each lives:**
- `apps/web` (Vercel): only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL` (the Render URL).
- `apps/api` (Render): everything else, including `SUPABASE_SERVICE_ROLE_KEY`, all R2, AI and LiveKit keys, plus `ALLOWED_ORIGINS` (the frontend URL) and `SUPABASE_JWKS_URL`.
- The service role key and all secrets must never appear in `apps/web`.

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_BASE_URL=               # only if used for non-sensitive assets
OPENROUTER_API_KEY=
OPENROUTER_MODELS=                # comma-separated :free model ids, priority order
GROQ_API_KEY=
GEMINI_API_KEY=
LIVEKIT_URL=                      # later
LIVEKIT_API_KEY=                  # later
LIVEKIT_API_SECRET=               # later
NEXT_PUBLIC_APP_URL=
```

---

## 13. TESTING STRATEGY

- Unit: permission helpers, EDL operations (cut/merge/undo), pause classification, state machine transitions.
- Integration: API routes (presign/complete/submit) with role matrix.
- RLS tests: SQL-level tests per table and role (allow and deny cases).
- E2E (Playwright, free): the golden path (peon upload → two teachers → one rejects, one accepts → edit → publish → student watches) and key negative paths.
- Manual QA script per phase kept in `CHECKLIST.md`.

---

## 14. IMPLEMENTED SYSTEM DESIGNS (MULTI-INSTITUTION, DUAL CLASS MODES & SECURITY)

### 14.1 Multi-Institution & Role-Gated Onboarding Flow
```
Institution Admin (/sign-up)
  ├── Creates institution + admin profile (approval_status = 'approved')
  ├── Toggles staff_onboarding_enabled + generates invite code/link
  │     └── Teacher / Peon signs up (/sign-up or /join)
  │           └── approval_status = 'pending' -> gated at /pending-review (API returns 403 ACCOUNT_PENDING)
  │           └── Admin approves/rejects/deletes (/admin/users) -> assigns classrooms & GFM role
  └── Creates classrooms (join_code + join_enabled toggle) & assigns GFM
        └── Student signs up with Name, Email, Roll Number, optional PRN (/sign-up or /join)
              └── approval_status = 'pending' -> gated at /pending-review
              └── GFM approves/rejects/deletes (/gfm/students)
```

### 14.2 Dual-Mode Class & Recording Pipeline
1. **Normal Physical Class (Peon Capture → Teacher Edit → Course/Classroom Publish):**
   - Peon records physical lecture → initiates R2 multipart upload (`/api/uploads/init`) → uploads chunks directly to Cloudflare R2 → completes & routes to assigned teacher(s) (`/api/recordings/submit`).
   - Teacher reviews in `/teacher/inbox` (independent accept/reject/re-upload per teacher) → edits non-destructively in `/teacher/studio/[assignmentId]` (EDL trim/cuts/chapters + OpenRouter `:free` AI notes) → publishes reference link to Classroom, Course Lesson, or both (`/api/recordings/publish`).
2. **Live Online Class (Zoom-Like Room → Cloud Recording → Studio → Course/Classroom Publish):**
   - Teacher schedules & starts an `online` session (`/teacher/live` → `POST /api/live/sessions`, `PATCH /api/live/sessions/:id/status`), generating a unique room slug and notifying enrolled students.
   - Teacher & students join the interactive WebRTC room (`/teacher/live/[id]`, `/student/live/[id]`) powered by Jitsi Meet.
   - Teacher records the live class directly in the browser (`MediaRecorder` API) → requests a scoped R2 signed PUT URL (`POST /api/live/sessions/:id/upload-url`) → uploads `.webm` to R2 → saves & auto-assigns to Studio (`POST /api/live/sessions/:id/save-recording`) → edits in `/teacher/studio/[assignmentId]` and publishes to Course/Classroom.

### 14.3 Targeted Notifications & Unified GFM-Teacher Workspace
- **Targeted Admin Broadcasts (`POST /api/admin/announcements`):** Admin selects `All Users`, `Students Only`, `Teachers Only`, or `Peons Only`; the API records the announcement and inserts `notifications` rows exclusively for active, approved users matching that role, triggering Realtime `NotificationBell` updates.
- **Unified GFM + Teacher Navigation:** Because every GFM is a Teacher (`role = 'teacher'` + `classroom_roles.role = 'gfm'`), `/gfm/*` includes the full `Teaching Workspace` sidebar group (`gfm.ts`), and `/teacher/*` dynamically appends `GFM Class Admin` links (`TeacherLayoutShell`) whenever the signed-in teacher holds a GFM assignment.

### 14.4 Security Controls
- **Authentication & Role Authority:** Fastify verifies Supabase JWTs (JWKS / HS256) on every protected route, blocks `approval_status !== 'approved'` (`403`), and enforces institution-scoped RLS + server-side role checks (`admin`, `teacher`, `peon`, `student`, `gfm`).
- **Storage & Object Key Isolation:** R2 object keys are strictly prefixed `inst/<institution_id>/...` and validated server-side; playback uses short-lived (900s) signed R2 GET URLs only after authorization checks.
- **Transport & App Hardening:** Fastify enforces `bodyLimit` (1 MiB), `@fastify/rate-limit` (120 req/min), strict `ALLOWED_ORIGINS` CORS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Cache-Control: no-store`. Next.js sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` scoped for Jitsi WebRTC.
