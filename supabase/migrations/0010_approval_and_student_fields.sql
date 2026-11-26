-- 0010_approval_and_student_fields.sql
-- Adds staff onboarding toggle, approval_status gate, student roll_number/prn, and GFM student approval

alter table institutions
  add column if not exists staff_onboarding_enabled boolean not null default true;

alter table profiles
  add column if not exists approval_status text not null default 'approved'
    check (approval_status in ('pending', 'approved', 'rejected')),
  add column if not exists phone text,
  add column if not exists roll_number text,
  add column if not exists prn text,
  add column if not exists employee_id text;

alter table classroom_members
  add column if not exists status text not null default 'approved'
    check (status in ('pending', 'approved', 'rejected'));

-- Update is_member_of() so only APPROVED students in APPROVED classrooms can read classroom content
create or replace function is_member_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1
      from classroom_members cm
      join profiles p on p.id = cm.student_id
      where cm.student_id = auth.uid()
        and cm.classroom_id = p_classroom_id
        and cm.status = 'approved'
        and p.approval_status = 'approved'
        and p.is_active = true
    )
  $$;

-- Allow GFM of a classroom to approve/reject/remove students in their classroom
create policy "classroom_members_gfm_manage" on classroom_members
  for all using (
    institution_id = auth_institution_id()
    and is_gfm_of(classroom_id)
  )
  with check (
    institution_id = auth_institution_id()
    and is_gfm_of(classroom_id)
  );

-- Allow GFM to toggle join_enabled on their own classroom
create policy "classrooms_gfm_update_join" on classrooms
  for update using (
    institution_id = auth_institution_id()
    and is_gfm_of(id)
  )
  with check (
    institution_id = auth_institution_id()
    and is_gfm_of(id)
  );
