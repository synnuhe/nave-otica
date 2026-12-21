-- =====================================================================================================
-- NAVE · PROPOSTA DE MIGRAÇÃO — Fase 2 da auditoria (20/12/2026) — NÃO APLICADA NO BANCO REAL
-- Substitui a PROPOSTA_20261221_auditoria_endurecimento.sql (o conteúdo dela está incluído aqui, revisado).
-- Testada só no banco isolado (réplica da estrutura, sem dados): testes/banco/ (ver testes/banco/LEIA.md).
-- Ordem obrigatória de implantação: 1) publicar o app/Gestão desta branch (funcionam com o banco antigo e com o novo);
-- 2) aplicar este arquivo; 3) conferir; se der problema, rodar PROPOSTA_20261221_seguranca_sessoes_DESFAZER.sql.
-- Não apaga dados. Não muda nenhum PIN nem a conta de login da loja.
-- =====================================================================================================
begin;

-- ---------------------------------------------------------------- 1. Perfis (quem é gerência)
-- Regra já existente no banco (_ger_pin_ok): gerência = 'pai' (Synnuhê) e 'mae' (Rubia). As demais pessoas com PIN são funcionárias.
create table if not exists public.nave_perfis (
  quem text primary key, perfil text not null check (perfil in ('funcionaria','gerencia')),
  ativo boolean not null default true, atualizado_em timestamptz not null default now());
alter table public.nave_perfis enable row level security;          -- sem política: só as funções do servidor leem
revoke all on public.nave_perfis from anon, authenticated;
insert into public.nave_perfis(quem, perfil)
  select id, case when id in ('pai','mae') then 'gerencia' else 'funcionaria' end from public.pessoas_pin
  on conflict (quem) do nothing;
-- pessoa que ganhar PIN depois entra como funcionária (gerência só por decisão explícita, direto na tabela nave_perfis)
create or replace function public.tg_pessoas_pin_perfil() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.nave_perfis(quem, perfil) values (new.id, 'funcionaria') on conflict (quem) do nothing; return new; end $$;
drop trigger if exists pessoas_pin_perfil_tg on public.pessoas_pin;
create trigger pessoas_pin_perfil_tg after insert on public.pessoas_pin for each row execute function public.tg_pessoas_pin_perfil();

-- ---------------------------------------------------------------- 2. Sessões individuais e tentativas de PIN
create table if not exists public.nave_sessoes (
  token_hash text primary key, quem text not null references public.nave_perfis(quem), perfil text not null,
  aparelho text, criado_em timestamptz not null default now(), expira_em timestamptz not null, revogada_em timestamptz);
create index if not exists nave_sessoes_quem on public.nave_sessoes(quem);
create index if not exists nave_sessoes_aparelho on public.nave_sessoes(aparelho) where revogada_em is null;
alter table public.nave_sessoes enable row level security; revoke all on public.nave_sessoes from anon, authenticated;

create table if not exists public.pin_tentativas (
  id bigint generated always as identity primary key, quem text, aparelho text, ok boolean not null, em timestamptz not null default now());
alter table public.pin_tentativas add column if not exists tipo text not null default 'pin';   -- 'pin' (conferência) ou 'troca' (trocar_pin)
create index if not exists pin_tentativas_em on public.pin_tentativas(em);
alter table public.pin_tentativas enable row level security; revoke all on public.pin_tentativas from anon, authenticated;

-- cabeçalho da requisição (o app manda x-nave-sessao e x-nave-aparelho)
create or replace function public._cabecalho(p text) returns text language sql stable set search_path = '' as $$
  select nullif(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> p, '') $$;
revoke all on function public._cabecalho(text) from public, anon, authenticated;

-- sessão válida desta requisição (token só existe como sha256 no banco)
create or replace function public._sessao() returns table(quem text, perfil text) language sql stable security definer set search_path = '' as $$
  select s.quem, s.perfil from public.nave_sessoes s join public.nave_perfis p on p.quem = s.quem
   where s.token_hash = encode(extensions.digest(coalesce(public._cabecalho('x-nave-sessao'), ''), 'sha256'), 'hex')
     and public._cabecalho('x-nave-sessao') is not null and s.revogada_em is null and s.expira_em > now()
     and p.ativo and p.perfil = s.perfil
     /* fase 3: a sessão só vale com o mesmo id de aparelho em que foi criada (token copiado para outro aparelho não vale sozinho) */
     and (s.aparelho is null or s.aparelho = public._cabecalho('x-nave-aparelho')) $$;
revoke all on function public._sessao() from public, anon, authenticated;
create or replace function public.sessao_quem() returns text language sql stable security definer set search_path = '' as $$ select quem from public._sessao() where public.tem_acesso() $$;
create or replace function public.eh_gerencia() returns boolean language sql stable security definer set search_path = '' as $$
  select public.tem_acesso() and coalesce((select perfil = 'gerencia' from public._sessao()), false) $$;
revoke all on function public.sessao_quem() from public, anon; grant execute on function public.sessao_quem() to authenticated;
revoke all on function public.eh_gerencia() from public, anon; grant execute on function public.eh_gerencia() to authenticated;

-- limite de tentativas: 5 erros em 15 min por pessoa ou por aparelho, ou 40 erros na loja toda → bloqueia por 15 min.
-- Revisão independente (21/12/2026): mais limites por dia — 100 erros na loja em 24 h bloqueiam tudo, e 10 erros em 24 h no PIN de
-- uma pessoa da gerência bloqueiam aquele PIN (o "Entrar com PIN" sem nome e o id do aparelho vêm do aparelho e podem ser trocados).
create or replace function public._pin_bloqueado(p_quem text, p_aparelho text) returns boolean language sql stable security definer set search_path = '' as $$
  select (p_quem is not null and (select count(*) from public.pin_tentativas where not ok and quem = p_quem and em > now() - interval '15 minutes') >= 5)
      or (p_aparelho is not null and (select count(*) from public.pin_tentativas where not ok and aparelho = p_aparelho and em > now() - interval '15 minutes') >= 5)
      /* revisão final (21/12/2026): os limites da loja toda valem só para "Entrar com PIN" sem nome (p_quem nulo), contando só esses erros.
         Antes, qualquer pessoa errando 40 vezes travava o PIN CERTO de todo mundo, inclusive da gerência e das funções com PIN. */
      or (p_quem is null and (select count(*) from public.pin_tentativas where not ok and quem is null and em > now() - interval '15 minutes') >= 15)
      or (p_quem is null and (select count(*) from public.pin_tentativas where not ok and quem is null and em > now() - interval '24 hours') >= 30)
      or (p_quem is not null and exists (select 1 from public.nave_perfis where quem = p_quem and perfil = 'gerencia')
          and (select count(*) from public.pin_tentativas where not ok and quem = p_quem and em > now() - interval '24 hours') >= 10)
      /* fase 3: teto diário para qualquer pessoa (o verificador sem internet guarda só 8 bits do PIN; ver venda.src.html) */
      or (p_quem is not null and (select count(*) from public.pin_tentativas where not ok and quem = p_quem and em > now() - interval '24 hours') >= 20) $$;
create or replace function public._pin_confere(p_quem text, p_pin text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pessoas_pin r join public.nave_perfis p on p.quem = r.id
    where r.id = p_quem and p.ativo and coalesce(p_pin, '') ~ '^[0-9]{4}$'
      and encode(extensions.digest(r.sal || ':' || p_pin, 'sha256'), 'hex') = r.hash) $$;
revoke all on function public._pin_bloqueado(text, text) from public, anon, authenticated;
revoke all on function public._pin_confere(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- 3. Entrar / sair com PIN (o servidor decide)
-- p_quem nulo = "Entrar com PIN" do app (o PIN é único por pessoa: trocar_pin recusa PIN repetido)
create or replace function public.pin_entrar(p_pin text, p_quem text default null, p_aparelho text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_quem text; v_perfil text; n int; tok text; ap text := left(coalesce(p_aparelho, public._cabecalho('x-nave-aparelho')), 60); exp timestamptz;
begin
  if not public.tem_acesso() then return jsonb_build_object('erro', 'sem_acesso'); end if;
  if ap is null or length(ap) < 4 then return jsonb_build_object('erro', 'aparelho'); end if;   /* revisão final: sessão sempre presa a um aparelho */
  if public._pin_bloqueado(p_quem, ap) then return jsonb_build_object('erro', 'bloqueado'); end if;
  if p_quem is not null then
    if public._pin_confere(p_quem, p_pin) then v_quem := p_quem; end if;
  else
    select count(*), min(r.id) into n, v_quem from public.pessoas_pin r join public.nave_perfis p on p.quem = r.id
     where p.ativo and coalesce(p_pin, '') ~ '^[0-9]{4}$' and encode(extensions.digest(r.sal || ':' || p_pin, 'sha256'), 'hex') = r.hash;
    if n > 1 then v_quem := null; insert into public.pin_tentativas(quem, aparelho, ok) values (null, ap, false); return jsonb_build_object('erro', 'repetido'); end if;
  end if;
  if v_quem is null then
    insert into public.pin_tentativas(quem, aparelho, ok) values (p_quem, ap, false);
    perform pg_sleep(0.3); return jsonb_build_object('erro', 'pin');
  end if;
  select perfil into v_perfil from public.nave_perfis where quem = v_quem;
  insert into public.pin_tentativas(quem, aparelho, ok) values (v_quem, ap, true);
  /* (revisão 21/12/2026) não derruba mais sessões "do mesmo aparelho": o id do aparelho vem do aparelho e podia ser usado para derrubar o de outra pessoa.
     O app chama pin_sair ao trocar de pessoa. */
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  exp := now() + case when v_perfil = 'gerencia' then interval '12 hours' else interval '7 days' end;
  insert into public.nave_sessoes(token_hash, quem, perfil, aparelho, expira_em) values (encode(extensions.digest(tok, 'sha256'), 'hex'), v_quem, v_perfil, ap, exp);
  perform set_config('nave.quem_ok', v_quem, true);
  insert into public.eventos(acao, quem, aparelho, detalhes) values ('pin_entrou', v_quem, ap, jsonb_build_object('perfil', v_perfil));
  return jsonb_build_object('ok', true, 'token', tok, 'quem', v_quem, 'perfil', v_perfil, 'expira_em', exp);
end $$;
revoke all on function public.pin_entrar(text, text, text) from public, anon; grant execute on function public.pin_entrar(text, text, text) to authenticated;

-- conferir o PIN de uma pessoa SEM criar sessão (confirmação de uma colega no aparelho de outra: troca de almoço, passar venda…)
create or replace function public.pin_conferir(p_pin text, p_quem text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare ap text := left(public._cabecalho('x-nave-aparelho'), 60); v_perfil text;
begin
  if not public.tem_acesso() then return jsonb_build_object('erro', 'sem_acesso'); end if;
  if p_quem is null then return jsonb_build_object('erro', 'quem'); end if;
  if public._pin_bloqueado(p_quem, ap) then return jsonb_build_object('erro', 'bloqueado'); end if;
  if not public._pin_confere(p_quem, p_pin) then
    insert into public.pin_tentativas(quem, aparelho, ok) values (p_quem, ap, false); perform pg_sleep(0.3); return jsonb_build_object('erro', 'pin'); end if;
  insert into public.pin_tentativas(quem, aparelho, ok) values (p_quem, ap, true);
  select perfil into v_perfil from public.nave_perfis where quem = p_quem;
  return jsonb_build_object('ok', true, 'quem', p_quem, 'perfil', v_perfil);
end $$;
revoke all on function public.pin_conferir(text, text) from public, anon; grant execute on function public.pin_conferir(text, text) to authenticated;

create or replace function public.pin_sair() returns boolean language sql volatile security definer set search_path = '' as $$
  update public.nave_sessoes set revogada_em = now()
   where token_hash = encode(extensions.digest(coalesce(public._cabecalho('x-nave-sessao'), ''), 'sha256'), 'hex') and revogada_em is null
     and (aparelho is null or aparelho = public._cabecalho('x-nave-aparelho'))   /* fase 3: só o aparelho dono da sessão a encerra */
  returning true $$;
revoke all on function public.pin_sair() from public, anon; grant execute on function public.pin_sair() to authenticated;

-- quem tem PIN cadastrado (sem sal/hash) — substitui a leitura direta de pessoas_pin
create or replace function public.pins_cadastrados() returns table(id text, atualizado_em timestamptz) language sql stable security definer set search_path = '' as $$
  select r.id, r.atualizado_em from public.pessoas_pin r where public.tem_acesso() $$;
revoke all on function public.pins_cadastrados() from public, anon; grant execute on function public.pins_cadastrados() to authenticated;

-- ---------------------------------------------------------------- 4. As conferências de PIN que as funções já usam passam a:
-- aceitar a sessão do servidor (sem precisar mandar o PIN), contar tentativas, bloquear e marcar quem foi validado (para a auditoria)
create or replace function public._pessoa_pin_ok(p_por text, p_pin text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare ap text := public._cabecalho('x-nave-aparelho');
begin
  if exists (select 1 from public._sessao() s where s.quem = p_por) then perform set_config('nave.quem_ok', p_por, true); return true; end if;
  if public._pin_bloqueado(p_por, ap) then return false; end if;
  if public._pin_confere(p_por, p_pin) then
    insert into public.pin_tentativas(quem, aparelho, ok) values (p_por, ap, true); perform set_config('nave.quem_ok', p_por, true); return true; end if;
  insert into public.pin_tentativas(quem, aparelho, ok) values (p_por, ap, false); perform pg_sleep(0.3); return false;
end $$;
create or replace function public._ger_pin_ok(p_por text, p_pin text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.nave_perfis where quem = p_por and perfil = 'gerencia' and ativo) then return false; end if;
  return public._pessoa_pin_ok(p_por, p_pin);
end $$;
revoke all on function public._pessoa_pin_ok(text, text) from public, anon, authenticated;
revoke all on function public._ger_pin_ok(text, text) from public, anon, authenticated;

-- trocar_pin: mesmo conteúdo de antes + limite de tentativas + derruba as sessões abertas da pessoa
create or replace function public.trocar_pin(p_id text, p_antigo text, p_novo text) returns text language plpgsql security definer set search_path = 'public', 'extensions' as $$
declare r record; o record; novo_sal text; ap text := public._cabecalho('x-nave-aparelho');
begin
  if not public.tem_acesso() then return 'sem_acesso'; end if;
  select * into r from public.pessoas_pin where id = p_id;
  if not found then return 'quem'; end if;
  if public._pin_bloqueado(p_id, ap) then return 'bloqueado'; end if;
  /* revisão 21/12/2026: com o PIN atual certo, trocar_pin servia de "oráculo" (dizia "repetido" quando o palpite era o PIN de outra pessoa,
     sem limite). Agora: no máximo 3 trocas tentadas por pessoa e 10 na loja por dia, e "repetido" conta como tentativa errada. */
  if (select count(*) from public.pin_tentativas where tipo = 'troca' and quem = p_id and em > now() - interval '24 hours') >= 3
     or (select count(*) from public.pin_tentativas where tipo = 'troca' and em > now() - interval '24 hours') >= 10 then return 'limite'; end if;
  if encode(digest(r.sal || ':' || coalesce(p_antigo,''), 'sha256'), 'hex') <> r.hash then
    insert into public.pin_tentativas(quem, aparelho, ok) values (p_id, ap, false);
    perform pg_sleep(0.6);
    insert into public.eventos(acao, quem, detalhes) values ('pin_troca_negada', p_id, '{}'::jsonb);
    return 'antigo_errado';
  end if;
  insert into public.pin_tentativas(quem, aparelho, ok, tipo) values (p_id, ap, true, 'troca');
  if p_novo !~ '^[0-9]{4}$' or p_novo ~ '^(.)\1{3}$' or p_novo in ('1234','2345','3456','4567','5678','6789','0123','9876','8765','7654','6543','5432','4321','3210') then
    return 'fraco';
  end if;
  if p_novo = p_antigo then return 'igual'; end if;
  for o in select * from public.pessoas_pin where id <> p_id loop
    if encode(digest(o.sal || ':' || p_novo, 'sha256'), 'hex') = o.hash then
      insert into public.pin_tentativas(quem, aparelho, ok) values (p_id, ap, false); return 'repetido'; end if;
  end loop;
  novo_sal := encode(gen_random_bytes(8), 'hex');
  update public.pessoas_pin set sal = novo_sal, hash = encode(digest(novo_sal || ':' || p_novo, 'sha256'), 'hex'), atualizado_em = now() where id = p_id;
  update public.nave_sessoes set revogada_em = now() where quem = p_id and revogada_em is null;
  perform set_config('nave.quem_ok', p_id, true);
  insert into public.eventos(acao, quem, detalhes) values ('pin_trocado', p_id, '{}'::jsonb);
  return 'ok';
end $$;

-- salvar_meta e salvar_preco_atacado conferiam o PIN por conta própria (sem limite de tentativas e sem aceitar sessão).
-- Troca só essa conferência pela _ger_pin_ok; o resto da função fica igual. Se o texto no banco não for o auditado, a migração PARA.
do $pin$
declare n text; d text; d2 text;
begin
  foreach n in array array['salvar_meta', 'salvar_preco_atacado'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = n;
    if d is null then raise exception 'função % não existe', n; end if;
    if position('_ger_pin_ok(p_por, p_pin)' in d) > 0 then continue; end if;  /* já trocada */
    d2 := replace(d, E'select * into r from public.pessoas_pin where id = p_por;\n  if not found or encode(digest(r.sal || '':'' || coalesce(p_pin,''''), ''sha256''), ''hex'') <> r.hash then perform pg_sleep(0.6); return ''pin''; end if;',
                     'if not public._ger_pin_ok(p_por, p_pin) then return ''pin''; end if;');
    if d2 = d then raise exception 'função % mudou desde a auditoria: conferir antes de aplicar', n; end if;
    execute d2;
  end loop;
end $pin$;

-- ---------------------------------------------------------------- 5. SEG-01: os resumos (sal/hash) dos PINs não saem mais do servidor
drop policy if exists ler on public.pessoas_pin;
revoke all on public.pessoas_pin from anon, authenticated;
drop policy if exists ler_sem_segredo on public.pessoas_pin;
create policy ler_sem_segredo on public.pessoas_pin for select to authenticated using ((select public.tem_acesso()));
grant select (id, atualizado_em) on public.pessoas_pin to authenticated;   -- coluna sal/hash: "permission denied"

-- ---------------------------------------------------------------- 6. SEG-02: telas da gerência exigem sessão de gerência no servidor
-- Cada função abaixo é renomeada para _sg_<nome> (sem acesso pela API) e ganha, no nome original, uma "porta"
-- com a mesma assinatura que só deixa passar sessão de gerência. Lista conferida no código (o que o modo Equipe da Gestão
-- e o app usam continua só com o login da loja: ges_clientes, ges_clientes_lista, ges_receitas_periodo, ges_estoque, ss_*).
do $porta$
declare nomes text[] := array['ges_atividade','ges_caixa','ges_comissoes','ges_comissoes_detalhe','ges_corrida','ges_dia','ges_fin',
  'ges_fin_precos','ges_financeiro','ges_fornecedores','ges_mes','ges_painel','ges_patrimonio','ges_sede','ges_triagem','ges_vendas','ia_responder_chefe'];
  f record; chamada text; ret text; corpo text;
begin
  for f in select p.oid, p.proname, pg_get_function_arguments(p.oid) args, pg_get_function_identity_arguments(p.oid) ident,
                  pg_get_function_result(p.oid) res, p.provolatile, p.proargnames, p.pronargs, p.proretset
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = any(nomes) loop
    if exists (select 1 from pg_proc p2 join pg_namespace n2 on n2.oid = p2.pronamespace where n2.nspname = 'public' and p2.proname = '_sg_' || f.proname) then
      raise notice 'já protegida: %', f.proname; continue; end if;
    select coalesce(string_agg(format('%1$I => %1$I', f.proargnames[i]), ', ' order by i), '') into chamada from generate_series(1, f.pronargs) i;
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ident, '_sg_' || f.proname);
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated', '_sg_' || f.proname, f.ident);
    ret := f.res;
    corpo := case when ret = 'void' then format('perform public.%I(%s);', '_sg_' || f.proname, chamada)
                  when f.proretset then format('return query select * from public.%I(%s);', '_sg_' || f.proname, chamada)
                  else format('return public.%I(%s);', '_sg_' || f.proname, chamada) end;
    execute format($f$create function public.%I(%s) returns %s language plpgsql %s security definer set search_path = '' as $g$
      begin
        if not public.eh_gerencia() then raise exception using errcode = '42501', message = 'so_gerencia', hint = 'Entre com o PIN da gerência (sessão do servidor).'; end if;
        %s
      end $g$$f$, f.proname, f.args, ret, case f.provolatile when 's' then 'stable' when 'i' then 'stable' else 'volatile' end, corpo);
    execute format('revoke all on function public.%I(%s) from public, anon', f.proname, f.ident);
    execute format('grant execute on function public.%I(%s) to authenticated', f.proname, f.ident);
  end loop;
end $porta$;

-- dados da gerência guardados em tabelas abertas a qualquer aparelho logado
drop policy if exists ler on public.nave_config;
create policy ler on public.nave_config for select to authenticated using ((select public.tem_acesso()) and (
  chave in ('inicio_oficial','atacado_tabela','atacado_precos','comissoes','fiscal','metas','ss_painel','ia') or (select public.eh_gerencia())));
-- conversas e perfis da IA: cada funcionária vê as suas; a gerência vê todas (gravar continua igual, para não perder conversa)
drop policy if exists ler on public.ia_conversas;
create policy ler on public.ia_conversas for select to authenticated using ((select public.tem_acesso()) and ((select public.eh_gerencia()) or quem = (select public.sessao_quem())));
drop policy if exists ler on public.ia_perfil;
create policy ler on public.ia_perfil for select to authenticated using ((select public.tem_acesso()) and ((select public.eh_gerencia()) or quem = (select public.sessao_quem())));
-- Manual do Synnuhê e orientações: só a gerência muda (hoje qualquer aparelho podia mudar)
drop policy if exists mudar on public.ia_conhecimento;
create policy mudar on public.ia_conhecimento for update to authenticated using ((select public.eh_gerencia())) with check ((select public.eh_gerencia()));
drop policy if exists gravar on public.ia_conhecimento;
create policy gravar on public.ia_conhecimento for insert to authenticated with check ((select public.eh_gerencia()));
drop policy if exists gravar on public.ia_orientacoes; drop policy if exists mudar on public.ia_orientacoes; drop policy if exists apagar on public.ia_orientacoes;
create policy gravar on public.ia_orientacoes for insert to authenticated with check ((select public.eh_gerencia()));
drop policy if exists mudar on public.ia_orientacoes;
create policy mudar on public.ia_orientacoes for update to authenticated using ((select public.eh_gerencia())) with check ((select public.eh_gerencia()));
drop policy if exists apagar on public.ia_orientacoes;
create policy apagar on public.ia_orientacoes for delete to authenticated using ((select public.eh_gerencia()));
drop policy if exists ia_pareceres_tudo on public.ia_pareceres;
drop policy if exists ia_pareceres_ler on public.ia_pareceres;
create policy ia_pareceres_ler on public.ia_pareceres for select to authenticated using ((select public.tem_acesso()));
drop policy if exists ia_pareceres_gravar on public.ia_pareceres;
create policy ia_pareceres_gravar on public.ia_pareceres for insert to authenticated with check ((select public.eh_gerencia()));

-- revisão independente (21/12/2026): as funções ges_* ficaram fechadas, mas os mesmos dados saíam direto das tabelas.
-- Histórico do SS Ótica (vendas, pagamentos, notas de compra, custo, OS, receitas): só gerência pela API. O app e a Gestão leem
-- esses dados pelas funções ss_*/ges_* (conferido no código: nenhum GET direto nessas tabelas), que continuam funcionando.
do $ss$
declare t text;
begin
  foreach t in array array['ss_vendas','ss_vendas_itens','ss_vendas_pagamentos','ss_notas_compra','ss_notas_compra_itens','ss_produtos','ss_os','ss_receitas','ss_clientes','ss_bruto','ss_arquivos','ss_importacoes'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_ler', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.eh_gerencia()))', t || '_ler', t);
  end loop;
end $ss$;
-- registro de eventos: tem valores da gerência (patrimônio, caixa, comissões); só a gerência lê. Gravar continua igual.
drop policy if exists ler on public.eventos;
create policy ler on public.eventos for select to authenticated using ((select public.eh_gerencia()));
-- resposta do chefe: só a gerência responde (o app e a Gestão respondem com PATCH, sempre na área da gerência)
drop policy if exists mudar on public.ia_perguntas_chefe;
create policy mudar on public.ia_perguntas_chefe for update to authenticated using ((select public.eh_gerencia())) with check ((select public.eh_gerencia()));

-- fase 3: com sessão, cada pessoa só grava em nome dela nas tabelas da IA (a gerência pode gravar para a equipe).
-- Sem sessão (entrou sem internet) só grava conversa/pergunta/lembrete que NÃO seja em nome da gerência (revisão final:
-- antes, omitir o cabeçalho liberava gravar em nome de qualquer um). Mudar lembrete, perfil e pedir troca exigem sessão.
drop policy if exists mudar on public.ia_lembretes;
create policy mudar on public.ia_lembretes for update to authenticated using ((select public.tem_acesso()) and (quem = (select public.sessao_quem()) or (select public.eh_gerencia())))
  with check ((select public.tem_acesso()) and (quem = (select public.sessao_quem()) or (select public.eh_gerencia())));
drop policy if exists gravar on public.ia_conversas;
create policy gravar on public.ia_conversas for insert to authenticated with check ((select public.tem_acesso())
  and (quem = (select public.sessao_quem()) or (select public.eh_gerencia()) or ((select public.sessao_quem()) is null and quem not in (select np.quem from public.nave_perfis np where np.perfil = 'gerencia'))));
drop policy if exists gravar on public.ia_perguntas_chefe;
create policy gravar on public.ia_perguntas_chefe for insert to authenticated with check ((select public.tem_acesso())
  and (quem = (select public.sessao_quem()) or (select public.eh_gerencia()) or ((select public.sessao_quem()) is null and quem not in (select np.quem from public.nave_perfis np where np.perfil = 'gerencia'))));
drop policy if exists gravar on public.ia_lembretes;
create policy gravar on public.ia_lembretes for insert to authenticated with check ((select public.tem_acesso())
  and (quem = (select public.sessao_quem()) or (select public.eh_gerencia()) or ((select public.sessao_quem()) is null and quem not in (select np.quem from public.nave_perfis np where np.perfil = 'gerencia'))));

-- fase 3: a "memória" da IA de cada funcionária só é mudada por ela mesma (com sessão) ou pela gerência
drop policy if exists mudar on public.ia_perfil;
create policy mudar on public.ia_perfil for update to authenticated using ((select public.tem_acesso())
  and (quem = (select public.sessao_quem()) or (select public.eh_gerencia())))
  with check ((select public.tem_acesso()) and (quem = (select public.sessao_quem()) or (select public.eh_gerencia())));
drop policy if exists gravar on public.ia_perfil;
create policy gravar on public.ia_perfil for insert to authenticated with check ((select public.tem_acesso())
  and (quem = (select public.sessao_quem()) or (select public.eh_gerencia())));

-- ---------------------------------------------------------------- 7. SEG-04: escala (revisada)
drop policy if exists escala_folga_acesso on public.escala_folga;
drop policy if exists escala_folga_ler on public.escala_folga;
create policy escala_folga_ler on public.escala_folga for select to authenticated using ((select public.tem_acesso()));
drop policy if exists escala_almoco_acesso on public.escala_almoco;
drop policy if exists escala_almoco_ler on public.escala_almoco;
create policy escala_almoco_ler on public.escala_almoco for select to authenticated using ((select public.tem_acesso()));
drop policy if exists escala_trocas_acesso on public.escala_trocas;
drop policy if exists escala_trocas_ler on public.escala_trocas;
create policy escala_trocas_ler on public.escala_trocas for select to authenticated using ((select public.tem_acesso()));
-- pedido de troca: só como "pendente" (a gerência decide por escala_decidir, com PIN). Troca de almoço do dia já nasce "feita" (regra de 16/12/2026).
-- Com sessão, a pessoa só pede em nome dela.
drop policy if exists escala_trocas_pedir on public.escala_trocas;
create policy escala_trocas_pedir on public.escala_trocas for insert to authenticated with check ((select public.tem_acesso())
  and (status = 'pendente' or (tipo = 'almoco' and status = 'feita'))
  and decidido_por is null and decidido_em is null and quem = (select public.sessao_quem()));   /* revisão final: exige sessão */
-- escala_almoco_dia continua aberta: o app grava a troca de almoço do dia direto (venda.src.html).

-- revisão final: "Minhas metas" devolvia as vendas por dia de QUALQUER colega. Agora: a própria (com sessão), a da equipe, ou tudo para a gerência.
do $mm$
begin
  if to_regprocedure('public._sg_minhas_metas(text, text)') is null then
    alter function public.minhas_metas(text, text) rename to _sg_minhas_metas;
    revoke all on function public._sg_minhas_metas(text, text) from public, anon, authenticated;
    create function public.minhas_metas(p_quem text, p_mes text) returns jsonb language plpgsql stable security definer set search_path = '' as $g$
      begin
        if not public.tem_acesso() then return null; end if;
        if p_quem is distinct from 'equipe' and p_quem is distinct from public.sessao_quem() and not public.eh_gerencia() then
          return jsonb_build_object('erro', 'so_a_propria'); end if;
        return public._sg_minhas_metas(p_quem => p_quem, p_mes => p_mes);
      end $g$;
    revoke all on function public.minhas_metas(text, text) from public, anon; grant execute on function public.minhas_metas(text, text) to authenticated;
  end if;
end $mm$;

-- ---------------------------------------------------------------- 8. SEG-05: search_path fixo
alter function public._func_id(text) set search_path = '';
alter function public._litzcam_ref(text, date) set search_path = '';

-- ---------------------------------------------------------------- 9. SEG-03: auditoria sabe quem foi validado pelo servidor
alter table public.eventos add column if not exists quem_verificado boolean not null default false;
alter table public.eventos add column if not exists quem_sessao text;
alter table public.registros add column if not exists por_verificado boolean not null default false;
alter table public.registros add column if not exists versao_base integer;
create or replace function public._quem_validado() returns text language sql stable security definer set search_path = '' as $$
  select coalesce(public.sessao_quem(), nullif(current_setting('nave.quem_ok', true), '')) $$;
revoke all on function public._quem_validado() from public, anon, authenticated;
create or replace function public.tg_eventos_quem() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := public._quem_validado();
begin
  new.quem_sessao := v;
  new.quem_verificado := coalesce(v is not null and (new.quem = v or public._func_id(new.quem) = v), false);
  if new.em is null or new.em > now() + interval '5 minutes' then new.em := now(); end if;
  return new;
end $$;
drop trigger if exists eventos_quem_tg on public.eventos;
create trigger eventos_quem_tg before insert on public.eventos for each row execute function public.tg_eventos_quem();

-- ---------------------------------------------------------------- 10. Concorrência das OS (versão)
-- O app manda versao_base = a versão da OS que ele viu (0 = OS nova). Se o banco já estiver em outra versão,
-- a gravação é recusada com HTTP 409 e nada é sobrescrito. Gravações sem versao_base (Gestão, rotinas) seguem como hoje.
create or replace function public.tg_registros_versao() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text := public._quem_validado(); atual record;
begin
  if new.versao_base is not null then
    if tg_op = 'INSERT' then
      /* upsert do app (INSERT … ON CONFLICT): a conferência tem de ser feita aqui, porque o valor que chega no UPDATE
         já passou por este gatilho. A trava por número de OS faz duas gravações simultâneas da mesma OS esperarem uma pela outra. */
      perform pg_advisory_xact_lock(hashtextextended('nave-os:' || new.os, 0));
      select r.versao, r.atualizado_por, r.atualizado_em into atual from public.registros r where r.os = new.os;
      if found and new.versao_base is distinct from atual.versao then
        raise exception using errcode = 'PT409', message = 'conflito_versao',
          detail = json_build_object('os', new.os, 'versao_atual', atual.versao, 'versao_base', new.versao_base, 'por', atual.atualizado_por, 'em', atual.atualizado_em)::text;
      end if;
    elsif new.versao_base is distinct from old.versao then
      raise exception using errcode = 'PT409', message = 'conflito_versao',
        detail = json_build_object('os', old.os, 'versao_atual', old.versao, 'versao_base', new.versao_base, 'por', old.atualizado_por, 'em', old.atualizado_em)::text;
    end if;
  end if;
  new.versao_base := null;
  new.por_verificado := coalesce(v is not null and (new.atualizado_por = v or public._func_id(new.atualizado_por) = v), false);
  return new;
end $$;
drop trigger if exists registros_a_versao_tg on public.registros;   -- nome começa com "a" para rodar antes do registros_hist_tg
create trigger registros_a_versao_tg before insert or update on public.registros for each row execute function public.tg_registros_versao();

-- fase 3: funções de gatilho não precisam ser chamáveis pela API
revoke all on function public.tg_eventos_quem() from public, anon, authenticated;
revoke all on function public.tg_registros_versao() from public, anon, authenticated;
revoke all on function public.tg_pessoas_pin_perfil() from public, anon, authenticated;

commit;
-- Fora do SQL (painel do Supabase): Authentication › Sign In / Providers › Email › ligar "Prevent use of leaked passwords".
