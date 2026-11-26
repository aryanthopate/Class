-- 0007_courses_and_materials.sql
-- Optional Courses (unit -> chapter -> lesson), Enrollments, Progress, and Classroom Materials

create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  department_id uuid references departments(id) on delete set null,
  subject_id uuid references subjects(id) on delete set null,
  classroom_id uuid references classrooms(id) on delete set null,
  created_by uuid not null references profiles(id) on delete restrict,
  title text not null,
  description text,
  thumbnail_url text,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  visibility text not null default 'classroom' check (visibility in ('classroom', 'institution', 'private')),
  publish_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists course_enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  unique (course_id, student_id)
);

create table if not exists course_units (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists course_chapters (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  unit_id uuid not null references course_units(id) on delete cascade,
  title text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists course_lessons (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  chapter_id uuid not null references course_chapters(id) on delete cascade,
  title text not null,
  notes_md text,
  duration_sec integer,
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists lesson_resources (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  lesson_id uuid not null references course_lessons(id) on delete cascade,
  title text not null,
  resource_type text not null check (resource_type in ('pdf', 'slides', 'doc', 'link', 'recording_ref')),
  object_key text,
  external_url text,
  created_at timestamptz not null default now()
);

create table if not exists lesson_progress (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  lesson_id uuid not null references course_lessons(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  last_position_sec integer not null default 0,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (lesson_id, student_id)
);

create table if not exists materials (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null,
  uploaded_by uuid not null references profiles(id) on delete restrict,
  title text not null,
  description text,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  object_key text not null,
  allow_download boolean not null default true,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table courses enable row level security;
alter table course_enrollments enable row level security;
alter table course_units enable row level security;
alter table course_chapters enable row level security;
alter table course_lessons enable row level security;
alter table lesson_resources enable row level security;
alter table lesson_progress enable row level security;
alter table materials enable row level security;

-- Courses RLS
create policy "courses_select" on courses
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or created_by = auth.uid()
      or (auth_role() = 'teacher' and classroom_id is not null and is_teacher_of(classroom_id))
      or (
        status = 'published'
        and (
          visibility = 'institution'
          or (classroom_id is not null and is_member_of(classroom_id))
          or exists (select 1 from course_enrollments ce where ce.course_id = id and ce.student_id = auth.uid())
        )
      )
    )
  );

create policy "courses_write_teacher_admin" on courses
  for all using (
    institution_id = auth_institution_id()
    and (is_admin() or (auth_role() = 'teacher' and created_by = auth.uid()))
  )
  with check (
    institution_id = auth_institution_id()
    and (is_admin() or (auth_role() = 'teacher' and created_by = auth.uid()))
  );

-- Course children inherit course access
create policy "course_units_select" on course_units
  for select using (institution_id = auth_institution_id());
create policy "course_units_write" on course_units
  for all using (institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher'));

create policy "course_chapters_select" on course_chapters
  for select using (institution_id = auth_institution_id());
create policy "course_chapters_write" on course_chapters
  for all using (institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher'));

create policy "course_lessons_select" on course_lessons
  for select using (
    institution_id = auth_institution_id()
    and (is_admin() or auth_role() = 'teacher' or is_published = true)
  );
create policy "course_lessons_write" on course_lessons
  for all using (institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher'));

create policy "lesson_resources_select" on lesson_resources
  for select using (institution_id = auth_institution_id() and auth_role() <> 'peon');
create policy "lesson_resources_write" on lesson_resources
  for all using (institution_id = auth_institution_id() and (is_admin() or auth_role() = 'teacher'));

create policy "course_enrollments_select" on course_enrollments
  for select using (
    institution_id = auth_institution_id()
    and (is_admin() or auth_role() = 'teacher' or student_id = auth.uid())
  );

create policy "lesson_progress_own" on lesson_progress
  for all using (institution_id = auth_institution_id() and student_id = auth.uid())
  with check (institution_id = auth_institution_id() and student_id = auth.uid());

-- Materials RLS (peon denied)
create policy "materials_select" on materials
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or is_teacher_of(classroom_id)
      or (is_published = true and is_member_of(classroom_id))
    )
  );

create policy "materials_write" on materials
  for all using (
    institution_id = auth_institution_id()
    and (is_admin() or (auth_role() = 'teacher' and is_teacher_of(classroom_id)))
  )
  with check (
    institution_id = auth_institution_id()
    and (is_admin() or (auth_role() = 'teacher' and is_teacher_of(classroom_id)))
  );
