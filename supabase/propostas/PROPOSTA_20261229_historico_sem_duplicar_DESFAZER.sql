-- Volta os gatilhos de histórico exatamente ao estado de 29/12/2026 (antes de PROPOSTA_20261229_historico_sem_duplicar.sql). Não apaga nem altera dados.
begin;
set local lock_timeout = '5s';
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
commit;
