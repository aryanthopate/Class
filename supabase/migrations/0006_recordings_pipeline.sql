-- 0006_recordings_pipeline.sql
-- Core recording workflow: recordings, assignments, processing jobs, edits (EDL), transcripts, publications

do $$ begin
  create type recording_status as enum (
    'draft', 'uploading', 'uploaded', 'processing', 'sent_to_teachers',
    'received', 'accepted', 'in_review', 'published', 'rejected', 'failed'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type assignment_status as enum (
    'pending', 'received', 'accepted', 'in_review', 'editing',
    'ready_to_publish', 'published', 'rejected', 'reupload_requested'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists recordings (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  uploaded_by uuid not null references profiles(id) on delete restrict,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  room_id uuid references rooms(id) on delete set null,
  title text not null,
  description text,
  remarks text,
  lecture_date date not null default current_date,
  start_time time,
  end_time time,
  original_object_key text not null,
  size_bytes bigint,
  duration_sec integer,
  mime_type text not null,
  checksum text,
  status recording_status not null default 'uploading',
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recordings_inst_status on recordings(institution_id, status);
create index if not exists idx_recordings_uploader on recordings(uploaded_by);
create index if not exists idx_recordings_classroom on recordings(classroom_id);

create table if not exists recording_assignments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  recording_id uuid not null references recordings(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  status assignment_status not null default 'pending',
  rejection_reason text,
  received_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (recording_id, teacher_id)
);

create index if not exists idx_rec_assignments_teacher on recording_assignments(teacher_id, status);
create index if not exists idx_rec_assignments_recording on recording_assignments(recording_id);

create table if not exists recording_processing_jobs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  recording_id uuid not null references recordings(id) on delete cascade,
  job_type text not null, -- silence_detect | transcribe | chapters | summary | render
  status text not null default 'queued', -- queued | running | completed | failed
  progress integer not null default 0,
  error text,
  result_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists recording_edits (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  recording_assignment_id uuid not null references recording_assignments(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  version integer not null default 1,
  name text not null default 'Draft 1',
  edl jsonb not null,
  is_current boolean not null default true,
  render_object_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recording_edits_assignment on recording_edits(recording_assignment_id);

create table if not exists recording_transcripts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  recording_id uuid not null references recordings(id) on delete cascade,
  language text not null default 'en',
  segments jsonb not null default '[]'::jsonb,
  vtt_object_key text,
  created_at timestamptz not null default now(),
  unique (recording_id, language)
);

create table if not exists recording_publications (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  recording_id uuid not null references recordings(id) on delete cascade,
  recording_assignment_id uuid not null references recording_assignments(id) on delete cascade,
  edit_id uuid references recording_edits(id) on delete set null,
  target_type text not null check (target_type in ('classroom', 'course_lesson', 'private')),
  target_id uuid, -- classroom_id or course_lesson_id
  title text,
  description text,
  visibility text not null default 'classroom' check (visibility in ('classroom', 'institution', 'private')),
  published_by uuid not null references profiles(id) on delete restrict,
  published_at timestamptz not null default now(),
  unpublished_at timestamptz
);

create index if not exists idx_rec_publications_target on recording_publications(target_type, target_id)
  where unpublished_at is null;

-- Helper: does the current teacher have an assignment for this recording?
create or replace function has_recording_assignment(p_recording_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from recording_assignments
      where recording_id = p_recording_id
        and teacher_id = auth.uid()
    )
  $$;

-- Helper: can the current student view a published recording?
create or replace function can_student_view_recording(p_recording_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from recording_publications rp
      where rp.recording_id = p_recording_id
        and rp.unpublished_at is null
        and rp.visibility <> 'private'
        and (
          (rp.target_type = 'classroom' and is_member_of(rp.target_id))
          or (rp.visibility = 'institution' and rp.institution_id = auth_institution_id())
        )
    )
  $$;

-- Enable RLS
alter table recordings enable row level security;
alter table recording_assignments enable row level security;
alter table recording_processing_jobs enable row level security;
alter table recording_edits enable row level security;
alter table recording_transcripts enable row level security;
alter table recording_publications enable row level security;

-- recordings RLS:
-- Admin sees all in institution; Peon sees only own uploads;
-- Teacher sees only recordings assigned to them;
-- Student sees only recordings with an active publication for their classroom.
create policy "recordings_select" on recordings
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or (auth_role() = 'peon' and uploaded_by = auth.uid())
      or (auth_role() = 'teacher' and has_recording_assignment(id))
      or (auth_role() = 'student' and can_student_view_recording(id))
    )
  );

create policy "recordings_insert_peon" on recordings
  for insert with check (
    institution_id = auth_institution_id()
    and auth_role() = 'peon'
    and uploaded_by = auth.uid()
  );

create policy "recordings_update_peon_or_admin" on recordings
  for update using (
    institution_id = auth_institution_id()
    and (is_admin() or (auth_role() = 'peon' and uploaded_by = auth.uid()))
  );

-- recording_assignments RLS:
-- Admin sees all; Teacher sees/updates own assignments; Peon sees assignments for recordings they uploaded.
create policy "rec_assignments_select" on recording_assignments
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or teacher_id = auth.uid()
      or exists (
        select 1 from recordings r
        where r.id = recording_id and r.uploaded_by = auth.uid()
      )
    )
  );

create policy "rec_assignments_insert_peon" on recording_assignments
  for insert with check (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or (
        auth_role() = 'peon'
        and exists (
          select 1 from recordings r
          where r.id = recording_id and r.uploaded_by = auth.uid()
        )
      )
    )
  );

create policy "rec_assignments_update_teacher" on recording_assignments
  for update using (
    institution_id = auth_institution_id()
    and (is_admin() or teacher_id = auth.uid())
  );

-- recording_edits RLS: strictly isolated to the owning teacher!
create policy "rec_edits_select_own" on recording_edits
  for select using (
    institution_id = auth_institution_id()
    and (
      teacher_id = auth.uid()
      or (
        auth_role() = 'student'
        and exists (
          select 1 from recording_publications rp
          where rp.edit_id = id
            and rp.unpublished_at is null
            and rp.visibility <> 'private'
            and rp.target_type = 'classroom'
            and is_member_of(rp.target_id)
        )
      )
    )
  );

create policy "rec_edits_modify_own" on recording_edits
  for all using (
    institution_id = auth_institution_id()
    and teacher_id = auth.uid()
  )
  with check (
    institution_id = auth_institution_id()
    and teacher_id = auth.uid()
  );

-- recording_processing_jobs & transcripts: readable by uploader, assigned teacher, admin (and student for published transcripts)
create policy "rec_jobs_select" on recording_processing_jobs
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or has_recording_assignment(recording_id)
      or exists (select 1 from recordings r where r.id = recording_id and r.uploaded_by = auth.uid())
    )
  );

create policy "rec_transcripts_select" on recording_transcripts
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or has_recording_assignment(recording_id)
      or can_student_view_recording(recording_id)
    )
  );

-- recording_publications: teachers publish own assignments; students see only active non-private in their classrooms
create policy "rec_publications_select" on recording_publications
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or published_by = auth.uid()
      or has_recording_assignment(recording_id)
      or (
        unpublished_at is null
        and visibility <> 'private'
        and (
          (target_type = 'classroom' and is_member_of(target_id))
          or visibility = 'institution'
        )
      )
    )
  );

create policy "rec_publications_insert_teacher" on recording_publications
  for insert with check (
    institution_id = auth_institution_id()
    and published_by = auth.uid()
    and (is_admin() or auth_role() = 'teacher')
  );

create policy "rec_publications_update_owner" on recording_publications
  for update using (
    institution_id = auth_institution_id()
    and (is_admin() or published_by = auth.uid())
  );
