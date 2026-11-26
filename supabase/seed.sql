-- DEV SEED SCRIPT (clearly labeled — do not run in production)
-- Creates 1 institution, 2 departments, 1 academic year, 2 classrooms, 2 rooms, 2 subjects.
-- Note: auth.users rows must be created via Supabase Auth / Admin API; this seed uses deterministic UUIDs for structure.

do $$
declare
  v_inst_id uuid := '11111111-1111-1111-1111-111111111111';
  v_dept_cs uuid := '22222222-2222-2222-2222-222222222201';
  v_dept_it uuid := '22222222-2222-2222-2222-222222222202';
  v_ay_id uuid := '33333333-3333-3333-3333-333333333301';
  v_room_101 uuid := '44444444-4444-4444-4444-444444444401';
  v_room_102 uuid := '44444444-4444-4444-4444-444444444402';
  v_cls_a uuid := '55555555-5555-5555-5555-555555555501';
  v_cls_b uuid := '55555555-5555-5555-5555-555555555502';
  v_sub_dsa uuid := '66666666-6666-6666-6666-666666666601';
  v_sub_os uuid := '66666666-6666-6666-6666-666666666602';
begin
  insert into institutions (id, name, code, address)
  values (v_inst_id, 'Classefy Institute of Technology (DEV)', 'CIT-DEV', 'Pune, India')
  on conflict (id) do nothing;

  insert into departments (id, institution_id, name, code)
  values
    (v_dept_cs, v_inst_id, 'Computer Engineering', 'COMP'),
    (v_dept_it, v_inst_id, 'Information Technology', 'IT')
  on conflict (id) do nothing;

  insert into academic_years (id, institution_id, name, start_date, end_date, is_current)
  values (v_ay_id, v_inst_id, '2026-27', '2026-07-01', '2027-05-31', true)
  on conflict (id) do nothing;

  insert into rooms (id, institution_id, name, building, capacity, has_recording_rig)
  values
    (v_room_101, v_inst_id, 'Room 101', 'Academic Block A', 60, true),
    (v_room_102, v_inst_id, 'Room 102', 'Academic Block A', 60, true)
  on conflict (id) do nothing;

  insert into classrooms (id, institution_id, department_id, academic_year_id, name, division, room_id)
  values
    (v_cls_a, v_inst_id, v_dept_cs, v_ay_id, 'FY-Comp-A', 'A', v_room_101),
    (v_cls_b, v_inst_id, v_dept_cs, v_ay_id, 'SY-Comp-B', 'B', v_room_102)
  on conflict (id) do nothing;

  insert into subjects (id, institution_id, department_id, name, code)
  values
    (v_sub_dsa, v_inst_id, v_dept_cs, 'Data Structures & Algorithms', 'CS201'),
    (v_sub_os, v_inst_id, v_dept_cs, 'Operating Systems', 'CS301')
  on conflict (id) do nothing;
end $$;
