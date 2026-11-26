# Classefy — Comprehensive Project Evaluation & End-to-End Audit Report

> **Purpose:** This document is a complete technical and functional evaluation report of **Classefy** (an AI-powered Multi-Institution Smart Classroom & Academic Management Platform), prepared for final submission review and independent AI architectural evaluation.

---

## 1. Executive Summary & Stack

Classefy is a multi-institution, role-based academic and lecture-capture platform built entirely on **free-tier cloud infrastructure**:

- **Frontend (`apps/web`):** Next.js `16.4.6` (App Router, `--webpack`), React, Tailwind CSS v4, TypeScript. Deployed target: Vercel.
- **Backend API (`apps/api`):** Fastify `5` + TypeScript + Zod. Deployed target: Render Free Web Service.
- **Shared Package (`packages/shared`):** Zod validation schemas, shared TypeScript types, and the non-destructive EDL (Edit Decision List) engine.
- **Database, Auth & Realtime:** Supabase Postgres with Row-Level Security (RLS), Supabase Auth (JWT), and Supabase Realtime (`NotificationBell`).
- **Object Storage:** Cloudflare R2 (`classe` bucket, S3-compatible presigned multipart & single-PUT uploads + 15-minute signed playback URLs).
- **AI & Transcription:** OpenRouter `:free` models (`nvidia/nemotron-3-ultra-550b-a55b:free` for lecture notes, chapters, quiz drafts, and classroom-scoped Q&A) + Groq Whisper (transcription).
- **Live Classes:** Embedded Jitsi Meet WebRTC rooms + browser `MediaRecorder` screen/audio capture directly to Cloudflare R2 → AI Video Studio.

---

## 2. Multi-Institution & Role-Based Access Architecture

Classefy supports **multiple independent institutions**, **multiple classrooms per institution**, and **5 distinct role panels** with strict database RLS and API authorization:

| Role | Entry & Onboarding | Key Capabilities |
| :--- | :--- | :--- |
| **Institution Admin** (`/admin/*`) | Registers institution + admin account at `/sign-up` (auto-approved). | Creates departments, classrooms (with auto-generated join codes + rotation), rooms, subjects; toggles **Staff Onboarding ON/OFF**; generates staff invite codes/links; approves/rejects/deletes pending teachers & peons; assigns teachers to multiple classrooms & subjects; grants **GFM** role; broadcasts **targeted notifications** (`All`, `Students Only`, `Teachers Only`, `Peons Only`); inspects audit logs. |
| **Class Admin / GFM** (`/gfm/*`) | Teacher granted `gfm` role in `classroom_roles` by Institution Admin. | Toggles **Student Onboarding ON/OFF** per classroom; shares/rotates classroom join code or `/join?code=...` link; approves/rejects/removes pending students (reviewing Name, Email, Roll Number, optional PRN); posts class announcements; monitors attendance/assessments; **retains full Teaching Workspace access** in the sidebar. |
| **Teacher** (`/teacher/*`) | Signs up via institution invite code/link → gated at `/pending-review` (`approval_status = 'pending'`) until Admin approves. | Views assigned classrooms/subjects (and `GFM Class Admin` links if assigned GFM); reviews peon-routed recordings in **Inbox** (independent accept/reject/re-upload); edits non-destructively in **AI Video Studio**; publishes to Classroom, Course Lesson, or both; schedules & runs **Live Online Classes** with built-in recording; manages courses, materials, assignments, server-timed quizzes, and QR/code attendance. |
| **Peon / Recording Staff** (`/peon/*`) | Signs up via institution invite code/link → gated at `/pending-review` until Admin approves. | Records normal physical lectures; uploads directly to Cloudflare R2 via presigned multipart upload (`/api/uploads/init`, `/complete`); routes recordings to server-verified assigned teachers; tracks upload history and room schedule. |
| **Student** (`/student/*`) | Signs up with classroom code/link (`Name`, `Email`, `Roll Number`, optional `PRN`, optional `Phone`) → gated at `/pending-review` until GFM approves. | Views **My Progress vs Whole Class** comparison bar chart and **Learning Activity Breakdown** donut/pie chart on dashboard; joins **Live Online Classes**; watches published lecture recordings via 15-min signed R2 URLs with EDL cuts/chapters; submits assignments; takes server-timed quizzes; marks live attendance; uses classroom-scoped **AI Study Assistant**. |

---

## 3. Dual-Mode Class & Recording Pipeline (End-to-End)

Classefy cleanly separates two real-world classroom workflows:

1. **Class Type 1 — Normal Physical Class (`Peon Capture → Teacher Studio → Course/Classroom`):**
   - Peon initiates upload (`/api/uploads/init`) → browser uploads chunks directly to Cloudflare R2 → `/api/uploads/complete` + `/api/recordings/submit` routes to all teachers assigned to that classroom/subject.
   - Each teacher independently accepts, rejects (with reason), or requests a re-upload (`/api/recordings/:id/decision`).
   - Teacher opens **AI Video Studio** (`/teacher/studio/[assignmentId]`): non-destructive EDL trim, silence-cut suggestions, manual cuts, chapters, AI summary/notes, and publishes reference links (`recording_publications`) to a **Classroom**, a **Course Lesson** (creating chapters/lessons on the fly if needed), or **Both**.
2. **Class Type 2 — Live Online Class (`Zoom-Like Room → Cloud Recording → Studio → Course/Classroom`):**
   - Teacher schedules & starts an `online` session (`/teacher/live` → `POST /api/live/sessions`, `PATCH /api/live/sessions/:id/status`), generating a unique room slug and notifying enrolled students.
   - Teacher & students join the interactive Jitsi Meet WebRTC room (`/teacher/live/[id]`, `/student/live/[id]`).
   - Teacher records the live session in-browser (`MediaRecorder`), requests a scoped R2 signed `PUT` URL (`POST /api/live/sessions/:id/upload-url`), uploads `.webm` to R2, and saves directly into `recordings` + `recording_assignments` (`POST /api/live/sessions/:id/save-recording`), opening **AI Video Studio** immediately to edit and assign to a Course or Classroom.

---

## 4. Analytics & Graphical Dashboards

- **Student Dashboard (`/student/dashboard`):**
  - **Comparison Bar Chart (`My Progress vs Whole Class`):** Compares the student's live **Attendance Rate**, **Quiz Performance**, and **Assignment Completion** side-by-side against class averages with `+X% / -X%` delta badges.
  - **Donut / Pie Chart (`Learning Activity Breakdown`):** Displays overall standing percentage and proportional distribution across present sessions, submitted assignments, completed quizzes, and published lectures.
- **Admin Dashboard (`/admin/dashboard`):**
  - **Institution Members by Role (Donut/Pie):** Live breakdown of Students, Teachers & GFMs, Peons, and Admins.
  - **Recording Pipeline Health (Donut/Pie):** Live breakdown of Published, In Studio / Accepted, and Pending recordings.

---

## 5. Security Controls & Hardening

1. **Authentication & Pending Gate:** Every protected API route verifies the Supabase JWT (JWKS / HS256) and rejects unapproved accounts (`approval_status !== 'approved'` → `403 ACCOUNT_PENDING`).
2. **Database Authority (Supabase RLS):** 10 SQL migrations (`0001`–`0010`) enforce institution-level and role-level isolation across all tables (`supabase/tests/rls_test_matrix.sql` passed: `RLS AUDIT PASSED`).
3. **Secrets Isolation:** `SUPABASE_SERVICE_ROLE_KEY`, Cloudflare R2 credentials, OpenRouter API key, and Groq API key live **exclusively** in `apps/api`; `apps/web` only receives `NEXT_PUBLIC_*` variables.
4. **Object Storage Isolation:** R2 keys are strictly prefixed `inst/<institution_id>/...` and validated server-side (cross-institution keys return `403`). Playback uses short-lived (900s) signed R2 GET URLs.
5. **API & Transport Hardening:**
   - Fastify enforces `bodyLimit: 1_048_576` (1 MiB), `@fastify/rate-limit` (`120 req/min`), strict `ALLOWED_ORIGINS` CORS, and `onSend` headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store`).
   - Next.js sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` scoped to `self` and `https://meet.jit.si` for WebRTC camera/mic.

---

## 6. Verification & Test Evidence

- **TypeScript (`npm run typecheck`):** `0` errors across `@classefy/shared`, `@classefy/api`, and `@classefy/web`.
- **Unit & API Tests (`npm run test`):** `7/7` passing (`4` EDL engine tests in `@classefy/shared`, `3` Fastify server auth/health tests in `@classefy/api`).
- **RLS Audit (`supabase/tests/rls_test_matrix.sql`):** `RLS AUDIT PASSED` on live Supabase Postgres.
- **Production Web Build (`npm run build --workspace=@classefy/web`):** `63/63` routes compiled cleanly with exit code `0`.
- **Live End-to-End API & Security Checks:**
  - 7-step Golden Path (Peon upload → R2 → Teacher accept → Studio publish → Student playback `200 OK` with signed R2 URL).
  - Targeted Admin Announcements (`NEG_STUDENT_ADMIN_ANN: 403`, `POS_ADMIN_ANN_STUDENTS: 200`).
  - Live Class Lifecycle (`LIVE_CREATE: 200`, `LIVE_STATUS: 200`, `LIVE_UPLOAD_URL: 200`, `NEG_CROSS_INST_KEY: 403`, `LIVE_SAVE_REC: 200`).
- **Live Browser QA:** Verified public routes (`/`, `/sign-in`, `/sign-up`, `/join`, `/pending-review`), Admin, GFM, Teacher, Peon, and Student dashboards and subpages on `http://localhost:3000` with full Tailwind CSS v4 styling and zero runtime crashes.

---

## 7. Known Operational & Deployment Notes

1. **Cloudflare R2 Browser CORS:** For direct browser `PUT` uploads (`/peon/upload` and live class `Save & Edit in Studio`) from `localhost:3000` or your Vercel domain, ensure the R2 bucket `classe` CORS policy in Cloudflare Dashboard allows your origin(s) with methods `GET, PUT, HEAD` and `AllowedHeaders: ["*"]`.
2. **Windows Local Dev Note:** Native `@next/swc-win32-x64-msvc` falls back to WASM SWC on this Windows host, so Next.js scripts use `--webpack` (or production `next start`) for fast, reliable route serving.
3. **Demo Seed Credentials (Local/Staging):** Password `Classefy@2026` — `admin@classefy.dev` (Admin), `mehta@classefy.dev` (Teacher + GFM), `khan@classefy.dev` (Teacher), `ramesh@classefy.dev` (Peon), `aarav@classefy.dev` (Student in `FY-Comp-A`, join code `52E54C1D`).
