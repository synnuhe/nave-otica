/* Desfaz a PROPOSTA_20261231_os_sem_limite.sql. Não apaga nem muda venda nenhuma: só tira as colunas calculadas, os índices e as funções novas.
   Ordem: primeiro voltar a versão do app (a Gestão nova depende destas funções), depois rodar este arquivo. O app das vendas segue funcionando sem elas. */
begin;
set local lock_timeout = '5s';
drop function if exists public.ges_os_resumo(bigint, bigint), public.ges_os_lista(text, text, text[], text, bigint, bigint, bigint, text, int), public.ges_os_dia(bigint, bigint),
  public.ges_os_eventos(bigint), public.ges_os_notas(bigint, text, bigint, text, int), public.os_historico(bigint, text, text, text[], text, bigint, text, int), public.os_vendido(bigint, bigint);
alter table public.registros drop column if exists os_data, drop column if exists os_fase, drop column if exists os_aberta, drop column if exists os_dona,
  drop column if exists os_fiscal, drop column if exists os_nf, drop column if exists os_busca; /* os índices saem junto */
drop function if exists public._os_lab_desde(jsonb), public._os_busca(text, jsonb), public._os_limpa(text), public._os_fiscal(jsonb), public._os_aberta(jsonb), public._os_fase(jsonb), public._os_ms(jsonb), public._os_lista(jsonb), public._os_num(jsonb);
commit;
notify pgrst, 'reload schema';
