-- 0002_classrooms_and_subjects.sql
-- Classrooms, memberships, teacher assignments, GFM roles, and subjects

create table if not exists classrooms (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  department_id uuid not null references departments(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  semester_id uuid references semesters(id) on delete set null,
  name text not null,
  division text not null default 'A',
  room_id uuid references rooms(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, academic_year_id, name)
);

create index if not exists idx_classrooms_institution on classrooms(institution_id);
create index if not exists idx_classrooms_department on classrooms(department_id);

create table if not exists classroom_members (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (classroom_id, student_id)
);

create index if not exists idx_classroom_members_student on classroom_members(student_id);
create index if not exists idx_classroom_members_classroom on classroom_members(classroom_id);

create table if not exists classroom_teachers (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (classroom_id, teacher_id)
);

create index if not exists idx_classroom_teachers_teacher on classroom_teachers(teacher_id);

create table if not exists classroom_roles (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  role classroom_role_type not null default 'gfm',
  created_at timestamptz not null default now(),
  unique (classroom_id, teacher_id, role)
);

create index if not exists idx_classroom_roles_teacher on classroom_roles(teacher_id);

create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  department_id uuid not null references departments(id) on delete cascade,
  name text not null,
  code text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, code)
);

create table if not exists subject_assignments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  classroom_id uuid not null references classrooms(id) on delete cascade,
  teacher_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (subject_id, classroom_id, teacher_id)
);

create index if not exists idx_subject_assignments_teacher on subject_assignments(teacher_id);
create index if not exists idx_subject_assignments_classroom on subject_assignments(classroom_id);
