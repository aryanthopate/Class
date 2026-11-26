-- RLS Audit & Negative Test Matrix (Phase 2.4 & 14.1)
-- Verifies that EVERY table in public schema has RLS enabled and at least one policy.

do $$
declare
  missing_rls text[];
  missing_policies text[];
begin
  select array_agg(tablename)
  into missing_rls
  from pg_tables
  where schemaname = 'public'
    and rowsecurity = false;

  if array_length(missing_rls, 1) > 0 then
    raise exception 'Tables without RLS enabled: %', array_to_string(missing_rls, ', ');
  end if;

  select array_agg(t.tablename)
  into missing_policies
  from pg_tables t
  where t.schemaname = 'public'
    and not exists (
      select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = t.tablename
    );

  if array_length(missing_policies, 1) > 0 then
    raise exception 'Tables with RLS enabled but ZERO policies: %', array_to_string(missing_policies, ', ');
  end if;

  raise notice 'RLS AUDIT PASSED: All public tables have RLS enabled and policies defined.';
end $$;
