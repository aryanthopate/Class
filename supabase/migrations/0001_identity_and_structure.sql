-- 0001_identity_and_structure.sql
-- Core identity, tenancy, and academic structure tables

create extension if not exists "pgcrypto";

do $$ begin
  create type user_role as enum ('admin', 'teacher', 'peon', 'student');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type classroom_role_type as enum ('gfm');
exception
  when duplicate_object then null;
end $$;

create table if not exists institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  logo_url text,
  address text,
  retention_days integer not null default 365,
  consent_notice text default 'Lectures in this classroom may be recorded for academic use.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  institution_id uuid not null references institutions(id) on delete cascade,
  role user_role not null,
  full_name text not null,
  email text not null,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_institution on profiles(institution_id);
create index if not exists idx_profiles_role on profiles(institution_id, role);

create table if not exists departments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  code text not null,
  hod_id uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, code)
);

create index if not exists idx_departments_institution on departments(institution_id);

create table if not exists academic_years (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, name)
);

create table if not exists semesters (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  name text not null,
  number integer not null check (number > 0),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  building text,
  capacity integer not null default 60,
  has_recording_rig boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, name)
);
