-- Portas que não podem existir no banco. Só leitura; cada linha devolvida REPROVA. Serve para a réplica do CI, a homologação e o principal.
-- Existe porque teste_seguranca/teste_adversarial reaplicam a proposta de 21/12/2026 e, por isso, não enxergam um buraco aberto DEPOIS dela.
select 'regra aberta ao visitante sem login: '||tablename||'/'||policyname as problema from pg_policies where schemaname='public' and roles && array['anon','public']::name[]
union all select 'tabela sem proteção por linha: '||relname from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p') and not relrowsecurity
union all select 'visitante sem login executa função com poder de dono: '||proname from pg_proc where pronamespace='public'::regnamespace and prosecdef and prorettype<>'trigger'::regtype and proname not in ('guardian_saude','ss_entrega') and has_function_privilege('anon', oid, 'execute')
union all select 'segredo do PIN legível pela API: '||column_name from information_schema.column_privileges where table_schema='public' and table_name='pessoas_pin' and grantee in ('authenticated','anon','PUBLIC') and column_name in ('sal','hash')
union all select 'função com poder de dono sem search_path fixo: '||proname from pg_proc where pronamespace='public'::regnamespace and prosecdef and not coalesce(array_to_string(proconfig,',') like '%search_path=%', false)
order by 1;
