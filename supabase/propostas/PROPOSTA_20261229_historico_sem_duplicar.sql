-- BD-024 (29/12/2026): histórico de OS e de estado sem linha falsa. PROPOSTA: não aplicar no banco principal sem o OK específico do Synnuhê.
-- Causa: o app grava com upsert (INSERT … ON CONFLICT DO UPDATE). O gatilho BEFORE INSERT dispara antes de o banco perceber que a linha já existe,
-- e escrevia um "INSERT v1" que nunca aconteceu. O AFTER só dispara para o que foi gravado de verdade.
-- Não muda o app, o conflito de versão (409) nem as linhas antigas do histórico. Desfazer: PROPOSTA_20261229_historico_sem_duplicar_DESFAZER.sql
begin;
set local lock_timeout = '5s';   -- se a loja estiver gravando, desiste sem mudar nada em vez de travar a fila

-- 1. OS: carimbo da versão. O nome começa com "b" para rodar depois de registros_a_versao_tg, que confere o conflito e continua igual.
create or replace function public.tg_registros_carimba() returns trigger language plpgsql set search_path = '' as $$
begin
  new.versao := old.versao + 1;
  new.atualizado_em := now();
  return new;
end $$;
revoke all on function public.tg_registros_carimba() from public, anon, authenticated;
drop trigger if exists registros_b_carimba_tg on public.registros;
create trigger registros_b_carimba_tg before update on public.registros for each row execute function public.tg_registros_carimba();

-- 2. OS: histórico, só do que foi gravado.
create or replace function public.tg_registros_hist() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'DELETE' then
    insert into registros_hist(os,dados,versao,operacao,por,aparelho) values (old.os,old.dados,old.versao,'DELETE',old.atualizado_por,old.aparelho);
  else
    insert into registros_hist(os,dados,versao,operacao,por,aparelho) values (new.os,new.dados,new.versao,tg_op,new.atualizado_por,new.aparelho);
  end if;
  return null;
end $$;
drop trigger if exists registros_hist_tg on public.registros;
create trigger registros_hist_tg after insert or update or delete on public.registros for each row execute function public.tg_registros_hist();

-- 3. Estado (venda aberta, fila…): carimbo da hora e histórico separados, do mesmo jeito.
create or replace function public.tg_estado_carimba() returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;
revoke all on function public.tg_estado_carimba() from public, anon, authenticated;
drop trigger if exists estado_carimba_tg on public.estado;
create trigger estado_carimba_tg before insert or update on public.estado for each row execute function public.tg_estado_carimba();

create or replace function public.tg_estado_hist() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'DELETE' then
    insert into estado_hist(chave,dados,por) values (old.chave,old.dados,old.atualizado_por);
  else
    insert into estado_hist(chave,dados,por) values (new.chave,new.dados,new.atualizado_por);
  end if;
  return null;
end $$;
drop trigger if exists estado_hist_tg on public.estado;
create trigger estado_hist_tg after insert or update or delete on public.estado for each row execute function public.tg_estado_hist();
commit;
