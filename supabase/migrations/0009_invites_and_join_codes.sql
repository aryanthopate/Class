-- 0009_invites_and_join_codes.sql
-- Multi-institution staff invite codes + multi-classroom student join codes

create table if not exists institution_invites (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  code text not null unique,
  role user_role not null check (role in ('teacher', 'peon')),
  created_by uuid references profiles(id) on delete set null,
  max_uses integer not null default 25 check (max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  expires_at timestamptz not null default (now() + interval '14 days'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_institution_invites_code on institution_invites(code);
create index if not exists idx_institution_invites_inst on institution_invites(institution_id);

alter table institution_invites enable row level security;

-- Only institution admins can view/manage invites for their own institution.
-- Public validation happens exclusively server-side in apps/api with rate limiting.
create policy "institution_invites_admin_all" on institution_invites
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

-- Add secure join_code + join_enabled to classrooms
alter table classrooms
  add column if not exists join_code text unique,
  add column if not exists join_enabled boolean not null default true,
  add column if not exists join_code_rotated_at timestamptz not null default now();

-- Backfill existing classrooms that lack a join_code
update classrooms
set join_code = upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 8))
where join_code is null;

alter table classrooms
  alter column join_code set not null;

create index if not exists idx_classrooms_join_code on classrooms(join_code);
