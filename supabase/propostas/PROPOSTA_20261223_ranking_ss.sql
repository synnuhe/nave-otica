-- Ranking com as vendas do SS Ótica (23/12/2026). PROPOSTA: não aplicar no banco principal sem o OK do Synnuhê.
-- Só lê. Mesma fonte das metas (_sg_minhas_metas): ss_vendas, coalesce(valor, liq), data da venda, _func_id. Valor já é líquido de desconto e crédito de troca.
-- Não muda metas nem comissões. Não devolve nome, telefone nem documento de cliente.
-- Venda que a importação completa marcar como cancelada (ou fora da lista do SS) sai do ranking e volta em "fora", para conferência.
-- Desfazer: drop function public.ranking_ss();
create or replace function public.ranking_ss() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hj date := (now() at time zone 'America/Sao_Paulo')::date; ini date; ant date; fora int[] := '{}';
begin
  if not public.tem_acesso() then return null; end if;
  if public.sessao_quem() is null then return jsonb_build_object('erro', 'sem_sessao'); end if;
  ini := least(date_trunc('month', hj)::date, date_trunc('week', hj)::date - 7);   /* mês atual e semana passada, venda por venda */
  ant := least(date_trunc('month', hj) - interval '1 month', ini)::date;           /* antes disso, só o total por dia */
  if to_regclass('public.ss_reconciliacao') is not null then
    execute $q$ select coalesce(array_agg(num), '{}') from public.ss_reconciliacao where situacao in ('CANCELADA NO SS', 'NAO ESTA MAIS NO SS') $q$ into fora;
  end if;
  return jsonb_build_object('hoje', hj, 'ini', ini,
    'ss_em', (select max(quando) from public.ss_importacoes where fonte in ('vendas_lista', 'vendas_completa')),
    'vendas', (select coalesce(jsonb_agg(jsonb_build_array(num, data, left(coalesce(hora, ''), 5), public._func_id(funcionaria), round(coalesce(valor, liq, 0), 2)) order by data, hora, num), '[]')
       from public.ss_vendas where data between ini and hj and not num = any(fora) and coalesce(valor, liq, 0) > 0),
    'dias', (select coalesce(jsonb_agg(jsonb_build_array(d, q, t)), '[]') from (select data d, public._func_id(funcionaria) q, round(sum(coalesce(valor, liq, 0)), 2) t
       from public.ss_vendas where data >= ant and data < ini and not num = any(fora) group by 1, 2) z),
    'fora', (select coalesce(jsonb_agg(jsonb_build_array(num, data, public._func_id(funcionaria), round(coalesce(valor, liq, 0), 2)) order by num), '[]')
       from public.ss_vendas where data between ini and hj and num = any(fora)));
end $$;
revoke all on function public.ranking_ss() from public, anon;
grant execute on function public.ranking_ss() to authenticated, service_role;
