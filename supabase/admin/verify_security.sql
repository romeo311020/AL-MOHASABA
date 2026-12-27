-- Read-only checks. Run in the SQL Editor after the migrations.
select 'tables without RLS (expect 0)' as check, count(*)::text as result
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
union all
select 'anon table privileges (expect 0)', count(*)::text
  from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'
union all
select 'authenticated write privileges (expect 0)', count(*)::text
  from information_schema.role_table_grants
 where grantee = 'authenticated' and table_schema = 'public' and privilege_type <> 'SELECT'
union all
select 'functions anon can execute (expect 0)', count(*)::text
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
union all
select 'non-security-invoker views (expect 0)', count(*)::text
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v'
   and not coalesce(c.reloptions::text ilike '%security_invoker=true%', false)
union all
select 'owner rows (expect 1)', count(*)::text from public.app_owner;
