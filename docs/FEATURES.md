# CLASSEFY — FEATURE SPECIFICATION

Priority: **P0** = MVP (needed for the core workflow) · **P1** = next · **P2** = later.
Each feature has an ID so `CHECKLIST.md` and `STATUS.md` can reference it.

---

## 0. SYSTEM-WIDE

| ID | Feature | Pri |
|---|---|---|
| SYS-01 | Email/password sign-in via Supabase Auth, password reset | P0 |
| SYS-02 | Role-based app shell: separate sidebar/nav per role | P0 |
| SYS-03 | Institution-level data isolation (multi-tenant) | P0 |
| SYS-04 | Audit log for important actions | P0 |
| SYS-05 | In-app notifications (realtime) | P0 |
| SYS-06 | Global search, breadcrumbs, profile menu | P1 |
| SYS-07 | Notification preferences | P2 |
| SYS-08 | Data export / deletion policy tools | P2 |

Shared UI: sidebar, top bar, metric cards, data tables (sort/filter/paginate), status badges, dialogs, drawers, searchable selects, date/time pickers, file upload with progress and retry, empty/loading/error states, toasts, tabs, calendar, charts, video preview, activity feed.

---

## 1. INSTITUTION ADMIN

| ID | Feature | Pri |
|---|---|---|
| ADM-01 | Institution profile and settings | P0 |
| ADM-02 | Departments CRUD, HOD assignment | P0 |
| ADM-03 | Academic years and semesters | P0 |
| ADM-04 | Divisions / batches | P0 |
| ADM-05 | Subjects, subject-to-teacher assignment | P0 |
| ADM-06 | Physical classrooms/rooms | P0 |
| ADM-07 | Create/invite students, teachers, peons; activate/deactivate | P0 |
| ADM-08 | Assign student to division; teacher to subject/classroom | P0 |
| ADM-09 | Assign GFM permission to a teacher for a classroom | P0 |
| ADM-10 | Dashboard: counts, today's sessions, pending uploads, recent announcements | P0 |
| ADM-11 | Weekly timetable with conflict detection (teacher, room, division) | P1 |
| ADM-12 | Room allocation and booking conflicts | P1 |
| ADM-13 | Bulk CSV import of users | P1 |
| ADM-14 | Institution-wide announcements | P1 |
| ADM-15 | Recording library / monitoring of recording activity | P1 |
| ADM-16 | Reports: attendance, academic, teacher activity, student performance | P2 |
| ADM-17 | Audit log viewer, security settings | P1 |

---

## 2. CLASS ADMIN / GFM

GFM is a **permission** on a teacher for one classroom (see `classroom_roles`).

| ID | Feature | Pri |
|---|---|---|
| GFM-01 | Class dashboard: students, teachers, subjects, today's lectures, activity | P0 |
| GFM-02 | Student directory and assigned-teacher directory | P0 |
| GFM-03 | Class announcements: create, schedule, pin, expire, attach, archive, read/unread stats | P0 |
| GFM-04 | Class timetable view | P1 |
| GFM-05 | Class attendance overview | P1 |
| GFM-06 | Assignment and quiz overview for the class | P1 |
| GFM-07 | Class reports | P2 |
| GFM-08 | Student issue management | P2 |

Rule: GFM manages class communication but does **not** own other teachers' academic content.

---

## 3. PEON / RECORDING STAFF

| ID | Feature | Pri |
|---|---|---|
| PEO-01 | Dashboard metrics: today's tasks, pending, uploaded, sent to teachers, failed | P0 |
| PEO-02 | Today's recording schedule and assigned classrooms | P0 |
| PEO-03 | Recording wizard: academic info → lecture info → upload → pick teachers → review/submit | P0 |
| PEO-04 | Large-file upload: presigned multipart to R2, progress, retry/resume, error reason | P0 |
| PEO-05 | File validation (type, size) client and server | P0 |
| PEO-06 | Searchable multi-select of **authorized** teachers (only those tied to the subject/classroom/division) | P0 |
| PEO-07 | Submit creates one `recordings` row + one `recording_assignments` row per teacher + notifications | P0 |
| PEO-08 | Recording history table with statuses and teacher response status | P0 |
| PEO-09 | Resend / correct recipients if a teacher requested re-upload | P1 |
| PEO-10 | Room readiness, projector/equipment, maintenance requests; task status; admin notices | P1 |
| PEO-11 | Mobile-friendly upload flow | P0 |

Peon can: upload, enter metadata, assign teachers, track status. Peon cannot: edit/publish academic content, touch marks, see private student records.

Recording statuses: `draft, uploading, uploaded, processing, sent_to_teachers, received, accepted, in_review, published, rejected, failed`.

---

## 4. TEACHER

### 4.1 Incoming recordings
| ID | Feature | Pri |
|---|---|---|
| TCH-01 | Dashboard: today's classes, incoming recordings, pending edits, pending evaluation | P0 |
| TCH-02 | Incoming Recordings inbox with tabs: New, Accepted, In Review, Editing, Ready to Publish, Published, Rejected | P0 |
| TCH-03 | Recording detail page: player, metadata, uploader, recipients, processing info, history | P0 |
| TCH-04 | Actions: preview, accept, reject with reason, request re-upload, open Studio | P0 |
| TCH-05 | Preview before accept (never forced to accept first) | P0 |
| TCH-06 | Multi-teacher: independent assignment and independent drafts per teacher | P0 |

### 4.2 AI Video Studio
| ID | Feature | Pri |
|---|---|---|
| VID-01 | Studio layout: toolbar, player, timeline, waveform, side panel | P0 |
| VID-02 | Silence/long-pause detection producing *suggested* cuts | P0 |
| VID-03 | Pause classification: short preserved, medium flagged, long suggested | P0 |
| VID-04 | Manual trim, split, remove segment, adjust boundaries, preview cuts | P0 |
| VID-05 | Undo/redo, save multiple drafts, restore original | P0 |
| VID-06 | Edit model stored as an **edit decision list** (non-destructive); original untouched | P0 |
| VID-07 | Transcript and subtitles generation | P0 |
| VID-08 | Chapter suggestions and lecture summary (AI, teacher-approved) | P1 |
| VID-09 | Noise reduction / speech enhancement | P2 |
| VID-10 | Export/render final version | P1 |
| VID-11 | Mobile: review and approve controls (full editing desktop-first) | P1 |

### 4.3 Publishing
| ID | Feature | Pri |
|---|---|---|
| PUB-01 | Publish destinations: classroom, course, both, or keep private | P0 |
| PUB-02 | Classroom publish: choose classroom, description, visibility | P0 |
| PUB-03 | Course publish: course → unit → chapter → lesson (create lesson if authorized) | P1 |
| PUB-04 | Attach notes, PDFs, slides, quiz, assignment, resources, timestamps, objectives | P1 |
| PUB-05 | Publication ownership/approval rules when several teachers hold the same recording | P0 |

### 4.4 Teaching, content, assessment
| ID | Feature | Pri |
|---|---|---|
| TCH-10 | Classrooms and subjects view; student list | P0 |
| TCH-11 | Announcements to authorized classes | P0 |
| TCH-12 | Notes and materials upload (PDF/DOCX/PPTX/images) with classroom/subject organization | P1 |
| TCH-13 | Assignments: create, due dates, submissions, grading, feedback, resubmission | P1 |
| TCH-14 | Quizzes (independent of courses), question bank, 6 question types, marks, negative marking, timer, schedule, attempt limit, randomization, auto + manual evaluation | P1 |
| TCH-15 | Courses: course → unit → chapter → lesson; draft/publish/schedule; reorder | P1 |
| TCH-16 | Attendance: dynamic QR, temporary code, present/absent/late/leave/needs review, manual correction with audit | P1 |
| TCH-17 | Discussions and doubts: reply, mark resolved, moderate | P1 |
| TCH-18 | Analytics: attendance, quiz, assignment, weak topics | P2 |
| TCH-19 | Examinations module | P2 |

### 4.5 Live
| ID | Feature | Pri |
|---|---|---|
| LIV-01 | Schedule online class, join with camera/mic/screen share, chat, waiting room | P1 |
| LIV-02 | Schedule physical lecture linked to recording task | P0 |
| LIV-03 | Live stream: schedule, start, viewer count, chat, Q&A, moderation, replay | P2 |

Online live class and live stream are **separate workflows**.

---

## 5. STUDENT

| ID | Feature | Pri |
|---|---|---|
| STU-01 | Dashboard: timetable, classrooms, announcements, recent recordings, pending work | P0 |
| STU-02 | Classroom page tabs: overview, announcements, subjects, teachers, recordings, notes, assignments, quizzes, discussions, attendance | P0 |
| STU-03 | Recordings page (published only) | P0 |
| STU-04 | Video player: speed, quality, captions, transcript, chapters, resume position, bookmarks, transcript search | P0 (core), P1 (rest) |
| STU-05 | Course learning: units, chapters, lessons, progress | P1 |
| STU-06 | Assignment submission: text/files, history, marks, feedback | P1 |
| STU-07 | Quiz attempt: start, navigate, timer, save, submit, results, explanations when allowed | P1 |
| STU-08 | Attendance marking via QR/code; attendance history | P1 |
| STU-09 | Doubts tied to a lecture or lesson | P1 |
| STU-10 | AI Study Assistant (grounded in notes/transcripts, with references) | P2 |
| STU-11 | Personal notes, bookmarks, study planner | P2 |
| STU-12 | Calendar (day/week/month) | P1 |

---

## 6. CROSS-CUTTING: ANNOUNCEMENTS

| ID | Feature | Pri |
|---|---|---|
| ANN-01 | Author shown on every announcement | P0 |
| ANN-02 | Permission matrix: GFM (own class), assigned subject teacher (authorized classes), institution admin (institution-wide); students and peons cannot publish | P0 |
| ANN-03 | Title, description, attachments, priority, pin, expiry, schedule, edit/withdraw, history | P0 / P1 |
| ANN-04 | Read/unread tracking | P1 |

---

## 7. AI FEATURES (FREE-TIER AWARE)

| ID | Feature | Provider | Pri |
|---|---|---|---|
| AI-01 | Transcription | Groq Whisper / Gemini | P0 |
| AI-02 | Summary, chapters, revision notes | OpenRouter free | P1 |
| AI-03 | Draft quiz questions (teacher approves) | OpenRouter free | P1 |
| AI-04 | Q&A over transcripts and notes with citations and timestamps | pgvector + Gemini embeddings + OpenRouter | P2 |
| AI-05 | Weak-topic recommendations from permitted performance data | OpenRouter free | P2 |

Rules: label AI output; teacher approval required for assessments and official content; graceful degradation when a free model is rate-limited or down.

---

## 8. OUT OF SCOPE UNTIL EXPLICITLY APPROVED

Paid video infrastructure, AI proctoring or cheating detection, automated proxy-attendance verdicts, native mobile apps, payments/monetization.
