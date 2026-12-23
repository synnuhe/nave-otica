-- NAVE GUARDIAN, Fase B (23/12/2026): sinal de vida e verificação de saúde. PROPOSTA: só aplicar no principal com OK do Synnuhê.
-- O que faz: a cada 5 minutos o banco confere a si mesmo (só LEITURA nas tabelas da NAVE), anota o resultado num canto separado
-- (esquema "guardian") e avisa o Healthchecks.io. Quem vigia de fora lê UMA palavra em rpc/guardian_saude.
-- O que NÃO faz: não altera, tranca, cria gatilho nem apaga nada em tabela existente; não guarda dado de cliente; não corrige nada.
-- Desfazer: PROPOSTA_20261223_guardian_DESFAZER.sql

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

create schema guardian;                                   -- fora da API: o navegador não enxerga este esquema
revoke all on schema guardian from public;

create table guardian.componentes (                       -- detalhe interno: só o dono do banco lê
  componente text primary key,
  estado text not null check (estado in ('SAUDAVEL','DEGRADADO','INDISPONIVEL','NAO MONITORADO','FORA DO HORARIO')),
  motivo text not null default '',
  desde timestamptz not null default now(),
  verificado_em timestamptz not null default now()
);
create table guardian.publico (                           -- a única coisa que o mundo de fora pode ler: uma palavra e a hora
  id boolean primary key default true check (id),
  estado text not null check (estado in ('NORMAL','DEGRADADO','CRITICO')),
  em timestamptz not null
);
create table guardian.dias_fechados (dia date primary key, motivo text not null);   -- a loja fechada não gera alarme
insert into guardian.dias_fechados values ('2026-12-25','Natal'), ('2027-01-01','Ano-Novo');

alter table guardian.componentes enable row level security;
alter table guardian.dias_fechados enable row level security;
alter table guardian.publico enable row level security;
create policy leitura_publica on guardian.publico for select to anon, authenticated using (true);
revoke all on all tables in schema guardian from public, anon, authenticated;
grant usage on schema guardian to anon, authenticated;
grant select on guardian.publico to anon, authenticated;

-- Confere cada componente. Só SELECT. "agora" existe para o teste poder simular horário.
create function guardian.avalia(agora timestamptz default now())
returns table (componente text, estado text, motivo text)
language plpgsql stable set search_path = '' as $$
declare
  local_ timestamp := agora at time zone 'America/Sao_Paulo';
  loja_aberta boolean; v timestamptz; n int; m int;
begin
  loja_aberta := extract(isodow from local_) between 1 and 6 and local_::time between '09:00' and '18:15'
                 and not exists (select 1 from guardian.dias_fechados d where d.dia = local_::date);

  -- 1. Banco aceita gravação? (com o disco cheio o Supabase passa para "só leitura" e as telas continuam abrindo)
  componente := 'banco'; estado := 'SAUDAVEL'; motivo := '';
  select count(*) into n from pg_catalog.pg_stat_activity where backend_type = 'client backend';
  m := pg_catalog.current_setting('max_connections')::int;
  if (select s.reset_val from pg_catalog.pg_settings s where s.name = 'default_transaction_read_only') = 'on' then estado := 'INDISPONIVEL'; motivo := 'banco em modo só leitura';
  elsif n > m * 0.8 then estado := 'DEGRADADO'; motivo := 'conexões acima de 80%'; end if;
  return next;

  -- 2. Venda: as peças sem as quais nenhuma venda entra ou é gravada
  componente := 'venda'; estado := 'SAUDAVEL'; motivo := '';
  begin
    perform 1 from public.registros limit 1; perform 1 from public.estado limit 1; perform 1 from public.contadores limit 1;
    if not exists (select 1 from pg_catalog.pg_proc p where p.proname = 'pin_entrar' and p.pronamespace = 'public'::regnamespace) then
      estado := 'INDISPONIVEL'; motivo := 'entrada por PIN ausente';
    elsif not exists (select 1 from public.nave_perfis p where p.ativo) then estado := 'INDISPONIVEL'; motivo := 'nenhuma pessoa ativa para entrar com PIN'; end if;
  exception when others then estado := 'INDISPONIVEL'; motivo := 'tabela de venda não respondeu (' || sqlstate || ')'; end;
  return next;

  -- 3. Impressão: o programa do PC da loja dá sinal a cada ~30 s
  componente := 'impressao'; motivo := '';
  select min(e.visto_em) into v from public.estacoes_impressao e;
  if v is null then estado := 'NAO MONITORADO'; motivo := 'nenhuma impressora registrada';
  elsif not loja_aberta then estado := 'FORA DO HORARIO';
  elsif v < agora - interval '10 minutes' then estado := 'INDISPONIVEL'; motivo := 'sem sinal do programa de impressão';
  else estado := 'SAUDAVEL'; end if;
  return next;

  -- 4. Cópia das vendas do SS: o resultado REAL de cada rodada (ss_saude). Antes de a importação completa ser aplicada, usa o carimbo da rotina antiga
  componente := 'importacao_ss'; motivo := '';
  if to_regprocedure('public.ss_saude(timestamptz)') is not null then
    execute 'select e.estado, e.motivo from public.ss_saude($1) e' into estado, motivo using agora;
    if estado = 'INDISPONIVEL' and motivo like 'nenhuma rodada boa%' and (not loja_aberta or local_::time < '11:30') then estado := 'FORA DO HORARIO'; motivo := ''; end if;
  else
    begin select (c.valor->>'em')::timestamptz into v from public.nave_config c where c.chave = 'ss_painel'; exception when others then v := null; end;
    if v is null then estado := 'NAO MONITORADO'; motivo := 'a rotina ainda não carimbou';
    elsif not loja_aberta or local_::time < '11:30' then estado := 'FORA DO HORARIO';
    elsif v < agora - interval '150 minutes' then estado := 'INDISPONIVEL'; motivo := 'rotina do SS sem rodar há mais de 2h30';
    else estado := 'SAUDAVEL'; end if;
  end if;
  return next;
end $$;

-- Executada pelo agendador. Grava só no esquema guardian e avisa o Healthchecks (endereços guardados no Vault, nunca aqui).
create function guardian.batida() returns void
language plpgsql set search_path = '' set statement_timeout = '10s' set lock_timeout = '1s' as $$
declare r record; url text; geral text := 'NORMAL';
begin
  for r in select * from guardian.avalia() loop
    insert into guardian.componentes as g (componente, estado, motivo) values (r.componente, r.estado, r.motivo)
    on conflict on constraint componentes_pkey do update set desde = case when g.estado = excluded.estado then g.desde else now() end,
      estado = excluded.estado, motivo = excluded.motivo, verificado_em = now();
    if r.componente in ('banco','venda') and r.estado = 'INDISPONIVEL' then geral := 'CRITICO';
    elsif r.estado in ('INDISPONIVEL','DEGRADADO') and geral <> 'CRITICO' then geral := 'DEGRADADO'; end if;
    -- "NAO MONITORADO" não manda sinal: o silêncio aparece no Healthchecks, nunca vira "tudo bem"
    if r.estado <> 'NAO MONITORADO' then
      select s.decrypted_secret into url from vault.decrypted_secrets s where s.name = 'guardian_ping_' || r.componente;
      if url like 'https://hc-ping.com/%' then
        perform net.http_get(url := url || case when r.estado = 'INDISPONIVEL' then '/fail' else '' end, timeout_milliseconds := 5000);
      end if;
      url := null;
    end if;
  end loop;
  insert into guardian.publico (estado, em) values (geral, now()) on conflict (id) do update set estado = excluded.estado, em = excluded.em;
end $$;
revoke all on function guardian.avalia(timestamptz), guardian.batida() from public, anon, authenticated;

-- Porta pública. Roda com os direitos de quem chama (não é SECURITY DEFINER) e lê UMA linha: abuso não gera consulta pesada.
-- Resultado velho (mais de 15 min) nunca sai como NORMAL. CRITICO e DESATUALIZADO respondem 503.
create function public.guardian_saude() returns json
language plpgsql stable security invoker set search_path = '' as $$
declare e text; t timestamptz;
begin
  select p.estado, p.em into e, t from guardian.publico p;
  if e is null or t < now() - interval '15 minutes' then e := 'DESATUALIZADO'; end if;
  if e in ('CRITICO','DESATUALIZADO') then perform pg_catalog.set_config('response.status', '503', true); end if;
  perform pg_catalog.set_config('response.headers', '[{"Cache-Control": "no-store"}]', true);
  return json_build_object('nave', e);
end $$;
revoke all on function public.guardian_saude() from public;
grant execute on function public.guardian_saude() to anon, authenticated;

select guardian.batida();
select cron.schedule('guardian-batida', '*/5 * * * *', 'select guardian.batida()');
-- guarda 7 dias do registro do próprio agendador do Guardian
select cron.schedule('guardian-limpeza', '17 6 * * *', $$delete from cron.job_run_details d using cron.job j where j.jobid = d.jobid and j.jobname like 'guardian-%' and d.end_time < now() - interval '7 days'$$);
