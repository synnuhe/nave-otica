-- 19/12/2026: nenhuma função SECURITY DEFINER pode ser chamada sem login (todas já conferiam o login por dentro; agora nem aceitam a chamada)
do $$ declare f record; begin
  for f in select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef and p.prokind='f' and has_function_privilege('anon', p.oid, 'execute') loop
    execute format('revoke execute on function public.%I(%s) from anon, public', f.proname, f.args);
    execute format('grant execute on function public.%I(%s) to authenticated', f.proname, f.args);
  end loop;
end $$;
alter function public._atac_limpa_precos(jsonb) set search_path = public;
alter default privileges in schema public revoke execute on functions from anon;
