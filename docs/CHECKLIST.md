# CLASSEFY — MASTER CHECKLIST (WHAT / HOW / WHERE / DONE-WHEN)

Legend: `[ ]` not done · `[~]` partial · `[x]` done and verified.
Every item: **What** it is, **How** to do it, **Where** (files), **Done-when** (verifiable). Dependencies are listed as `needs:`.
Rule: no item is `[x]` without its Done-when being tested, including a negative permission test where relevant. Mirror status in `STATUS.md`.

---

## PHASE 0 — PROJECT SETUP

- [x] **0.1 Inspect repo and record current state**
  - What: understand existing code before changing anything.
  - How: list tree, read `package.json`, `git status`, existing routes/migrations.
  - Where: write findings to `docs/STATUS.md` → "Current state".
  - Done-when: STATUS has an accurate summary. *(Done 2026-11-25)*
- [x] **0.2 Scaffold monorepo (if none)**
  - How: workspaces (pnpm or npm) with `apps/web` (Next.js App Router, TypeScript strict, Tailwind, shadcn/ui), `apps/api` (Node, TypeScript, Fastify), `packages/shared` (types + zod). ESLint, Prettier shared.
  - Where: repo root.
  - Done-when: `build`, `lint`, `typecheck` pass for all three packages on a clean clone, and `web` imports a type from `shared`. *(Done 2026-11-25)*
- [x] **0.3 Folder structure** per ARCHITECTURE §2.
  - Done-when: web route groups `(auth) (admin) (gfm) (teacher) (peon) (student)` exist with placeholder layouts only; api has `routes/ plugins/ services/ jobs/` and a working `GET /health`. *(Done 2026-11-25)*
- [~] **0.3a Backend foundation on Render**
  - How: Fastify server with CORS (allow only frontend origin), JWT verification plugin (Supabase JWKS), error handler, rate limit, request logging without secrets, `/health`. Deploy to Render free web service, set env vars there.
  - Where: `apps/api/src/plugins/*`, `render.yaml` (optional).
  - Done-when: deployed URL returns `/health`; a call without a JWT gets 401; a call with a valid Supabase JWT returns the caller's profile; calls from a non-allowed origin are blocked; frontend shows a "waking up" state on cold start. *(Built locally; Render deploy pending keys)*
- [x] **0.4 Env handling**
  - How: `.env.example` with every name from ARCHITECTURE §12; `.env.local` gitignored; typed env loader with zod that fails fast.
  - Where: `lib/env.ts`, `.env.example`.
  - Done-when: app refuses to start with missing required vars and says which. *(Done 2026-11-25)*
- [ ] **0.5 Supabase project + CLI**
  - How: create project, install Supabase CLI, `supabase init`, link, set up local dev (`supabase start`) if Docker is available.
  - Where: `/supabase`.
  - Done-when: a numbered migration applies cleanly locally and remotely.
- [ ] **0.6 Cloudflare R2 bucket**
  - How: create bucket, API token scoped to the bucket, CORS (PUT/GET/HEAD, expose `ETag`), lifecycle rule to abort incomplete multipart uploads.
  - Done-when: a test script uploads and fetches a small object using the keys.
- [ ] **0.7 Verify free-tier limits** for Supabase, R2, OpenRouter free models, Groq, Gemini, LiveKit, Vercel Hobby from official docs.
  - Where: STATUS.md → Decisions (with date and source).
  - Done-when: limits recorded; any conflicting requirement flagged.
- [ ] **0.8 Git hygiene**: `.gitignore`, conventional commits, branch per phase.
- [ ] **0.9 CI (free)**: GitHub Actions running typecheck, lint, unit tests.

---

## PHASE 1 — DESIGN SYSTEM AND APP SHELL

- [ ] **1.1 Design tokens**: colors (primary #3478F6, dark #245CC5, indigo #6558D3, bg #F7F9FC, border #E7EBF2, success #16A36A, warning #E9A23B, danger #DC5353, text #17233C, muted #718096), radius, shadows, typography.
  - Where: `tailwind.config`, `app/globals.css`.
- [ ] **1.2 Core components**: Sidebar (collapsible), TopBar, PageHeader, Breadcrumbs, MetricCard, DataTable (sort/filter/paginate), StatusBadge, ConfirmDialog, Drawer, SearchableSelect, MultiSelectSearch, DateTimePicker, FileUpload (progress/retry), EmptyState, Skeleton, ErrorState, Toast, Tabs, VideoPreview, ActivityFeed, Calendar, Chart wrapper.
  - Where: `components/`.
  - Done-when: a `/dev/components` page renders every component with all states; works at 360px width with no horizontal scroll.
- [ ] **1.3 Role nav configs**: one file per role listing sidebar groups from the master UI prompt.
  - Where: `lib/nav/<role>.ts`.
- [ ] **1.4 Shared layout shell** used by all role groups.
- [ ] **1.5 Mobile navigation** (bottom nav / drawer) verified at 360px.

---

## PHASE 2 — AUTH, TENANCY, ROLES, RLS FOUNDATION

- [ ] **2.1 Migration: core identity tables**: `institutions`, `profiles`, role enum, `departments`, `academic_years`, `semesters`, `rooms`.
- [ ] **2.2 Migration: classroom tables**: `classrooms`, `classroom_members`, `classroom_teachers`, `classroom_roles`, `subjects`, `subject_assignments`.
- [ ] **2.3 RLS helper functions** (ARCHITECTURE §3) as security definer, stable, with `search_path` set.
- [ ] **2.4 RLS policies for every table above**, RLS enabled.
  - Done-when: SQL test file proves allow and deny for each of the 4 roles + GFM on each table.
- [ ] **2.5 Auth flows**: sign in, sign out, password reset, session refresh via `@supabase/ssr`.
  - Where: `lib/supabase/{client,server,middleware}.ts`, `app/(auth)/*`.
- [ ] **2.6 Profile bootstrap**: trigger or server action creates `profiles` row; first user can create an institution as admin (dev bootstrap), later users are created by admin.
- [ ] **2.7 Route protection**: middleware redirects by role; server components re-check role; users cannot open another role's route group.
  - Done-when: each role hitting another role's URL is redirected or gets 403.
- [ ] **2.8 `audit_logs` table + `writeAudit()` helper** (insert-only policy).
- [ ] **2.9 Seed script**: 1 institution, 2 departments, 2 classrooms, 1 admin, 4 teachers (one GFM), 2 peons, 20 students, subjects and assignments. Clearly marked dev seed.
- [ ] **2.10 Permission helper** `lib/permissions` mirroring RLS for UI display; unit tested.

---

## PHASE 3 — INSTITUTION ADMIN

- [ ] **3.1 Admin dashboard** with real counts from DB.
- [ ] **3.2 Institution profile page.**
- [ ] **3.3 Departments CRUD + detail page + HOD.**
- [ ] **3.4 Academic years, semesters, divisions/classrooms CRUD.**
- [ ] **3.5 Subjects CRUD and subject-to-teacher-to-classroom assignment.**
- [ ] **3.6 Rooms CRUD.**
- [ ] **3.7 User management**: list/search/filter students, teachers, peons; create/invite (Supabase admin API, server-side); activate/deactivate; assign department/division/subjects.
- [ ] **3.8 Assign GFM** to a teacher for a classroom (writes `classroom_roles`, audit logged).
- [ ] **3.9 Bulk CSV import** (validate, preview, import, error report). *(P1)*
- [ ] **3.10 Audit log viewer.** *(P1)*
  - Done-when for phase: admin can build a full institution structure from empty; teacher/student/peon cannot call any of these server actions (tested).

---

## PHASE 4 — CLASSROOMS, GFM, ANNOUNCEMENTS

- [ ] **4.1 Teacher dashboard shell** with real "my classrooms" and "my subjects".
- [ ] **4.2 Student dashboard shell** with real "my classrooms".
- [ ] **4.3 Classroom page** (tabs; start with Overview, Announcements, Teachers, Students).
- [ ] **4.4 Migration: `announcements`, `announcement_reads`** + RLS per permission matrix (GFM own class, assigned teacher authorized classes, admin institution-wide; students/peons denied).
- [ ] **4.5 Announcement editor**: title, body, attachments (Supabase Storage or R2), priority, schedule, expiry, pin, draft/publish/edit/archive.
- [ ] **4.6 Announcement feed** for students with author shown and read tracking.
- [ ] **4.7 GFM dashboard** (class overview, directories, announcements, today's lectures).
  - Done-when: GFM and a second assigned teacher both publish; both appear with correct authors; a non-assigned teacher and a student are denied (tested).

---

## PHASE 5 — PEON RECORDING UPLOAD AND ROUTING (CORE WORKFLOW, PART 1)

- [ ] **5.1 Migration: `recordings`, `recording_assignments`, `recording_processing_jobs`** + RLS (peon inserts own; teacher sees only own assignments; student none; admin institution).
- [ ] **5.2 Peon dashboard**: metric cards, today's schedule (from `live_sessions` physical / `timetable_entries`), recent recordings, pending/failed.
- [ ] **5.3 `POST /api/uploads/init`**: auth, role check, classroom authorization, file validation, create recording row, create R2 multipart, return part URLs.
  - Where: `apps/api/src/routes/uploads.ts`, `apps/api/src/services/r2.ts` (backend, not the frontend).
- [ ] **5.4 Multipart upload client**: parallel parts, per-part retry with backoff, progress, resume via part listing, abort, failure reason UI. Works on mobile Safari/Chrome.
  - Where: `features/recordings/upload/*`.
- [ ] **5.5 `POST /api/uploads/complete`** finalizes, stores size/checksum, sets `uploaded`.
- [ ] **5.6 Recording wizard** (5 steps) with validation and draft persistence.
- [ ] **5.7 Authorized teacher selector**: query returns only teachers linked via `subject_assignments` to that subject/classroom; searchable multi-select with avatar/name/subject/department/room.
- [ ] **5.8 Submit action** (server): re-verify every selected teacher server-side, create assignments in one transaction, create notifications, set `sent_to_teachers`, write audit log.
- [ ] **5.9 Recording history table** with status, selected teachers, teacher response, filters.
- [ ] **5.10 Peon tests**: peon cannot select unrelated teacher (server rejects even if UI tampered); peon cannot read other peons' recordings or any student data.
  - Done-when: a 1 GB+ test file (or largest realistic file) uploads with a forced network interruption and recovers.

---

## PHASE 6 — TEACHER INCOMING INBOX (CORE WORKFLOW, PART 2)

- [ ] **6.1 Realtime notifications** (bell + list, mark read, deep link).
- [ ] **6.2 Incoming Recordings inbox** with tabs New / Accepted / In Review / Editing / Ready / Published / Rejected, search, filters.
- [ ] **6.3 Recording detail page** with signed-URL video player, metadata, recipients, history.
- [ ] **6.4 `GET /api/recordings/:id/play`** returns short-lived signed URL only if the caller has an assignment (teacher) / is uploader / admin.
- [ ] **6.5 Actions**: accept, reject (reason required), request re-upload (notifies peon); each updates assignment status, audit-logged, aggregates peon-visible status.
- [ ] **6.6 Multi-teacher behavior**: two teachers on one recording have independent statuses; one rejecting does not affect the other.
  - Done-when: the golden path steps "peon → two teachers → one accepts, one rejects" passes; unrelated teacher gets 403 and cannot guess the signed URL.

---

## PHASE 7 — AI VIDEO STUDIO AND PUBLISHING (CORE WORKFLOW, PART 3)

- [ ] **7.1 Migration: `recording_edits`, `recording_publications`, `recording_transcripts`** + RLS (edit visible only to owning teacher assignment).
- [ ] **7.2 Studio shell**: toolbar, player, timeline, waveform, side panel; desktop-first; mobile shows review/approve only.
- [ ] **7.3 EDL engine** (pure TS, unit-tested): add cut, remove cut, merge overlaps, trim, split, undo/redo stack, serialize.
  - Where: `features/studio/edl/*`.
- [ ] **7.4 EDL playback**: skip removed ranges in player; "Preview cuts" mode.
- [ ] **7.5 Silence detection**: `ffmpeg.wasm` audio extraction + `silencedetect`; classify pauses (keep/flag/suggest); show as markers; teacher accepts/rejects each suggestion; never auto-apply.
- [ ] **7.6 Drafts**: save multiple named drafts per teacher, switch, restore original.
- [ ] **7.7 Transcription**: server route chunks audio, calls Groq Whisper (Gemini fallback), stores segments + VTT; progress via `recording_processing_jobs`; subtitles toggle in player.
- [ ] **7.8 AI summary and chapter suggestions** via OpenRouter free wrapper; saved as `draft` in `ai_generations`; teacher edits and approves.
- [ ] **7.9 Publish dialog**: classroom / course / both / private; classroom publish creates `recording_publications` reference with visibility; ownership rule for multi-teacher enforced server-side.
- [ ] **7.10 Student recordings page + player** (published only): speed, captions, transcript, resume position, chapters.
- [ ] **7.11 Export/render** (optional, P1): worker path; until then, students play via EDL.
  - Done-when: full golden path works with real data: peon upload → two teachers → each makes a different cut draft → teacher A publishes to classroom → student plays the video with A's cuts; teacher B's draft unaffected; original object unchanged; student cannot access private/unpublished recording (tested).

---

## PHASE 8 — COURSES AND MATERIALS

- [ ] **8.1 Migrations**: `courses`, `course_units`, `course_chapters`, `course_lessons`, `lesson_resources`, `lesson_progress`, `course_enrollments`, `materials`.
- [ ] **8.2 Course CRUD** with draft/published, visibility, scheduled publish, reorder.
- [ ] **8.3 Lesson editor** (video link to publication, notes, PDF, slides, attachments, timestamps).
- [ ] **8.4 Publish-to-course from Studio** (select course → unit → chapter → lesson, create lesson if authorized).
- [ ] **8.5 Student course view** with progress tracking and resume.
- [ ] **8.6 Materials library** per classroom/subject with preview, download permission, search.
  - Done-when: classroom works with zero courses; a recording published to both classroom and course is one stored file with two references.

---

## PHASE 9 — ASSIGNMENTS, QUIZZES, EXAMS

- [ ] **9.1 Assignments**: migrations, teacher create, student submit (text/files, resubmit), late tracking, grading, feedback, history.
- [ ] **9.2 Quiz engine**: migrations, question types (MCQ, multi-select, T/F, fill-blank, short, descriptive), marks, negative marking, timer, schedule, attempt limit, randomization.
- [ ] **9.3 Question bank** and AI draft questions (teacher approves before publish).
- [ ] **9.4 Student attempt UI**: navigation, server-validated timer, autosave, submit, results.
- [ ] **9.5 Auto-evaluation** for objective, manual for descriptive, result analysis.
- [ ] **9.6 Examinations module** (P2): scheduled papers, marks distribution, grade reports.
  - Done-when: quiz works with no course; timer cannot be extended by client tampering; students cannot see answers before release (tested).

---

## PHASE 10 — ATTENDANCE

- [ ] **10.1 Migrations**: `attendance_sessions`, `attendance_records`, `attendance_risk_flags`.
- [ ] **10.2 Teacher flow**: start session, rotating QR + short code, live count.
- [ ] **10.3 Student flow**: scan/enter code; server validates freshness, membership, duplicates.
- [ ] **10.4 Reports** and history; statuses present/absent/late/leave/needs review.
- [ ] **10.5 Manual correction** with required reason + audit log.
- [ ] **10.6 Risk flags** shown as "needs review" only, never auto-verdict.

---

## PHASE 11 — LIVE CLASSES, STREAMS, TIMETABLE, CALENDAR

- [ ] **11.1 Timetable CRUD + conflict detection** (teacher, room, division).
- [ ] **11.2 Room allocation view.**
- [ ] **11.3 Physical lecture scheduling** linked to peon recording task (feeds Phase 5 schedule).
- [ ] **11.4 Online class** with LiveKit: token route, waiting room, screen share, chat, participants.
- [ ] **11.5 Live stream**: schedule, start, viewers, chat, Q&A, moderation, replay.
- [ ] **11.6 Calendar** day/week/month with filters.

---

## PHASE 12 — DISCUSSIONS, NOTIFICATIONS, PEON OPERATIONS

- [ ] **12.1 Discussions/doubts** (tie to lecture or lesson), replies, resolved, moderation, search.
- [ ] **12.2 Notification preferences** and scheduled reminders.
- [ ] **12.3 Peon operations**: room readiness, equipment, maintenance requests; admin handling; task status.

---

## PHASE 13 — AI STUDY ASSISTANT AND ANALYTICS

- [ ] **13.1 Chunk + embed** transcripts and materials into pgvector (authorization-aware).
- [ ] **13.2 Assistant UI**: context selectors, citations with timestamps, history, suggested prompts.
- [ ] **13.3 Student tools**: summaries, revision notes, practice questions.
- [ ] **13.4 Analytics**: student, teacher, institution dashboards from real data.
- [ ] **13.5 AI usage limits** per user and graceful degradation messaging.

---

## PHASE 14 — HARDENING AND RELEASE

- [ ] **14.1 Full RLS audit**: every table has RLS + policies + tests; run a script that fails if any table lacks RLS.
- [ ] **14.2 Security review**: secrets, signed URLs, upload validation, rate limits, headers.
- [ ] **14.3 E2E suite (Playwright)**: golden path + key negative paths.
- [ ] **14.4 Performance**: pagination, indexes on FK/filter columns, image/video loading, bundle size.
- [ ] **14.5 Accessibility and mobile pass** on peon upload, student player, attendance scan.
- [ ] **14.6 Data retention and consent settings**; storage usage indicator.
- [ ] **14.7 Production deploy** (Vercel + Supabase prod project), env config, backups note, README with setup and runbook.
- [ ] **14.8 Final acceptance**: run the MVP definition-of-done in `AGENT_PROMPT.md` §10 and record evidence in STATUS.md.

---

## MANUAL QA SCRIPT: GOLDEN PATH

1. Admin creates classroom FY-Comp-A, assigns Prof Mehta (GFM), Prof Khan, Prof Gupta, and students.
2. Peon logs in, starts wizard, uploads a video, selects Mehta and Khan.
3. Both see it in the inbox; Gupta does not.
4. Khan previews and rejects with reason; peon sees rejection reason and status.
5. Mehta accepts, opens Studio, accepts two suggested cuts, adds one manual cut, saves draft "v1".
6. Mehta publishes to the classroom.
7. Student sees it under Recordings, plays it with cuts, resumes position after reload.
8. Student from another classroom cannot see it. Unpublished recordings never appear.
9. Audit log shows each step.
