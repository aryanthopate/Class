-- 0011_course_lesson_publications_rls.sql
-- Allow students to view recording_publications targeting course_lessons in their courses/classrooms

create or replace function can_access_course_lesson(p_lesson_id uuid)
  returns boolean language sql security definer stable
  set search_path = public as $$
    select exists (
      select 1
      from course_lessons cl
      join course_chapters cc on cc.id = cl.chapter_id
      join course_units cu on cu.id = cc.unit_id
      join courses c on c.id = cu.course_id
      where cl.id = p_lesson_id
        and cl.is_published = true
        and c.status = 'published'
        and (
          c.visibility = 'institution'
          or (c.classroom_id is not null and is_member_of(c.classroom_id))
          or exists (
            select 1 from course_enrollments ce
            where ce.course_id = c.id and ce.student_id = auth.uid()
          )
        )
    )
  $$;

drop policy if exists "rec_publications_select" on recording_publications;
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
          or (target_type = 'course_lesson' and can_access_course_lesson(target_id))
          or visibility = 'institution'
        )
      )
    )
  );
