-- 19/12/2026: Gestão financeira (gastos da loja e da casa, saúde do dinheiro, sugestão de preço). Aplicada no Supabase como migração "gestao_financeira".
-- Tabela fin_gastos (RLS ligada, sem acesso direto) e funções ges_fin(p_mes), ges_fin_precos(), salvar_fin(p, p_por, p_pin) com PIN do Synnuhê/Rúbia.
-- Configuração em nave_config chave 'financeiro': salarios, encargos, faixas do pró-labore, salas, maq, imp0, imp1, alvo, meta.

create table if not exists public.fin_gastos (
  id bigserial primary key,
  lado text not null default 'loja' check (lado in ('loja','casa')),
  grupo text not null,
  nome text not null,
  valor numeric not null default 0,
  tipo text not null default 'mes' check (tipo in ('mes','so','pct')),
  mes_ini text not null,
  mes_fim text,
  pagos jsonb not null default '{}'::jsonb,
  obs text,
  por text,
  em timestamptz not null default now(),
  excluido boolean not null default false
);
alter table public.fin_gastos enable row level security;
revoke all on public.fin_gastos from anon, authenticated;

CREATE OR REPLACE FUNCTION public.ges_fin(p_mes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ini date := to_date(p_mes || '-01', 'YYYY-MM-DD'); r jsonb;
begin
  if not public.tem_acesso() then return null; end if;
  select jsonb_build_object(
    'cfg', coalesce((select valor from nave_config where chave = 'financeiro'), '{}'::jsonb),
    'com_cfg', coalesce((select valor from nave_config where chave = 'comissoes'), '{}'::jsonb),
    'gastos', (select coalesce(jsonb_agg(to_jsonb(g) order by g.grupo, g.id), '[]') from fin_gastos g where not excluido),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object('m', to_char(m, 'YYYY-MM'),
        'vendas', (select coalesce(sum(valor), 0) from ss_vendas_pagamentos where dt >= m and dt < m + interval '1 month'),
        'compras', (select coalesce(sum(valor), 0) from ss_notas_compra where emissao >= m and emissao < m + interval '1 month')) order by m), '[]')
      from generate_series(ini - interval '11 months', ini, interval '1 month') m),
    'comissoes', public.ges_comissoes(extract(year from ini)::int, extract(month from ini)::int),
    'contas', (select jsonb_build_object('aberto', coalesce(sum(valor) filter (where not pago), 0), 'n_aberto', count(*) filter (where not pago),
        'vencidas', count(*) filter (where not pago and vence < current_date)) from despesas where not excluido)
  ) into r;
  return r;
end $function$
;

CREATE OR REPLACE FUNCTION public.ges_fin_precos()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.tem_acesso() then return null; end if;
  return (with v as (select ref, sum(qtd) q, sum(total) t from ss_vendas_itens where data >= current_date - 180 and qtd > 0 and total > 0 group by ref)
  select jsonb_build_object(
    'grupos', (select coalesce(jsonb_agg(x order by (x->>'rec')::numeric desc), '[]') from (
        select jsonb_build_object('g', p.grupo, 'rec', round(sum(v.t)), 'q', sum(v.q), 'm', round((sum(v.t) / nullif(sum(v.q * p.custo), 0))::numeric, 2)) x
        from ss_produtos p join v on v.ref = p.ref where p.custo > 0 group by p.grupo having sum(v.t) > 5000) z),
    'produtos', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('ref', p.ref, 'd', left(p.descricao, 60), 'g', p.grupo, 'custo', p.custo, 'etq', p.preco, 'q', v.q, 'medio', round((v.t / v.q)::numeric, 2), 'est', p.estoque) x
        from ss_produtos p join v on v.ref = p.ref where p.custo > 5 and v.q between 3 and 400 order by v.t desc limit 40) z),
    'parados', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('ref', p.ref, 'd', left(p.descricao, 60), 'g', p.grupo, 'custo', p.custo, 'etq', p.preco, 'est', p.estoque) x
        from ss_produtos p left join v on v.ref = p.ref where v.ref is null and p.estoque >= 3 and p.custo > 20 order by p.estoque * p.custo desc limit 10) z)));
end $function$
;

CREATE OR REPLACE FUNCTION public.salvar_fin(p jsonb, p_por text, p_pin text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare v_id bigint := nullif(p->>'id', '')::bigint; a text := coalesce(p->>'acao', '');
begin
  if not public.tem_acesso() then return 'sem_acesso'; end if;
  if not public._ger_pin_ok(p_por, p_pin) then return 'pin'; end if;
  if a = 'cfg' then
    insert into nave_config(chave, valor) values ('financeiro', coalesce(p->'cfg', '{}'::jsonb))
    on conflict (chave) do update set valor = coalesce(nave_config.valor, '{}'::jsonb) || coalesce(excluded.valor, '{}'::jsonb);
    return 'ok';
  elsif a = 'excluir' and v_id is not null then
    update fin_gastos set excluido = true, por = p_por, em = now() where id = v_id; return 'ok';
  elsif a = 'pagar' and v_id is not null then
    update fin_gastos set pagos = pagos || jsonb_build_object(p->>'mes', jsonb_build_object('conta', p->>'conta', 'em', now(), 'por', p_por)) where id = v_id; return 'ok';
  elsif a = 'despagar' and v_id is not null then
    update fin_gastos set pagos = pagos - (p->>'mes') where id = v_id; return 'ok';
  elsif a = 'salvar' then
    if coalesce(trim(p->>'nome'), '') = '' or (p->>'valor') is null or coalesce(p->>'grupo', '') = '' or coalesce(p->>'mes', '') !~ '^\d{4}-\d{2}$' then return 'invalido'; end if;
    if v_id is null then
      insert into fin_gastos(lado, grupo, nome, valor, tipo, mes_ini, mes_fim, pagos, obs, por)
      values (case when p->>'grupo' = 'casa' then 'casa' else 'loja' end, p->>'grupo', trim(p->>'nome'), (p->>'valor')::numeric, coalesce(nullif(p->>'tipo', ''), 'mes'),
        p->>'mes', case when p->>'tipo' = 'so' then p->>'mes' end,
        case when coalesce((p->>'pago')::boolean, false) then jsonb_build_object(p->>'mes', jsonb_build_object('conta', p->>'conta', 'em', now(), 'por', p_por)) else '{}'::jsonb end,
        p->>'obs', p_por);
    else
      update fin_gastos set nome = trim(p->>'nome'), valor = (p->>'valor')::numeric, obs = coalesce(p->>'obs', obs), por = p_por, em = now() where id = v_id;
    end if;
    return 'ok';
  end if;
  return 'invalido';
end $function$
;

revoke execute on function public.ges_fin(text) from public, anon;
grant execute on function public.ges_fin(text) to authenticated;
revoke execute on function public.ges_fin_precos() from public, anon;
grant execute on function public.ges_fin_precos() to authenticated;
revoke execute on function public.salvar_fin(jsonb, text, text) from public, anon;
grant execute on function public.salvar_fin(jsonb, text, text) to authenticated;
