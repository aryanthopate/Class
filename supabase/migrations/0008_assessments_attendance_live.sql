-- 0008_assessments_attendance_live.sql
-- Assignments, Quizzes, Attendance, Live Sessions, Timetable, Discussions, AI Generations

create table if not exists assignments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null,
  created_by uuid not null references profiles(id) on delete restrict,
  title text not null,
  instructions text,
  max_marks numeric(6,2) not null default 100,
  due_at timestamptz,
  allow_resubmit boolean not null default true,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  assignment_id uuid not null references assignments(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  text_answer text,
  file_keys jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now(),
  is_late boolean not null default false,
  marks_obtained numeric(6,2),
  feedback text,
  graded_by uuid references profiles(id) on delete set null,
  graded_at timestamptz,
  unique (assignment_id, student_id)
);

create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null,
  created_by uuid not null references profiles(id) on delete restrict,
  title text not null,
  description text,
  duration_minutes integer not null default 30,
  total_marks numeric(6,2) not null default 10,
  negative_marking numeric(4,2) not null default 0,
  max_attempts integer not null default 1,
  shuffle_questions boolean not null default false,
  show_answers_after_submit boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists quiz_questions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  quiz_id uuid not null references quizzes(id) on delete cascade,
  question_type text not null check (question_type in ('mcq', 'multi_select', 'true_false', 'fill_blank', 'short', 'descriptive')),
  prompt text not null,
  marks numeric(5,2) not null default 1,
  explanation text,
  correct_text text,
  sort_order integer not null default 0
);

create table if not exists quiz_options (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  question_id uuid not null references quiz_questions(id) on delete cascade,
  label text not null,
  is_correct boolean not null default false,
  sort_order integer not null default 0
);

create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  quiz_id uuid not null references quizzes(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  attempt_number integer not null default 1,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  score numeric(6,2),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'graded'))
);

create table if not exists quiz_answers (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  attempt_id uuid not null references quiz_attempts(id) on delete cascade,
  question_id uuid not null references quiz_questions(id) on delete cascade,
  selected_option_ids jsonb not null default '[]'::jsonb,
  text_answer text,
  marks_awarded numeric(5,2),
  unique (attempt_id, question_id)
);

-- Attendance
create table if not exists attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete restrict,
  session_date date not null default current_date,
  active_code text not null,
  code_expires_at timestamptz not null,
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists attendance_records (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  session_id uuid not null references attendance_sessions(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'present' check (status in ('present', 'absent', 'late', 'leave', 'needs_review')),
  marked_at timestamptz not null default now(),
  correction_reason text,
  corrected_by uuid references profiles(id) on delete set null,
  unique (session_id, student_id)
);

create table if not exists attendance_risk_flags (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  record_id uuid not null references attendance_records(id) on delete cascade,
  signal_type text not null,
  signal_meta jsonb not null default '{}'::jsonb,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Timetable & Live Sessions
create table if not exists timetable_entries (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  room_id uuid references rooms(id) on delete set null,
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now()
);

create table if not exists live_sessions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  room_id uuid references rooms(id) on delete set null,
  mode text not null check (mode in ('physical', 'online', 'stream')),
  title text not null,
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  livekit_room_name text,
  stream_embed_url text,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended', 'cancelled')),
  created_at timestamptz not null default now()
);

-- Discussions & Doubts
create table if not exists discussions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  recording_id uuid references recordings(id) on delete set null,
  author_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text not null,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists discussion_replies (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  discussion_id uuid not null references discussions(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null,
  is_answer boolean not null default false,
  created_at timestamptz not null default now()
);

-- AI Generations (always draft until teacher approves)
create table if not exists ai_generations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  created_by uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('transcript', 'summary', 'chapters', 'quiz_questions', 'revision_notes')),
  input_ref uuid,
  output jsonb not null,
  model text not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'rejected')),
  approved_by uuid references profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- Enable RLS on all tables
alter table assignments enable row level security;
alter table assignment_submissions enable row level security;
alter table quizzes enable row level security;
alter table quiz_questions enable row level security;
alter table quiz_options enable row level security;
alter table quiz_attempts enable row level security;
alter table quiz_answers enable row level security;
alter table attendance_sessions enable row level security;
alter table attendance_records enable row level security;
alter table attendance_risk_flags enable row level security;
alter table timetable_entries enable row level security;
alter table live_sessions enable row level security;
alter table discussions enable row level security;
alter table discussion_replies enable row level security;
alter table ai_generations enable row level security;

-- Core RLS policies
create policy "assignments_select" on assignments for select using (
  institution_id = auth_institution_id()
  and (is_admin() or is_teacher_of(classroom_id) or (is_published = true and is_member_of(classroom_id)))
);
create policy "assignments_write" on assignments for all using (
  institution_id = auth_institution_id() and (is_admin() or (auth_role() = 'teacher' and is_teacher_of(classroom_id)))
);

create policy "submissions_select" on assignment_submissions for select using (
  institution_id = auth_institution_id()
  and (is_admin() or student_id = auth.uid() or auth_role() = 'teacher')
);
create policy "submissions_insert_student" on assignment_submissions for insert with check (
  institution_id = auth_institution_id() and auth_role() = 'student' and student_id = auth.uid()
);
create policy "submissions_update" on assignment_submissions for update using (
  institution_id = auth_institution_id() and (student_id = auth.uid() or auth_role() = 'teacher' or is_admin())
);

create policy "quizzes_select" on quizzes for select using (
  institution_id = auth_institution_id()
  and (is_admin() or is_teacher_of(classroom_id) or (is_published = true and is_member_of(classroom_id)))
);
create policy "quizzes_write" on quizzes for all using (
  institution_id = auth_institution_id() and (is_admin() or (auth_role() = 'teacher' and is_teacher_of(classroom_id)))
);

create policy "quiz_questions_select" on quiz_questions for select using (
  institution_id = auth_institution_id() and auth_role() <> 'peon'
);
create policy "quiz_questions_write" on quiz_questions for all using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher')
);

create policy "quiz_options_select" on quiz_options for select using (
  institution_id = auth_institution_id() and auth_role() <> 'peon'
);
create policy "quiz_options_write" on quiz_options for all using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher')
);

create policy "quiz_attempts_own_or_teacher" on quiz_attempts for all using (
  institution_id = auth_institution_id() and (student_id = auth.uid() or auth_role() = 'teacher' or is_admin())
);
create policy "quiz_answers_own_or_teacher" on quiz_answers for all using (
  institution_id = auth_institution_id() and (auth_role() = 'teacher' or is_admin() or exists (
    select 1 from quiz_attempts qa where qa.id = attempt_id and qa.student_id = auth.uid()
  ))
);

create policy "attendance_sessions_select" on attendance_sessions for select using (
  institution_id = auth_institution_id() and (is_admin() or is_teacher_of(classroom_id) or is_member_of(classroom_id))
);
create policy "attendance_sessions_write" on attendance_sessions for all using (
  institution_id = auth_institution_id() and (is_admin() or (auth_role() = 'teacher' and teacher_id = auth.uid()))
);

create policy "attendance_records_select" on attendance_records for select using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher' or student_id = auth.uid())
);
create policy "attendance_records_write" on attendance_records for all using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher' or student_id = auth.uid())
);

create policy "attendance_risk_flags_teacher_admin" on attendance_risk_flags for select using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher')
);

create policy "timetable_select" on timetable_entries for select using (
  institution_id = auth_institution_id()
);
create policy "timetable_admin_write" on timetable_entries for all using (
  institution_id = auth_institution_id() and is_admin()
);

create policy "live_sessions_select" on live_sessions for select using (
  institution_id = auth_institution_id()
);
create policy "live_sessions_write" on live_sessions for all using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher')
);

create policy "discussions_select" on discussions for select using (
  institution_id = auth_institution_id() and (is_admin() or is_teacher_of(classroom_id) or is_member_of(classroom_id))
);
create policy "discussions_insert" on discussions for insert with check (
  institution_id = auth_institution_id() and author_id = auth.uid() and auth_role() <> 'peon'
);
create policy "discussions_update" on discussions for update using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher' or author_id = auth.uid())
);

create policy "discussion_replies_select" on discussion_replies for select using (
  institution_id = auth_institution_id() and auth_role() <> 'peon'
);
create policy "discussion_replies_insert" on discussion_replies for insert with check (
  institution_id = auth_institution_id() and author_id = auth.uid() and auth_role() <> 'peon'
);

create policy "ai_generations_teacher_admin" on ai_generations for all using (
  institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher')
);
