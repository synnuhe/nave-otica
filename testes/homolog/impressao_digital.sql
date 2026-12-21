-- Impressão digital da estrutura do schema public (só leitura). Cada linha: categoria | nome | md5 da definição.
-- Usada para comparar o banco real com a branch de homologação sem trazer nenhum dado.
with
col as (select 'coluna' cat, table_name||'.'||column_name nome, md5(concat_ws('|',data_type,udt_name,character_maximum_length,numeric_precision,numeric_scale,is_nullable,column_default,is_identity,identity_generation,generation_expression)) h
        from information_schema.columns where table_schema='public'),
tab as (select 'tabela' cat, c.relname nome, md5(concat_ws('|',c.relkind,c.relrowsecurity,c.relforcerowsecurity,c.relreplident)) h
        from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p','v','m','f')),
con as (select 'constraint' cat, conrelid::regclass||'.'||conname nome, md5(pg_get_constraintdef(oid)) h
        from pg_constraint where connamespace='public'::regnamespace),
idx as (select 'indice' cat, indexname nome, md5(indexdef) h from pg_indexes where schemaname='public'),
seq as (select 'sequencia' cat, sequencename nome, md5(concat_ws('|',data_type,start_value,min_value,max_value,increment_by,cycle,cache_size)) h
        from pg_sequences where schemaname='public'),
vw  as (select 'view' cat, viewname nome, md5(definition) h from pg_views where schemaname='public'),
fn  as (select 'funcao' cat, p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' nome,
               md5(regexp_replace(pg_get_functiondef(p.oid),'\s+',' ','g')||'|'||coalesce(array_to_string(p.proconfig,','),'')||'|'||p.prosecdef::text) h
        from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind in ('f','p')),
tg  as (select 'trigger' cat, tgrelid::regclass||'.'||tgname nome, md5(pg_get_triggerdef(oid)||'|'||tgenabled::text) h
        from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace)),
pol as (select 'politica' cat, tablename||'.'||policyname nome, md5(concat_ws('|',permissive,array_to_string(roles,','),cmd,qual,with_check)) h
        from pg_policies where schemaname='public'),
gtb as (select 'grant_tabela' cat, table_name||':'||grantee nome, md5(string_agg(privilege_type,',' order by privilege_type)) h
        from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated','service_role','public','PUBLIC') group by table_name, grantee),
gcl as (select 'grant_coluna' cat, table_name||'.'||column_name||':'||grantee nome, md5(string_agg(privilege_type,',' order by privilege_type)) h
        from information_schema.column_privileges where table_schema='public' and grantee in ('anon','authenticated')
          and (table_name, grantee) not in (select table_name, grantee from information_schema.role_table_grants where table_schema='public' and privilege_type='SELECT')
        group by table_name, column_name, grantee),
gfn as (select 'grant_funcao' cat, p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' nome,
               md5(concat_ws('|', has_function_privilege('anon',p.oid,'execute'), has_function_privilege('authenticated',p.oid,'execute'), has_function_privilege('service_role',p.oid,'execute'))) h
        from pg_proc p where p.pronamespace='public'::regnamespace),
ext as (select 'extensao' cat, extname nome, md5(extversion||'|'||extnamespace::regnamespace::text) h from pg_extension),
pub as (select 'realtime' cat, pubname||'.'||schemaname||'.'||tablename nome, md5('x') h from pg_publication_tables),
bkt as (select 'storage_bucket' cat, id nome, md5(concat_ws('|',public,file_size_limit,array_to_string(allowed_mime_types,','))) h from storage.buckets),
spo as (select 'storage_politica' cat, policyname nome, md5(concat_ws('|',cmd,array_to_string(roles,','),qual,with_check)) h from pg_policies where schemaname='storage')
select cat, nome, h from (select * from col union all select * from tab union all select * from con union all select * from idx union all select * from seq
 union all select * from vw union all select * from fn union all select * from tg union all select * from pol union all select * from gtb union all select * from gcl
 union all select * from gfn union all select * from ext union all select * from pub union all select * from bkt union all select * from spo) t
order by cat, nome;
