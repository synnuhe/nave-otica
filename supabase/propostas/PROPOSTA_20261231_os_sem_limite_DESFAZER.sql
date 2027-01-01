/* Desfaz a PROPOSTA_20261231_os_sem_limite.sql. Não apaga nem muda venda nenhuma: só tira as colunas calculadas, os índices e as funções novas.
   Ordem: primeiro voltar a versão do app (a Gestão nova depende destas funções), depois rodar este arquivo. O app das vendas segue funcionando sem elas. */
begin;
set local lock_timeout = '5s';
/* histórico: volta aos gatilhos de antes. A tabela registros_fotos e as funções os_hist_completa e _os_repoe FICAM: sem elas as fotos do histórico novo se perderiam */
drop trigger if exists registros_b_carimba_tg on public.registros;
drop trigger if exists estado_carimba_tg on public.estado;
drop trigger if exists registros_hist_tg on public.registros;
drop trigger if exists estado_hist_tg on public.estado;
drop function if exists public.tg_registros_carimba();
drop function if exists public.tg_estado_carimba();
create or replace function public.tg_registros_hist() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if tg_op = 'DELETE' then
    insert into registros_hist(os,dados,versao,operacao,por,aparelho) values (old.os,old.dados,old.versao,'DELETE',old.atualizado_por,old.aparelho);
    return old;
  end if;
  if tg_op = 'UPDATE' then
    new.versao := old.versao + 1;
    new.atualizado_em := now();
  end if;
  insert into registros_hist(os,dados,versao,operacao,por,aparelho) values (new.os,new.dados,new.versao,tg_op,new.atualizado_por,new.aparelho);
  return new;
end $function$;
create trigger registros_hist_tg before insert or delete or update on public.registros for each row execute function public.tg_registros_hist();
create or replace function public.tg_estado_hist() returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if tg_op = 'DELETE' then
    insert into estado_hist(chave,dados,por) values (old.chave,old.dados,old.atualizado_por); return old;
  end if;
  new.atualizado_em := now();
  insert into estado_hist(chave,dados,por) values (new.chave,new.dados,new.atualizado_por);
  return new;
end $function$;
create trigger estado_hist_tg before insert or delete or update on public.estado for each row execute function public.tg_estado_hist();
drop function if exists public.ges_os_resumo(bigint, bigint), public.ges_os_lista(text, text, text[], text, bigint, bigint, bigint, text, int), public.ges_os_dia(bigint, bigint),
  public.ges_os_eventos(bigint), public.ges_os_notas(bigint, text, bigint, text, int), public.os_historico(bigint, text, text, text[], text, bigint, text, int), public.os_vendido(bigint, bigint);
drop function if exists public.os_fotos(text, text[]);
drop trigger if exists registros_b_fotos_tg on public.registros;
drop function if exists public.tg_registros_fotos();
CREATE OR REPLACE FUNCTION public._caixa_acum()
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(sum(case when jsonb_typeof(p->'valor')='number' then (p->>'valor')::numeric else 0 end),0) from public.registros r
  cross join lateral jsonb_array_elements(case when jsonb_typeof(r.dados->'pags')='array' then r.dados->'pags' else '[]'::jsonb end) p
  where p->>'meio'='Dinheiro' and coalesce(r.dados->>'ex','false')<>'true' $function$;
alter table public.registros drop column if exists os_leve, drop column if exists os_dinheiro, drop column if exists os_data, drop column if exists os_fase, drop column if exists os_aberta, drop column if exists os_dona,
  drop column if exists os_fiscal, drop column if exists os_nf, drop column if exists os_busca; /* os índices saem junto */
drop function if exists public._os_dinheiro(jsonb), public._os_leve(jsonb), public._os_imgs(jsonb), public._os_lab_desde(jsonb), public._os_busca(text, jsonb), public._os_limpa(text), public._os_fiscal(jsonb), public._os_aberta(jsonb), public._os_fase(jsonb), public._os_ms(jsonb), public._os_lista(jsonb), public._os_num(jsonb);
commit;
notify pgrst, 'reload schema';
