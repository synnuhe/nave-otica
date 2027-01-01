/* GES-003 + BD-024 (pull requests 20 e 16, consolidados em 01/01/2027): OS sem limite, fotos sob demanda e histórico sem repetição. PROPOSTA — não aplicar no banco principal sem autorização específica do Synnuhê.
   O que faz: o próprio banco calcula, a cada gravação da OS, a situação dela (em aberto, fase, data, busca). As telas passam a pedir
   "todas as pendentes" e a paginar o histórico, em vez de baixar as últimas 500/1.000 OS.
   Não muda nenhum dado das vendas, não cria serviço. Uma tabela nova (registros_fotos) guarda cada foto do histórico uma vez só. Colunas calculadas pelo Postgres: não há como ficarem desatualizadas.
   As funções auxiliares NUNCA dão erro com dado estranho (se dessem, a venda não seria gravada): valor inesperado vira "em aberto" = continua aparecendo.
   As funções de leitura usam a permissão de quem chama (as mesmas regras de acesso da tabela registros). Desfazer: PROPOSTA_20261231_os_sem_limite_DESFAZER.sql */
begin;
set local lock_timeout = '5s';

create or replace function public._os_num(v jsonb) returns numeric language sql immutable parallel safe set search_path to ''
as $$ select case when jsonb_typeof(v) = 'number' then v::numeric else 0 end $$;

create or replace function public._os_lista(v jsonb) returns jsonb language sql immutable parallel safe set search_path to ''
as $$ select case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end $$;

/* data da venda em milissegundos (como o app grava). Sem data válida: 0 */
create or replace function public._os_ms(v jsonb) returns bigint language sql immutable parallel safe set search_path to ''
as $$ select case when n >= 0 and n < 9000000000000000 then trunc(n)::bigint else 0 end from (select public._os_num(v) n) x $$;

/* fase: -1 exemplo · 0 na loja · 1 no laboratório · 2 pronta · 3 entregue · 4 cancelada. Mesma conta do app (função sinc): vale o óculos mais atrasado da OS */
create or replace function public._os_fase(d jsonb) returns smallint language sql immutable parallel safe set search_path to ''
as $$ select case
    when d->'ex' = 'true'::jsonb then -1
    when d->'cancelada' = 'true'::jsonb then 4
    when jsonb_array_length(public._os_lista(d->'fichas')) > 0 and d->'grau' = 'true'::jsonb then
      (select least(3, greatest(0, floor(min(public._os_num(f->'st')))))::int from jsonb_array_elements(d->'fichas') f)
    when d->'grau' = 'true'::jsonb then case when public._os_num(d->'etapa') >= 4 then 3 else 0 end
    else 3 end::smallint $$;

/* em aberto = falta entregar OU falta receber OU tem assistência. Só sai desta conta a cancelada e a que foi entregue E paga */
create or replace function public._os_aberta(d jsonb) returns boolean language sql immutable parallel safe set search_path to ''
as $$ select case when public._os_fase(d) in (-1, 4) then false else
    public._os_fase(d) < 3
    or d->'semPag' is not distinct from 'true'::jsonb
    or public._os_num(d->'total') - (select coalesce(sum(public._os_num(p->'valor')), 0) from jsonb_array_elements(public._os_lista(d->'pags')) p) > 0.01
    or exists (select 1 from jsonb_array_elements(public._os_lista(d->'fichas')) f
               where jsonb_array_length(public._os_lista(f->'ass')) > 0 and public._os_num(f->'ass'->-1->'tEnt') = 0) end is distinct from false $$;

/* nota: 0 venda sem itens fiscais · 1 itens completos · 2 com pendência */
create or replace function public._os_fiscal(d jsonb) returns smallint language sql immutable parallel safe set search_path to ''
as $$ select case when jsonb_typeof(d->'fiscal') is distinct from 'object' then 0
    when jsonb_array_length(public._os_lista(d->'fiscal'->'pend')) > 0 or coalesce(d->'fiscal'->>'alerta', '') <> '' or coalesce(d->'fiscal'->>'erro', '') <> '' then 2
    else 1 end::smallint $$;

create or replace function public._os_limpa(t text) returns text language sql immutable parallel safe set search_path to ''
as $$ select translate(lower(coalesce(t, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñ', 'aaaaaaeeeeiiiiooooouuuucn') $$;

/* texto da busca: número da OS, sub-OS, cliente, telefone e CPF (também só com os números) */
create or replace function public._os_busca(os text, d jsonb) returns text language sql immutable parallel safe set search_path to ''
as $$ select left(public._os_limpa(concat_ws(' ', os,
      (select string_agg(x #>> '{}', ' ') from jsonb_array_elements(public._os_lista(d->'sub')) x),
      d->'cli'->>'nome', d->'cli'->>'tel', regexp_replace(coalesce(d->'cli'->>'tel', ''), '\D', '', 'g'),
      d->'cli'->>'cpf', regexp_replace(coalesce(d->'cli'->>'cpf', ''), '\D', '', 'g'))), 600) $$;

/* ---------- fotos sob demanda ----------
   A foto continua guardada inteira dentro da OS, no mesmo lugar. Muda só o que viaja: as listas e a sincronização usam uma cópia da OS em que cada foto
   vira um código ("idb:h<md5>_<tamanho>", o mesmo que o aparelho calcula). A foto só é baixada quando alguém abre a OS. */
create or replace function public._os_imgs(d jsonb) returns table(ref text, img text) language sql immutable parallel safe set search_path to ''
as $$ select distinct 'idb:h' || md5(x #>> '{}') || '_' || length(x #>> '{}'), x #>> '{}'
  from jsonb_path_query(d, 'strict $.** ? (@.type() == "string" && @ starts with "data:image")') x where length(x #>> '{}') > 2000 $$;

create or replace function public._os_leve(d jsonb) returns jsonb language plpgsql immutable parallel safe set search_path to ''
as $$ declare t text; i record; begin
  t := d::text; if position('"data:image' in t) = 0 then return d; end if;
  for i in select * from public._os_imgs(d) loop t := replace(t, to_jsonb(i.img)::text, to_jsonb(i.ref)::text); end loop;
  return t::jsonb;
exception when others then return d; end $$;

/* o aparelho grava a OS só com os códigos das fotos que o banco já tem; aqui cada código volta a ser a foto, antes de gravar e antes do histórico.
   Código desconhecido fica como está (a venda nunca deixa de ser gravada por causa de foto). */
/* ---------- histórico sem repetição (BD-024) ----------
   Antes: cada gravação deixava a linha certa e mais uma linha falsa (o gatilho BEFORE INSERT do upsert dispara antes de o banco ver que a OS já existe),
   e as duas guardavam todas as fotos de novo. Agora: uma gravação = uma linha, e cada foto fica guardada UMA vez em registros_fotos; a linha leva o código.
   Nada do histórico antigo é alterado ou apagado. os_hist_completa(id) devolve a OS inteira, com as fotos, como era naquela gravação. */
create table if not exists public.registros_fotos (os text not null, ref text not null, img text not null, em timestamptz not null default now(), primary key (os, ref));
alter table public.registros_fotos enable row level security;
revoke all on public.registros_fotos from public, anon, authenticated; grant select on public.registros_fotos to authenticated; grant select, insert on public.registros_fotos to service_role;
drop policy if exists ler on public.registros_fotos; create policy ler on public.registros_fotos for select to authenticated using ((select public.tem_acesso()));

create or replace function public._os_repoe(p_os text, d jsonb) returns jsonb language plpgsql stable security invoker set search_path to ''
as $$ declare t text := d::text; f record; begin
  if d is null or position('"idb:h' in t) = 0 then return d; end if;
  for f in select g.ref, g.img from public.registros_fotos g where g.os = p_os loop t := replace(t, '"' || f.ref || '"', to_jsonb(f.img)::text); end loop;
  return t::jsonb; end $$;
create or replace function public.os_hist_completa(p_id bigint) returns jsonb language sql stable security invoker set search_path to ''
as $$ select public._os_repoe(h.os, h.dados) from public.registros_hist h where h.id = p_id $$;
revoke all on function public._os_repoe(text, jsonb), public.os_hist_completa(bigint) from public, anon; grant execute on function public._os_repoe(text, jsonb), public.os_hist_completa(bigint) to authenticated, service_role;

create or replace function public.tg_registros_fotos() returns trigger language plpgsql security definer set search_path to ''
as $$ declare t text; r text; f text; begin
  t := new.dados::text; if position('"idb:h' in t) = 0 then return new; end if;
  for r in select distinct m[1] from regexp_matches(t, '"(idb:h[0-9a-f]{32}_[0-9]+)"', 'g') m loop
    f := null; select i.img into f from public.registros g, public._os_imgs(g.dados) i where g.os = new.os and i.ref = r limit 1;
    if f is null then select g.img into f from public.registros_fotos g where g.os = new.os and g.ref = r; end if;
    if f is null then select i.img into f from public.registros_hist h, public._os_imgs(h.dados) i where h.os = new.os and i.ref = r order by h.id desc limit 1; end if;
    if f is null then select e.dados->>'u' into f from public.estado e where e.chave = 'foto:' || substr(r, 5) and jsonb_typeof(e.dados->'u') = 'string'; end if;
    if f is not null then t := replace(t, '"' || r || '"', to_jsonb(f)::text); end if;
  end loop;
  new.dados := t::jsonb; return new;
end $$;
revoke all on function public.tg_registros_fotos() from public, anon, authenticated;
/* ordem dos gatilhos de registros: BEFORE a_versao (confere o conflito), b_carimba (sobe a versão), b_fotos (repõe as fotos); AFTER hist (registra o que foi gravado) */
create trigger registros_b_fotos_tg before insert or update on public.registros for each row execute function public.tg_registros_fotos();

create or replace function public.tg_registros_carimba() returns trigger language plpgsql set search_path to '' as $$
begin new.versao := old.versao + 1; new.atualizado_em := now(); return new; end $$;
revoke all on function public.tg_registros_carimba() from public, anon, authenticated;
create trigger registros_b_carimba_tg before update on public.registros for each row execute function public.tg_registros_carimba();

create or replace function public.tg_registros_hist() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare r record; begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  insert into public.registros_fotos(os, ref, img) select r.os, i.ref, i.img from public._os_imgs(r.dados) i on conflict do nothing;
  insert into public.registros_hist(os,dados,versao,operacao,por,aparelho) values (r.os,public._os_leve(r.dados),r.versao,tg_op,r.atualizado_por,r.aparelho);
  return null;
end $$;
drop trigger if exists registros_hist_tg on public.registros;
create trigger registros_hist_tg after insert or update or delete on public.registros for each row execute function public.tg_registros_hist();

/* estado (venda aberta, fila, foto da venda em andamento): do mesmo jeito. A foto entra com o número da OS dela, e não se repete quando a venda é concluída */
create or replace function public.tg_estado_carimba() returns trigger language plpgsql set search_path to '' as $$
begin new.atualizado_em := now(); return new; end $$;
revoke all on function public.tg_estado_carimba() from public, anon, authenticated;
create trigger estado_carimba_tg before insert or update on public.estado for each row execute function public.tg_estado_carimba();
create or replace function public.tg_estado_hist() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare r record; begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  insert into public.registros_fotos(os, ref, img) select coalesce(r.dados->>'os', r.chave), i.ref, i.img from public._os_imgs(r.dados) i on conflict do nothing;
  insert into public.estado_hist(chave,dados,por) values (r.chave,public._os_leve(r.dados),r.atualizado_por);
  return null;
end $$;
drop trigger if exists estado_hist_tg on public.estado;
create trigger estado_hist_tg after insert or update or delete on public.estado for each row execute function public.tg_estado_hist();

/* dinheiro recebido na OS: mesma conta do caixa, guardada pronta */
create or replace function public._os_dinheiro(d jsonb) returns numeric language sql immutable parallel safe set search_path to ''
as $$ select case when coalesce(d->>'ex', 'false') = 'true' then 0 else (select coalesce(sum(public._os_num(p->'valor')), 0) from jsonb_array_elements(public._os_lista(d->'pags')) p where p->>'meio' = 'Dinheiro') end $$;

alter table public.registros
  add column os_leve jsonb generated always as (public._os_leve(dados)) stored,
  add column os_dinheiro numeric generated always as (public._os_dinheiro(dados)) stored,
  add column os_data bigint generated always as (public._os_ms(dados->'data')) stored,
  add column os_fase smallint generated always as (public._os_fase(dados)) stored,
  add column os_aberta boolean generated always as (public._os_aberta(dados)) stored,
  add column os_dona text generated always as (left(dados->>'dona', 40)) stored,
  add column os_fiscal smallint generated always as (public._os_fiscal(dados)) stored,
  add column os_nf boolean generated always as (coalesce(dados->'nf' = 'true'::jsonb, false)) stored,
  add column os_busca text generated always as (public._os_busca(os, dados)) stored;

create index registros_os_abertas_idx on public.registros (os_data desc, os desc) where os_aberta;
create index registros_os_fase_idx on public.registros (os_fase, os_data desc, os desc);
create index registros_os_busca_idx on public.registros (os_data desc, os desc) include (os_fase, os_dona, os_aberta, os_nf, os_fiscal, os_busca);
create index registros_os_dinheiro_idx on public.registros (os_dinheiro) where os_dinheiro <> 0;
create index registros_os_fiscal_idx on public.registros (os_data desc, os desc) where os_fiscal = 2;

/* desde quando está no laboratório: último "enviado ao laboratório" que não foi desfeito; sem isso, a data da venda */
create or replace function public._os_lab_desde(d jsonb) returns bigint language sql immutable parallel safe set search_path to ''
as $$ select coalesce((select public._os_ms(e->0) from jsonb_array_elements(public._os_lista(d->'eventos')) with ordinality x(e, n)
    where jsonb_typeof(e) = 'array' and e->>1 like '%enviado ao laboratório%' and e->>1 not ilike '%desfeit%' order by n desc limit 1), public._os_ms(d->'data')) $$;

/* ---------- leituras ---------- */
/* Início da Gestão: vendas de hoje, laboratório atrasado, prontas, vendas sem pagamento e pendência fiscal. Conta TODAS as OS */
create or replace function public.ges_os_resumo(p_hoje bigint, p_desde bigint default 0) returns jsonb language sql stable security invoker set search_path to ''
as $$
  with ag as (select (extract(epoch from now()) * 1000)::bigint t),
  hj as (select os_dona dona, public._os_num(os_leve->'total') total,
           (select coalesce(sum(public._os_num(p->'valor')), 0) from jsonb_array_elements(public._os_lista(os_leve->'pags')) p) pago
         from public.registros where os_data >= greatest(p_hoje, p_desde) and os_leve->'semPag' is distinct from 'true'::jsonb),
  ab as (select os, os_dona, os_data, os_fase, os_leve, atualizado_em from public.registros where os_aberta),
  lab as (select ab.os, ab.os_dona, ab.os_data, ab.atualizado_em, ab.os_leve->'cli'->>'nome' cli, f.f, f.n, public._os_num(f.f->'st') st, (ag.t - ab.os_data) / 86400000 dias
          from ab, ag, jsonb_array_elements(public._os_lista(ab.os_leve->'fichas')) with ordinality f(f, n) where ab.os_data >= p_desde),
  sp as (select os, os_data, os_leve->'cli'->>'nome' cli from ab where os_leve->'semPag' = 'true'::jsonb and os_leve->'perdida' is distinct from 'true'::jsonb),
  fp as (select os, os_data from public.registros where os_fiscal = 2 and os_fase not in (-1, 4) and os_leve->'semPag' is distinct from 'true'::jsonb)
  select jsonb_build_object(
    'n', (select count(*) from hj), 'vendido', (select coalesce(sum(total), 0) from hj), 'recebido', (select coalesce(sum(pago), 0) from hj),
    'por', (select coalesce(jsonb_object_agg(dona, n), '{}') from (select coalesce(dona, '') dona, count(*) n from hj group by 1) x),
    'atras', (select count(*) from lab where st = 1 and dias > 10), 'prontas', (select count(*) from lab where st = 2),
    'lab', (select coalesce(jsonb_agg(jsonb_build_object('os', coalesce(f->>'sub', os), 'cli', cli, 'prod', f->>'produto', 'lente', case when jsonb_typeof(f->'lente') = 'string' then f->>'lente' end, 'dona', os_dona, 'data', os_data, 'st', st, 'dias', dias)
              order by atualizado_em desc, os, n), '[]') from lab where (st = 1 and dias > 10) or st = 2),
    'sempag_n', (select count(*) from sp), 'sempag', (select coalesce(jsonb_agg(cli order by os_data desc), '[]') from (select * from sp order by os_data desc limit 3) x),
    'fiscal_n', (select count(*) from fp), 'fiscal', (select coalesce(jsonb_agg(os order by os_data desc), '[]') from (select * from fp order by os_data desc limit 3) x),
    'abertas', (select count(*) from ab)) $$;

/* Lista de OS da Gestão: contagem exata por fase + uma página. Cursor = (data, OS) da última linha */
create or replace function public.ges_os_lista(p_fase text default 'todas', p_busca text default '', p_donas text[] default null, p_dona text default null,
  p_de bigint default 0, p_ate bigint default 9000000000000000, p_apos_data bigint default null, p_apos_os text default null, p_limite int default 50)
returns jsonb language plpgsql stable security invoker set search_path to ''
as $$
declare q text := public._os_limpa(btrim(coalesce(p_busca, ''))); lim int := least(greatest(coalesce(p_limite, 50), 1), 200);
  f smallint := case when p_fase in ('0','1','2','3','4') then p_fase::smallint end; c jsonb := null; it jsonb; n_atr bigint; n_pend bigint;
  corte bigint := (extract(epoch from now()) * 1000)::bigint - 11 * 86400000::bigint;
begin
  /* as contagens só vão na primeira página */
  if p_apos_data is null then
    select jsonb_object_agg(x.os_fase, x.n) into c from (select r.os_fase, count(*) n from public.registros r
      where r.os_data >= p_de and r.os_data < p_ate and (p_dona is null or r.os_dona = p_dona)
        and (q = '' or position(q in r.os_busca) > 0 or r.os_dona = any(p_donas)) and r.os_fase >= 0 group by 1) x;
    select count(*) into n_atr from public.registros r where r.os_fase = 1 and r.os_data >= p_de and r.os_data < p_ate and (p_dona is null or r.os_dona = p_dona)
        and (q = '' or position(q in r.os_busca) > 0 or r.os_dona = any(p_donas)) and public._os_lab_desde(r.os_leve) <= corte;
    /* entregue, mas falta receber ou está em assistência */
    select count(*) into n_pend from public.registros r where r.os_aberta and r.os_fase = 3 and r.os_data >= p_de and r.os_data < p_ate and (p_dona is null or r.os_dona = p_dona)
        and (q = '' or position(q in r.os_busca) > 0 or r.os_dona = any(p_donas));
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('os', y.os, 'data', y.os_data, 'cli', y.os_leve->'cli'->>'nome', 'dona', y.os_dona, 'fase', y.os_fase,
      'desde', public._os_lab_desde(y.os_leve), 'eventos', public._os_lista(y.os_leve->'eventos')) order by y.os_data desc, y.os desc), '[]') into it
  from (select r.os, r.os_data, r.os_dona, r.os_fase, r.os_leve from public.registros r
    where r.os_data >= p_de and r.os_data < p_ate and (p_dona is null or r.os_dona = p_dona)
      and (q = '' or position(q in r.os_busca) > 0 or r.os_dona = any(p_donas))
      and case when f is not null then r.os_fase = f when p_fase = 'atr' then r.os_fase = 1 and public._os_lab_desde(r.os_leve) <= corte when p_fase = 'pend' then r.os_fase = 3 and r.os_aberta else r.os_fase in (0, 1, 2, 3) end
      and (p_apos_data is null or (r.os_data, r.os) < (p_apos_data, p_apos_os))
    order by r.os_data desc, r.os desc limit lim + 1) y;
  return jsonb_build_object('n', c, 'atr', n_atr, 'pend', n_pend, 'mais', jsonb_array_length(it) > lim, 'itens', case when jsonb_array_length(it) > lim then it - lim else it end);
end $$;

/* Fluxo do dia: todas as vendas da NAVE entre dois horários */
create or replace function public.ges_os_dia(p_de bigint, p_ate bigint) returns jsonb language sql stable security invoker set search_path to ''
as $$ select coalesce(jsonb_agg(jsonb_build_object('os', os, 'data', os_data, 'dona', os_dona, 'fin', os_leve->>'fin', 'cli', os_leve->'cli'->>'nome',
      'total', public._os_num(os_leve->'total'), 'desc', public._os_num(os_leve->'desc'), 'canal', os_leve->>'canal') order by os_data), '[]')
    from public.registros where os_data >= p_de and os_data < p_ate and os_fase >= 0 and os_leve->'semPag' is distinct from 'true'::jsonb $$;

/* Quem mexeu: eventos das OS desde um horário. Evento novo sempre regrava a OS, então basta olhar as OS alteradas desde um dia antes */
create or replace function public.ges_os_eventos(p_de bigint) returns jsonb language sql stable security invoker set search_path to ''
as $$ select coalesce(jsonb_agg(jsonb_build_array(public._os_ms(e->0), e->>1, r.os, r.os_dona) order by public._os_ms(e->0) desc), '[]')
    from public.registros r, jsonb_array_elements(public._os_lista(r.os_leve->'eventos')) e
    where r.atualizado_em >= to_timestamp(p_de / 1000.0) - interval '1 day' and jsonb_typeof(e) = 'array' and public._os_ms(e->0) >= p_de $$;

/* Notas fiscais (só leitura; não emite nada): contagens de todas as vendas com itens fiscais, uma página de vendas e a última nota de cada uma */
create or replace function public.ges_os_notas(p_mes bigint, p_busca text default '', p_apos_data bigint default null, p_apos_os text default null, p_limite int default 80)
returns jsonb language plpgsql stable security invoker set search_path to ''
as $$
declare q text := public._os_limpa(btrim(coalesce(p_busca, ''))); lim int := least(greatest(coalesce(p_limite, 80), 1), 200); c jsonb := null; it jsonb;
begin
  if p_apos_data is null then
    select jsonb_build_object(
      'vendas', (select count(*) from public.registros where os_fiscal > 0 and os_fase >= 0),
      'pend', (select count(*) from public.registros where os_fiscal = 2 and os_fase >= 0),
      'entregues', count(*), 'com', count(*) filter (where n.status = 'autorizado' and n.ambiente = 'producao'),
      'emitidas', (select count(*) from public.notas_fiscais where status = 'autorizado'), 'recusadas', (select count(*) from public.notas_fiscais where status like '%erro%'))
    into c from public.registros r left join lateral (select status, ambiente from public.notas_fiscais n where n.os = r.os order by n.criado_em desc limit 1) n on true
    where r.os_data >= p_mes and r.os_fase = 3 and r.os_fiscal > 0;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('os', y.os, 'data', y.os_data, 'entregue', y.os_fase = 3, 'cli', y.os_leve->'cli', 'total', y.os_leve->'total', 'pags', public._os_lista(y.os_leve->'pags'),
      'fiscal', jsonb_build_object('itens', public._os_lista(y.os_leve->'fiscal'->'itens'), 'pend', public._os_lista(y.os_leve->'fiscal'->'pend'), 'alerta', y.os_leve->'fiscal'->'alerta', 'erro', y.os_leve->'fiscal'->'erro'),
      'nota', (select jsonb_build_object('os', n.os, 'status', n.status, 'numero', n.numero, 'ambiente', n.ambiente) from public.notas_fiscais n where n.os = y.os order by n.criado_em desc limit 1))
      order by y.os_data desc, y.os desc), '[]') into it
  from (select r.os, r.os_data, r.os_fase, r.os_leve from public.registros r where r.os_fiscal > 0 and r.os_fase >= 0 and (q = '' or position(q in r.os_busca) > 0)
      and (p_apos_data is null or (r.os_data, r.os) < (p_apos_data, p_apos_os)) order by r.os_data desc, r.os desc limit lim + 1) y;
  return jsonb_build_object('n', c, 'mais', jsonb_array_length(it) > lim, 'itens', case when jsonb_array_length(it) > lim then it - lim else it end);
end $$;

/* App: OS concluídas antigas que NÃO ficam mais no aparelho (o aparelho guarda todas as em aberto + as recentes). Sem fotos; a OS inteira só vem ao abrir */
create or replace function public.os_historico(p_corte bigint, p_aba text default null, p_busca text default '', p_donas text[] default null, p_dona text default null,
  p_apos_data bigint default null, p_apos_os text default null, p_limite int default 40)
returns jsonb language plpgsql stable security invoker set search_path to ''
as $$
declare q text := public._os_limpa(btrim(coalesce(p_busca, ''))); lim int := least(greatest(coalesce(p_limite, 40), 1), 200); c jsonb := null; it jsonb;
begin
  if p_apos_data is null then
    select jsonb_build_object('entregue', count(*) filter (where r.os_fase = 3), 'nf', count(*) filter (where r.os_fase <> 4 and not r.os_nf), 'cancelada', count(*) filter (where r.os_fase = 4))
    into c from public.registros r where r.os_data < p_corte and not r.os_aberta and r.os_fase >= 0 and (p_dona is null or r.os_dona = p_dona)
      and (q = '' or position(q in r.os_busca) > 0 or r.os_dona = any(p_donas));
  end if;
  if lim > 0 and p_aba is distinct from 'contar' then
    select coalesce(jsonb_agg(y.os_leve - 'fotos' - 'recFotos' - 'rasc' || jsonb_build_object('os', y.os, 'temRasc', y.os_leve ? 'rasc') order by y.os_data desc, y.os desc), '[]') into it
    from (select r.os, r.os_data, r.os_leve from public.registros r where r.os_data < p_corte and not r.os_aberta and r.os_fase >= 0 and (p_dona is null or r.os_dona = p_dona)
        and (q = '' or position(q in r.os_busca) > 0 or r.os_dona = any(p_donas))
        and case p_aba when 'entregue' then r.os_fase = 3 when 'nf' then r.os_fase <> 4 and not r.os_nf when 'cancelada' then r.os_fase = 4 else true end
        and (p_apos_data is null or (r.os_data, r.os) < (p_apos_data, p_apos_os)) order by r.os_data desc, r.os desc limit lim + 1) y;
  end if;
  return jsonb_build_object('n', c, 'mais', coalesce(jsonb_array_length(it), 0) > lim, 'itens', case when jsonb_array_length(it) > lim then it - lim else coalesce(it, '[]') end);
end $$;

/* App: total vendido por atendente num período (troféu do mês passado), sem depender das OS guardadas no aparelho */
create or replace function public.os_vendido(p_de bigint, p_ate bigint) returns jsonb language sql stable security invoker set search_path to ''
as $$ select coalesce(jsonb_object_agg(dona, t), '{}') from (select os_dona dona, sum(public._os_num(os_leve->'total')) t from public.registros
    where os_data >= p_de and os_data < p_ate and os_fase >= 0 and os_dona is not null and os_leve->'semPag' is distinct from 'true'::jsonb and os_leve->'comissao' is distinct from 'false'::jsonb group by 1) x $$;

/* App: fotos de UMA OS, na hora em que ela é aberta */
create or replace function public.os_fotos(p_os text, p_refs text[]) returns jsonb language sql stable security invoker set search_path to ''
as $$ select coalesce(jsonb_object_agg(i.ref, i.img), '{}') from public.registros r, public._os_imgs(r.dados) i where r.os = p_os and i.ref = any(p_refs) $$;

/* Caixa: a mesma soma de antes, sem abrir as fotos de toda a história a cada consulta */
create or replace function public._caixa_acum() returns numeric language sql stable security definer set search_path to ''
as $$ select coalesce(sum(os_dinheiro), 0) from public.registros where os_dinheiro <> 0 $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('_os_num','_os_lista','_os_ms','_os_fase','_os_aberta','_os_fiscal','_os_limpa','_os_busca','_os_lab_desde','ges_os_resumo','ges_os_lista','ges_os_dia','ges_os_eventos','ges_os_notas','os_historico','os_vendido','os_fotos','_os_imgs','_os_leve','_os_dinheiro') loop
    execute format('revoke all on function %s from public, anon', f.s); execute format('grant execute on function %s to authenticated, service_role', f.s);
  end loop; end $$;
analyze public.registros;
commit;
notify pgrst, 'reload schema';
