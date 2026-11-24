# CLASSEFY — ARCHITECTURE REFERENCE

_Created 2026-11-24. Extracted from AGENT_PROMPT.md, FEATURES.md, and CHECKLIST.md because the original file was missing._

---

## 1. OVERVIEW

Classefy is a multi-tenant, role-based academic platform. Every piece of data belongs to exactly one institution. Authorization is enforced by Supabase RLS on every table, mirrored by server-side checks in API routes; hidden UI is never the only guard.

---

## 2. FOLDER STRUCTURE

```
classefy/
├── app/
│   ├── (auth)/              # sign-in, sign-up, password-reset
│   ├── (admin)/             # institution admin panel
│   ├── (gfm)/               # class admin / GFM panel
│   ├── (teacher)/           # teacher panel
│   ├── (peon)/              # peon / recording staff panel
│   ├── (student)/           # student panel
│   ├── api/                 # API routes (server-only)
│   │   ├── uploads/
│   │   ├── recordings/
│   │   ├── ai/
│   │   └── live/
│   ├── layout.tsx
│   └── globals.css
├── components/              # shared UI components
│   ├── ui/                  # shadcn primitives
│   └── shared/              # app-specific reusable components
├── features/                # feature-specific modules
│   ├── recordings/
│   ├── studio/
│   ├── announcements/
│   ├── attendance/
│   └── quiz/
├── lib/
│   ├── supabase/            # client.ts, server.ts, middleware.ts
│   ├── r2/                  # Cloudflare R2 helpers
│   ├── ai/                  # OpenRouter wrapper, Groq, Gemini
│   ├── permissions/         # permission helpers mirroring RLS
│   ├── nav/                 # per-role nav configs
│   └── env.ts               # zod-validated env loader
├── types/                   # shared TypeScript types
├── supabase/
│   ├── migrations/          # numbered SQL migration files
│   └── seed.sql             # dev seed (clearly labeled)
├── .env.example
└── docs/
```

---

## 3. RLS HELPER FUNCTIONS

All helpers are `security definer`, `stable`, with `search_path = public` set.

```sql
create or replace function auth_institution_id()
  returns uuid language sql security definer stable
  set search_path = public as $$
    select institution_id from profiles where id = auth.uid()
  $$;

create or replace function auth_role()
  returns text language sql security definer stable
  set search_path = public as $$
    select role from profiles where id = auth.uid()
  $$;

create or replace function is_admin()
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from profiles
      where id = auth.uid() and role = 'admin'
    )
  $$;

create or replace function is_gfm_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from classroom_roles
      where user_id = auth.uid()
        and classroom_id = p_classroom_id
        and role = 'gfm'
    )
  $$;

create or replace function is_teacher_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from classroom_teachers
      where teacher_id = auth.uid()
        and classroom_id = p_classroom_id
    )
  $$;

create or replace function is_member_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from classroom_members
      where student_id = auth.uid()
        and classroom_id = p_classroom_id
    )
  $$;
```

---

## 4. DATABASE SCHEMA (HIGH LEVEL)

### Identity and tenancy
- `institutions` — one row per college
- `profiles` — one row per auth.users row; role enum: `admin | teacher | peon | student`
- `departments` — belong to institution
- `academic_years`, `semesters` — belong to institution
- `rooms` — physical classrooms/labs, belong to institution

### Classrooms and subjects
- `classrooms` — division/batch, belongs to institution + department + academic_year
- `classroom_members` — student ↔ classroom
- `classroom_teachers` — teacher ↔ classroom (many-to-many)
- `classroom_roles` — extra permissions on a teacher for a classroom (e.g. `gfm`)
- `subjects` — belong to department
- `subject_assignments` — teacher ↔ subject ↔ classroom (3-way)

### Recordings
- `recordings` — one row per original upload; belongs to institution + uploader (peon)
- `recording_assignments` — one row per teacher assigned; independent status per teacher
- `recording_processing_jobs` — transcription/AI job status
- `recording_edits` — EDL per teacher assignment; non-destructive
- `recording_publications` — references published to classroom or course
- `recording_transcripts` — VTT segments per recording

### Content
- `courses`, `course_units`, `course_chapters`, `course_lessons`
- `lesson_resources`, `lesson_progress`, `course_enrollments`
- `materials` — PDFs, slides, notes per classroom/subject
- `announcements`, `announcement_reads`

### Assessment
- `assignments`, `assignment_submissions`
- `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers`
- `ai_generations` — draft AI content; always labeled, never auto-published

### Attendance and live
- `attendance_sessions`, `attendance_records`, `attendance_risk_flags`
- `live_sessions` — online classes and physical lecture schedules
- `timetable_entries`

### System
- `audit_logs` — insert-only, no delete, no update
- `notifications` — realtime bell notifications

---

## 5. KEY PATTERNS

### Multi-tenancy
Every academic table has `institution_id`. RLS always filters by `auth_institution_id()`.

### Recording workflow
```
peon uploads → recordings row + R2 object
            → recording_assignments rows (one per selected teacher)
            → notifications to teachers
teacher accepts → opens Studio
                → recording_edits row (EDL, isolated per assignment)
teacher publishes → recording_publications row (reference, not duplicate)
student views → plays via signed R2 URL; EDL applied in browser
```

### Non-destructive editing
Original video in R2 is never modified. EDL is a JSON list of time ranges to skip.

### AI output rules
All AI output stored in `ai_generations` with `status = 'draft'`. Becomes official only when teacher explicitly approves.

---

## 6. API ROUTES

All in `app/api/`. Every route: authenticates, checks role/ownership, validates input (zod), returns typed JSON.

Key routes:
- `POST /api/uploads/init` — validate, create recording row, create R2 multipart, return part URLs
- `POST /api/uploads/complete` — finalize multipart, store checksum
- `GET /api/recordings/:id/play` — return short-lived signed URL only to authorized caller
- `POST /api/ai/transcribe` — chunk audio, call Groq/Gemini, store VTT
- `POST /api/ai/generate` — summary/chapters/questions via OpenRouter free models

---

## 7. CLOUDFLARE R2 SETUP

- Bucket: private
- Uploads: presigned multipart URLs, generated server-side, 1-hour expiry per part
- Playback: short-lived signed GET URLs (15 min) from `/api/recordings/:id/play`
- CORS: allow `PUT, GET, HEAD` from app origin; expose `ETag`
- Library: `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`

---

## 8. AI PROVIDERS

| Task | Primary | Fallback |
|---|---|---|
| Transcription | Groq Whisper (free) | Gemini 1.5 Flash |
| Text generation | OpenRouter `:free` models | Next free model |
| Embeddings | Gemini text-embedding-004 (free) | — |
| RAG store | pgvector in Supabase | — |

---

## 9. REALTIME NOTIFICATIONS

Supabase Realtime (Postgres CDC) on `notifications` table. Client subscribes to own rows.

---

## 10. VIDEO PROCESSING

MVP: `ffmpeg.wasm` in teacher's browser for silence detection.
Export/render: deferred to Phase 7.11 (P1).

---

## 11. LIVE CLASSES

- Online class: LiveKit Cloud free tier; Jitsi as fallback
- Live stream: LiveKit Egress or YouTube Live unlisted embed
- Physical lecture: `live_sessions` row with `type = 'physical'`

---

## 12. ENVIRONMENT VARIABLES

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Cloudflare R2
CLOUDFLARE_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=

# AI
OPENROUTER_API_KEY=
GROQ_API_KEY=
GEMINI_API_KEY=

# LiveKit (Phase 11)
LIVEKIT_URL=
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=

# App
NEXT_PUBLIC_APP_URL=
```

---

## 13. DESIGN TOKENS

| Token | Value |
|---|---|
| Primary | #3478F6 |
| Primary dark | #245CC5 |
| Indigo | #6558D3 |
| Background | #F7F9FC |
| Border | #E7EBF2 |
| Success | #16A36A |
| Warning | #E9A23B |
| Danger | #DC5353 |
| Text | #17233C |
| Muted | #718096 |
| Border radius | 8px |

---

## 14. SECURITY RULES

1. Service role key: server-only, never in client bundle, never logged.
2. Uploads validated server-side: type allowlist (video/mp4, video/webm, video/quicktime); max 4 GB.
3. Signed URLs: 15-min expiry, scoped to authorized content.
4. Every API route validates input with zod.
5. RLS is the authority; UI permission helpers are for display only.
6. `audit_logs`: no UPDATE or DELETE policy — append-only.
