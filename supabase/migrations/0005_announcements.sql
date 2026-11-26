-- 0005_announcements.sql
-- Announcements and read tracking

do $$ begin
  create type announcement_scope as enum ('public', 'class', 'subject');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type announcement_priority as enum ('normal', 'important', 'urgent');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type announcement_status as enum ('draft', 'scheduled', 'published', 'archived');
exception
  when duplicate_object then null;
end $$;

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  scope announcement_scope not null default 'class',
  classroom_id uuid references classrooms(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null,
  title text not null,
  body text not null,
  attachments jsonb not null default '[]'::jsonb,
  priority announcement_priority not null default 'normal',
  pinned boolean not null default false,
  status announcement_status not null default 'published',
  publish_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_announcements_inst_status on announcements(institution_id, status, publish_at desc);
create index if not exists idx_announcements_classroom on announcements(classroom_id);

create table if not exists announcement_reads (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  announcement_id uuid not null references announcements(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  unique (announcement_id, user_id)
);

alter table announcements enable row level security;
alter table announcement_reads enable row level security;

-- Read policy:
-- Admin sees all in institution; author sees own;
-- Students/teachers see published announcements in scope (public or their classroom)
create policy "announcements_select" on announcements
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or author_id = auth.uid()
      or (
        status = 'published'
        and publish_at <= now()
        and (expires_at is null or expires_at > now())
        and (
          scope = 'public'
          or (classroom_id is not null and (is_member_of(classroom_id) or is_teacher_of(classroom_id) or is_gfm_of(classroom_id)))
        )
      )
    )
  );

-- Insert/Update/Delete:
-- Admin can publish anywhere in institution;
-- Teacher/GFM can publish only to classrooms where they are GFM or assigned teacher (never public);
-- Students and peons are denied.
create policy "announcements_insert" on announcements
  for insert with check (
    institution_id = auth_institution_id()
    and author_id = auth.uid()
    and (
      is_admin()
      or (
        auth_role() = 'teacher'
        and scope <> 'public'
        and classroom_id is not null
        and (is_gfm_of(classroom_id) or is_teacher_of(classroom_id))
      )
    )
  );

create policy "announcements_update" on announcements
  for update using (
    institution_id = auth_institution_id()
    and (is_admin() or author_id = auth.uid())
  );

create policy "announcements_delete" on announcements
  for delete using (
    institution_id = auth_institution_id()
    and (is_admin() or author_id = auth.uid())
  );

-- announcement_reads: users manage own read receipts; GFM/teacher/admin can read stats for their classes
create policy "announcement_reads_select" on announcement_reads
  for select using (
    institution_id = auth_institution_id()
    and (user_id = auth.uid() or is_admin() or auth_role() = 'teacher')
  );

create policy "announcement_reads_insert_own" on announcement_reads
  for insert with check (
    institution_id = auth_institution_id()
    and user_id = auth.uid()
  );
