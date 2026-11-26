-- 0004_audit_logs_and_notifications.sql
-- Append-only audit_logs + realtime notifications

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_institution_created on audit_logs(institution_id, created_at desc);

alter table audit_logs enable row level security;

-- Admin can read audit logs in their institution; authenticated users can insert for their own actor_id.
-- No UPDATE or DELETE policies: audit_logs is strictly append-only.
create policy "audit_logs_select_admin" on audit_logs
  for select using (institution_id = auth_institution_id() and is_admin());

create policy "audit_logs_insert_authenticated" on audit_logs
  for insert with check (
    institution_id = auth_institution_id()
    and actor_id = auth.uid()
  );

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_unread on notifications(user_id, is_read, created_at desc);

alter table notifications enable row level security;

create policy "notifications_select_own" on notifications
  for select using (user_id = auth.uid());

create policy "notifications_update_own" on notifications
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Enable Realtime on notifications
alter publication supabase_realtime add table notifications;
