-- Bateria de homologação dentro do banco (SOMENTE na branch de teste ou na réplica local). Cria o schema zz_homolog,
-- que é apagado no fim. Simula a API: papel authenticated, token do login da loja (sub) e cabeçalhos x-nave-*.
create schema if not exists zz_homolog;
create table if not exists zz_homolog.res(n serial, fase text, ok boolean, msg text);

create or replace function zz_homolog.api(p_sql text, p_usuario uuid default '11111111-1111-1111-1111-111111111111', p_cab jsonb default '{}', p_papel text default 'authenticated')
returns jsonb language plpgsql as $$
declare r jsonb; q text := btrim(p_sql);
begin
  perform set_config('request.jwt.claims', case when p_usuario is null then json_build_object('role',p_papel)::text else json_build_object('sub',p_usuario,'role',p_papel)::text end, true);
  perform set_config('request.jwt.claim.sub', coalesce(p_usuario::text,''), true);
  perform set_config('request.headers', coalesce(p_cab,'{}')::text, true);
  begin
    execute 'set local role ' || p_papel;
    if q ~* '^select' then execute 'select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from (' || q || ') t' into r;
    elsif q ~* 'returning' then execute 'with t as (' || q || ') select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from t' into r;
    else execute q; r := '"feito"'; end if;
    execute 'reset role';
    return jsonb_build_object('ok', r);
  exception when others then
    return jsonb_build_object('erro', sqlerrm, 'code', sqlstate);
  end;
end $$;
-- primeiro valor da primeira linha (atalho)
create or replace function zz_homolog.v(j jsonb) returns jsonb language sql as $$ select (select x.value from jsonb_each(j->'ok'->0) x limit 1) $$;
create or replace function zz_homolog.chk(p_fase text, p_ok boolean, p_msg text) returns void language sql as $$ insert into zz_homolog.res(fase, ok, msg) values (p_fase, coalesce(p_ok,false), p_msg) $$;
create or replace function zz_homolog.cab(tok text, ap text) returns jsonb language sql as $$ select jsonb_build_object('x-nave-sessao', tok, 'x-nave-aparelho', ap) $$;
create or replace function zz_homolog.entra(pin text, quem text default null, ap text default 'ap-h1') returns jsonb language sql as $$
  select coalesce(zz_homolog.v(zz_homolog.api(format('select public.pin_entrar(%L,%L,%L) j', pin, quem, ap))), jsonb_build_object('erro','falhou')) $$;

-- dados fictícios (idempotente)
create or replace function zz_homolog.dados() returns void language plpgsql as $$
begin
  insert into auth.users(id, email, aud, role) values ('11111111-1111-1111-1111-111111111111','loja@teste.invalid','authenticated','authenticated'),
                                                     ('22222222-2222-2222-2222-222222222222','outro@teste.invalid','authenticated','authenticated') on conflict do nothing;
  insert into public.acesso_loja(user_id, nome) values ('11111111-1111-1111-1111-111111111111','Loja (teste)') on conflict do nothing;
  insert into public.pessoas_pin(id, sal, hash) select q, '00ab'||q, encode(extensions.digest('00ab'||q||':'||p, 'sha256'), 'hex')
    from (values ('pai','2580'),('mae','3691'),('juliana','1470'),('glaucia','8520'),('sandi','1111'),('nicole','2222'),('gabriele','3333')) v(q,p) on conflict (id) do update set sal = excluded.sal, hash = excluded.hash;
  insert into public.nave_config(chave, valor) values ('financeiro','{"pro_labore":[3.5,5]}'),('metas','{}') on conflict (chave) do nothing;
  insert into public.ia_conversas(quem, papel, texto) select * from (values ('juliana','user','oi (teste)'),('glaucia','user','olá (teste)')) v
   where not exists (select 1 from public.ia_conversas where texto like '%(teste)');
end $$;

-- ANTES (banco atual)
create or replace function zz_homolog.antes(f text) returns void language plpgsql as $$
declare j jsonb;
begin
  j := zz_homolog.api('select id, sal, hash from public.pessoas_pin order by id');
  perform zz_homolog.chk(f, (select array_agg(x->>'id' order by x->>'id') from jsonb_array_elements(j->'ok') x) = array['gabriele','glaucia','juliana','mae','nicole','pai','sandi'],
    'banco atual: app lê a lista de PINs com exatamente as 7 identidades do cenário de teste');
  perform zz_homolog.chk(f, (select bool_and(x->>'hash' = encode(extensions.digest((x->>'sal')||':'||v.p, 'sha256'), 'hex'))
      from jsonb_array_elements(j->'ok') x join (values ('pai','2580'),('mae','3691'),('juliana','1470'),('glaucia','8520'),('sandi','1111'),('nicole','2222'),('gabriele','3333')) v(q,p) on v.q = x->>'id')
      and jsonb_array_length(j->'ok') = 7, 'todos os resumos de PIN da branch são dos PINs fictícios do teste (nenhum resumo antigo restante)');
  j := zz_homolog.api('select 1 from pg_proc where proname=''pin_entrar''');
  perform zz_homolog.chk(f, jsonb_array_length(j->'ok') = 0, 'banco atual: não existe pin_entrar (o app novo cai no modo antigo)');
  j := zz_homolog.api('select public.tem_acesso() v'); perform zz_homolog.chk(f, zz_homolog.v(j) = 'true', 'login da loja tem acesso (tem_acesso) ' || j::text);
  j := zz_homolog.api('select public.tem_acesso() v', '22222222-2222-2222-2222-222222222222'); perform zz_homolog.chk(f, zz_homolog.v(j) = 'false', 'outra conta não tem acesso');
  j := zz_homolog.api('select public.proxima_os(''OSJU'') v'); perform zz_homolog.chk(f, (zz_homolog.v(j))::text ~ '^\d+$', 'reserva de número de OS funciona: ' || j::text);
  j := zz_homolog.api('insert into public.registros(os,dados,atualizado_por) values (''OSHM0001'',''{"v":"A","total":100}'',''juliana'') returning versao');
  perform zz_homolog.chk(f, zz_homolog.v(j) = '1', 'grava OS nova pela API (versão 1) ' || j::text);
  j := zz_homolog.api('update public.registros set dados=''{"v":"B","total":100}'' where os=''OSHM0001'' returning versao');
  perform zz_homolog.chk(f, zz_homolog.v(j) = '2', 'edita OS (versão 2) ' || j::text);
  perform zz_homolog.chk(f, (select count(*) from public.registros_hist where os='OSHM0001') >= 1, 'histórico da OS guardado em registros_hist');
end $$;

-- DEPOIS (banco com a migração)
create or replace function zz_homolog.depois(f text) returns void language plpgsql as $$
declare j jsonb; tj text; tg text; tj2 text; r jsonb; n int;
begin
  j := zz_homolog.api('select id, sal, hash from public.pessoas_pin'); perform zz_homolog.chk(f, j ? 'erro' and j->>'code' = '42501', 'ler sal/hash dos PINs pela API → negado (' || coalesce(j->>'code','') || ')');
  j := zz_homolog.api('select id, atualizado_em from public.pessoas_pin'); perform zz_homolog.chk(f, (select array_agg(x->>'id' order by x->>'id') from jsonb_array_elements(j->'ok') x) = array['gabriele','glaucia','juliana','mae','nicole','pai','sandi'], 'lista de quem tem PIN (sem segredo) continua, com as 7 identidades esperadas');
  j := zz_homolog.entra('0000'); perform zz_homolog.chk(f, j->>'erro' = 'pin', 'PIN errado recusado pelo servidor');
  j := zz_homolog.entra('1470', null, 'ap-h1'); tj := j->>'token';
  perform zz_homolog.chk(f, j->>'quem' = 'juliana' and j->>'perfil' = 'funcionaria' and length(tj) = 64, 'entrar só com o PIN acha a funcionária e devolve sessão (gen_random_bytes/digest do Supabase)');
  j := zz_homolog.api('select public.sessao_quem() q, public.eh_gerencia() g', p_cab => zz_homolog.cab(tj, 'ap-h1'));
  perform zz_homolog.chk(f, j->'ok'->0->>'q' = 'juliana' and j->'ok'->0->>'g' = 'false', 'cabeçalhos chegam ao banco: sessão = juliana, gerência = não');
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj, 'ap-outro')); perform zz_homolog.chk(f, j->'ok'->0->>'q' is null, 'token copiado para outro id de aparelho não vale');
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj, 'ap-h1'), p_usuario => '22222222-2222-2222-2222-222222222222'); perform zz_homolog.chk(f, j->'ok'->0->>'q' is null, 'token válido com conta fora da loja não vale');
  j := zz_homolog.entra('1470', null, 'ap-h2'); tj2 := j->>'token';
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj, 'ap-h1')); r := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj2, 'ap-h2'));
  perform zz_homolog.chk(f, j->'ok'->0->>'q' = 'juliana' and r->'ok'->0->>'q' = 'juliana', 'mesma funcionária em dois aparelhos ao mesmo tempo: as duas sessões valem');
  j := zz_homolog.entra('2580', 'pai', 'ap-ger'); tg := j->>'token'; perform zz_homolog.chk(f, j->>'perfil' = 'gerencia', 'PIN do Synnuhê dá sessão de gerência');
  j := zz_homolog.api('select public.ges_fin(''2026-12'') v'); perform zz_homolog.chk(f, j->>'erro' ~ 'so_gerencia', 'financeiro sem sessão → negado');
  j := zz_homolog.api('select public.ges_fin(''2026-12'') v', p_cab => zz_homolog.cab(tj, 'ap-h1')); perform zz_homolog.chk(f, j->>'erro' ~ 'so_gerencia', 'financeiro com sessão de funcionária → negado');
  j := zz_homolog.api('select public.ges_fin(''2026-12'') v', p_cab => zz_homolog.cab(tg, 'ap-ger')); perform zz_homolog.chk(f, j ? 'ok', 'financeiro com sessão de gerência → permitido ' || coalesce(j->>'erro',''));
  j := zz_homolog.api('select public.ges_comissoes(2026,12) v', p_cab => zz_homolog.cab(tj, 'ap-h1')); perform zz_homolog.chk(f, j->>'erro' ~ 'so_gerencia', 'comissões com sessão de funcionária → negado');
  j := zz_homolog.api('select public.ges_comissoes(2026,12) v', p_cab => zz_homolog.cab(tg, 'ap-ger')); perform zz_homolog.chk(f, j ? 'ok', 'comissões com sessão de gerência → permitido ' || coalesce(j->>'erro',''));
  j := zz_homolog.api('select public.ges_estoque() v', p_cab => zz_homolog.cab(tj, 'ap-h1')); perform zz_homolog.chk(f, j ? 'ok', 'estoque (com custo) para funcionária → permitido (decisão comercial) ' || coalesce(j->>'erro',''));
  j := zz_homolog.api('select public._sg_ges_fin(''2026-12'') v', p_cab => zz_homolog.cab(tg, 'ap-ger')); perform zz_homolog.chk(f, j->>'code' = '42501', 'função original (_sg_) não é chamável pela API');
  j := zz_homolog.api('select distinct quem from public.ia_conversas', p_cab => zz_homolog.cab(tj, 'ap-h1')); perform zz_homolog.chk(f, j->'ok' = '[{"quem":"juliana"}]', 'IA: funcionária só vê as próprias conversas ' || j::text);
  j := zz_homolog.api('select count(distinct quem) n from public.ia_conversas', p_cab => zz_homolog.cab(tg, 'ap-ger')); perform zz_homolog.chk(f, zz_homolog.v(j) = '2', 'IA: gerência vê as de todas');
  j := zz_homolog.api('select count(*) n from public.ia_conversas'); perform zz_homolog.chk(f, zz_homolog.v(j) = '0', 'IA: sem sessão (como a função antiga ia-gestao) não vê conversas → por isso as funções novas vão antes da migração');
  -- versão das OS (409)
  j := zz_homolog.api('insert into public.registros(os,dados,atualizado_por,versao_base) values (''OSHM0002'',''{"v":"A"}'',''juliana'',null) returning versao', p_cab => zz_homolog.cab(tj, 'ap-h1'));
  perform zz_homolog.chk(f, zz_homolog.v(j) = '1', 'OS nova com sessão grava (versão 1) ' || j::text);
  j := zz_homolog.api('insert into public.registros(os,dados,atualizado_por,versao_base) values (''OSHM0002'',''{"v":"B"}'',''juliana'',1) on conflict (os) do update set dados=excluded.dados, atualizado_por=excluded.atualizado_por, versao_base=excluded.versao_base returning versao', p_cab => zz_homolog.cab(tj, 'ap-h1'));
  perform zz_homolog.chk(f, zz_homolog.v(j) = '2', 'edição com a versão certa grava (versão 2) ' || j::text);
  j := zz_homolog.api('insert into public.registros(os,dados,atualizado_por,versao_base) values (''OSHM0002'',''{"v":"C"}'',''glaucia'',1) on conflict (os) do update set dados=excluded.dados, atualizado_por=excluded.atualizado_por, versao_base=excluded.versao_base returning versao', p_cab => zz_homolog.cab(tj2, 'ap-h2'));
  perform zz_homolog.chk(f, j->>'code' = 'PT409', 'edição com versão velha → conflito PT409 (vira HTTP 409 na API) ' || coalesce(j->>'code',''));
  perform zz_homolog.chk(f, (select dados->>'v' from public.registros where os='OSHM0002') = 'B', 'depois do conflito, a OS continua com a edição válida (nada sobrescrito)');
  perform zz_homolog.chk(f, (select count(*) from public.registros_hist where os='OSHM0002') >= 1, 'histórico da OS preservado');
  perform zz_homolog.chk(f, (select por_verificado from public.registros where os='OSHM0002'), 'autoria verificada quando quem grava é a pessoa da sessão');
  j := zz_homolog.api('insert into public.registros(os,dados,atualizado_por) values (''OSHM0003'',''{"v":"A"}'',''glaucia'') returning por_verificado', p_cab => zz_homolog.cab(tj, 'ap-h1'));
  perform zz_homolog.chk(f, zz_homolog.v(j) = 'false', 'gravar em nome de outra pessoa → marcado como não verificado (sem bloquear)');
  j := zz_homolog.api('insert into public.registros(os,dados,atualizado_por) values (''OSHM0004'',''{"v":"A"}'',''juliana'') returning versao');
  perform zz_homolog.chk(f, zz_homolog.v(j) = '1', 'app antigo (sem versão e sem sessão) ainda consegue gravar OS');
  -- bloqueio e troca
  for n in 1..5 loop perform zz_homolog.entra('99' || lpad(n::text, 2, '0'), 'mae', 'ap-ataque'); end loop;
  j := zz_homolog.entra('3691', 'mae', 'ap-ataque'); perform zz_homolog.chk(f, j->>'erro' = 'bloqueado', '5 PINs errados → bloqueia mesmo com o certo depois');
  perform zz_homolog.api('select public.pin_sair() v', p_cab => zz_homolog.cab(tj, 'ap-outro'));
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj, 'ap-h1')); perform zz_homolog.chk(f, j->'ok'->0->>'q' = 'juliana', 'sair com id de outro aparelho não derruba a sessão');
  perform zz_homolog.api('select public.pin_sair() v', p_cab => zz_homolog.cab(tj, 'ap-h1'));
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj, 'ap-h1')); r := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj2, 'ap-h2'));
  perform zz_homolog.chk(f, j->'ok'->0->>'q' is null and r->'ok'->0->>'q' = 'juliana', 'troca de funcionária: sair encerra só a sessão daquele aparelho');
  j := zz_homolog.entra('8520', null, 'ap-g'); r := zz_homolog.api('select public.trocar_pin(''glaucia'', ''8520'', ''5174'') v');
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(j->>'token', 'ap-g')); perform zz_homolog.chk(f, j->'ok'->0->>'q' is null and zz_homolog.v(r) = '"ok"', 'trocar o PIN derruba as sessões da pessoa ' || r::text);
  update public.pessoas_pin set sal = '00abglaucia', hash = encode(extensions.digest('00abglaucia:8520', 'sha256'), 'hex') where id = 'glaucia';
  update public.nave_sessoes set expira_em = now() - interval '1 second' where token_hash = encode(extensions.digest(tj2, 'sha256'), 'hex');
  j := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(tj2, 'ap-h2')); perform zz_homolog.chk(f, j->'ok'->0->>'q' is null, 'sessão expirada não vale');
  j := zz_homolog.entra('2580', 'pai', 'ap-rev'); update public.nave_perfis set ativo = false where quem = 'pai';
  r := zz_homolog.api('select public.sessao_quem() q', p_cab => zz_homolog.cab(j->>'token', 'ap-rev')); update public.nave_perfis set ativo = true where quem = 'pai';
  perform zz_homolog.chk(f, r->'ok'->0->>'q' is null, 'revogar a pessoa (perfil inativo) derruba a sessão dela');
  j := zz_homolog.api('select public.pin_entrar(''2580'') v', null, '{}', 'anon'); perform zz_homolog.chk(f, j ? 'erro', 'sem login nenhum (anon) → negado');
end $$;

create or replace function zz_homolog.limpa() returns void language plpgsql as $$
begin
  delete from public.registros_hist where os like 'OSHM%'; delete from public.registros where os like 'OSHM%';
  update public.contadores set ultimo = 0 where prefixo like 'OSJU%';
  if to_regclass('public.pin_tentativas') is not null then execute 'delete from public.pin_tentativas'; end if;
  if to_regclass('public.nave_sessoes') is not null then execute 'delete from public.nave_sessoes'; end if;
  update public.pessoas_pin set sal = '00abglaucia', hash = encode(extensions.digest('00abglaucia:8520', 'sha256'), 'hex') where id = 'glaucia';
end $$;
