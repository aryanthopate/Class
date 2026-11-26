-- 0003_rls_helpers_and_policies.sql
-- Security-definer RLS helper functions + RLS policies for identity & classroom tables

create or replace function auth_institution_id()
  returns uuid language sql security definer stable
  set search_path = public as $$
    select institution_id from profiles where id = auth.uid()
  $$;

create or replace function auth_role()
  returns text language sql security definer stable
  set search_path = public as $$
    select role::text from profiles where id = auth.uid()
  $$;

create or replace function is_admin()
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from profiles
      where id = auth.uid() and role = 'admin' and is_active = true
    )
  $$;

create or replace function is_gfm_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from classroom_roles
      where teacher_id = auth.uid()
        and classroom_id = p_classroom_id
        and role = 'gfm'
    )
  $$;

create or replace function is_teacher_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from classroom_teachers
      where teacher_id = auth.uid()
        and classroom_id = p_classroom_id
    )
    or exists (
      select 1 from subject_assignments
      where teacher_id = auth.uid()
        and classroom_id = p_classroom_id
    )
  $$;

create or replace function teaches_subject(p_subject_id uuid, p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from subject_assignments
      where teacher_id = auth.uid()
        and subject_id = p_subject_id
        and classroom_id = p_classroom_id
    )
  $$;

create or replace function is_member_of(p_classroom_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1 from classroom_members
      where student_id = auth.uid()
        and classroom_id = p_classroom_id
    )
  $$;

-- Enable RLS on all identity & classroom tables
alter table institutions enable row level security;
alter table profiles enable row level security;
alter table departments enable row level security;
alter table academic_years enable row level security;
alter table semesters enable row level security;
alter table rooms enable row level security;
alter table classrooms enable row level security;
alter table classroom_members enable row level security;
alter table classroom_teachers enable row level security;
alter table classroom_roles enable row level security;
alter table subjects enable row level security;
alter table subject_assignments enable row level security;

-- institutions: members read own institution; admin updates own institution
create policy "institutions_select_own" on institutions
  for select using (id = auth_institution_id());
create policy "institutions_update_admin" on institutions
  for update using (id = auth_institution_id() and is_admin());

-- profiles:
-- Users can always read their own profile; admin can read/manage all profiles in same institution;
-- Teachers/GFM can read teacher & student profiles in their institution (needed for directories);
-- Peon can read teacher profiles in their institution (for routing), NEVER student profiles.
create policy "profiles_select_self" on profiles
  for select using (id = auth.uid());
create policy "profiles_select_admin" on profiles
  for select using (institution_id = auth_institution_id() and is_admin());
create policy "profiles_select_staff_directory" on profiles
  for select using (
    institution_id = auth_institution_id()
    and (
      auth_role() = 'teacher'
      or (auth_role() = 'peon' and role in ('teacher', 'admin'))
      or (auth_role() = 'student' and role = 'teacher')
    )
  );
create policy "profiles_insert_admin" on profiles
  for insert with check (institution_id = auth_institution_id() and is_admin());
create policy "profiles_update_admin" on profiles
  for update using (institution_id = auth_institution_id() and is_admin());
create policy "profiles_update_self" on profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role::text = auth_role() and institution_id = auth_institution_id());

-- departments, academic_years, semesters, rooms, subjects:
-- Readable by anyone in the institution; writable by admin only.
create policy "departments_select" on departments
  for select using (institution_id = auth_institution_id());
create policy "departments_admin_all" on departments
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

create policy "academic_years_select" on academic_years
  for select using (institution_id = auth_institution_id());
create policy "academic_years_admin_all" on academic_years
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

create policy "semesters_select" on semesters
  for select using (institution_id = auth_institution_id());
create policy "semesters_admin_all" on semesters
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

create policy "rooms_select" on rooms
  for select using (institution_id = auth_institution_id());
create policy "rooms_admin_all" on rooms
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

create policy "subjects_select" on subjects
  for select using (institution_id = auth_institution_id());
create policy "subjects_admin_all" on subjects
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

-- classrooms: admin sees all; teacher/peon see institution classrooms; student sees only enrolled classrooms
create policy "classrooms_select" on classrooms
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or auth_role() in ('teacher', 'peon')
      or is_member_of(id)
    )
  );
create policy "classrooms_admin_all" on classrooms
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

-- classroom_members: admin sees all; teacher/GFM sees members of their classrooms; student sees own membership; peon denied
create policy "classroom_members_select" on classroom_members
  for select using (
    institution_id = auth_institution_id()
    and (
      is_admin()
      or student_id = auth.uid()
      or is_teacher_of(classroom_id)
      or is_gfm_of(classroom_id)
    )
  );
create policy "classroom_members_admin_all" on classroom_members
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

-- classroom_teachers, classroom_roles, subject_assignments: readable in institution, writable by admin
create policy "classroom_teachers_select" on classroom_teachers
  for select using (institution_id = auth_institution_id());
create policy "classroom_teachers_admin_all" on classroom_teachers
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

create policy "classroom_roles_select" on classroom_roles
  for select using (institution_id = auth_institution_id());
create policy "classroom_roles_admin_all" on classroom_roles
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());

create policy "subject_assignments_select" on subject_assignments
  for select using (institution_id = auth_institution_id());
create policy "subject_assignments_admin_all" on subject_assignments
  for all using (institution_id = auth_institution_id() and is_admin())
  with check (institution_id = auth_institution_id() and is_admin());
