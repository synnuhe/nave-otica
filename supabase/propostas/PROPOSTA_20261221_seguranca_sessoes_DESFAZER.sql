-- Volta o banco ao estado de 20/12/2026 (antes da PROPOSTA_20261221_seguranca_sessoes.sql). Não apaga dados das tabelas antigas.
-- As tabelas novas (nave_sessoes, pin_tentativas, nave_perfis) e as colunas novas ficam (sem uso), para não perder o registro.
begin;
-- portas da gerência → funções originais
do $volta$
declare f record;
begin
  for f in select p.proname, pg_get_function_identity_arguments(p.oid) ident from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like '\_sg\_%' loop
    execute format('drop function if exists public.%I(%s)', substr(f.proname, 5), f.ident);
    execute format('alter function public.%I(%s) rename to %I', f.proname, f.ident, substr(f.proname, 5));
    execute format('grant execute on function public.%I(%s) to authenticated', substr(f.proname, 5), f.ident);
  end loop;
end $volta$;
drop trigger if exists registros_a_versao_tg on public.registros; drop trigger if exists eventos_quem_tg on public.eventos;
drop function if exists public.tg_registros_versao(); drop function if exists public.tg_eventos_quem(); drop function if exists public._quem_validado();
-- pessoas_pin como era
drop policy if exists ler_sem_segredo on public.pessoas_pin;
create policy ler on public.pessoas_pin for select to public using ((select public.tem_acesso()));
-- permissões exatas de 20/12/2026 (homologação 21/12: o desfazer anterior devolvia só SELECT)
grant select, references, trigger on public.pessoas_pin to authenticated;
grant references, trigger on public.pessoas_pin to anon;
do $m$ begin  /* MAINTAIN existe só a partir do Postgres 17 (produção e branch); a réplica local de teste é 16 */
  if current_setting('server_version_num')::int >= 170000 then
    execute 'grant maintain on public.pessoas_pin to authenticated, anon'; end if; end $m$;
-- conferências de PIN como eram
create or replace function public._ger_pin_ok(p_por text, p_pin text) returns boolean language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r record;
begin
  if p_por not in ('pai','mae') then return false; end if;
  select * into r from public.pessoas_pin where id=p_por;
  if not found or encode(digest(r.sal||':'||coalesce(p_pin,''),'sha256'),'hex')<>r.hash then perform pg_sleep(0.6); return false; end if;
  return true; end $$;
create or replace function public._pessoa_pin_ok(p_por text, p_pin text) returns boolean language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r record; begin select * into r from public.pessoas_pin where id=p_por;
  if not found or encode(digest(r.sal||':'||coalesce(p_pin,''),'sha256'),'hex')<>r.hash then perform pg_sleep(0.6); return false; end if; return true; end $$;
revoke all on function public._ger_pin_ok(text,text) from public, anon, authenticated; revoke all on function public._pessoa_pin_ok(text,text) from public, anon, authenticated;
-- trocar_pin, salvar_meta e salvar_preco_atacado: texto EXATO do banco de 20/12/2026 (homologação 21/12: o desfazer anterior
-- recolocava uma versão mais antiga de trocar_pin e deixava as outras duas com a conferência nova).
CREATE OR REPLACE FUNCTION public.salvar_meta(p_mes text, p_valor numeric, p_por text, p_pin text, p_quem text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r record; v jsonb; m jsonb;
begin
  if not public.tem_acesso() then return 'sem_acesso'; end if;
  if p_por not in ('pai','mae') then return 'so_gerencia'; end if;
  select * into r from public.pessoas_pin where id = p_por;
  if not found or encode(digest(r.sal || ':' || coalesce(p_pin,''), 'sha256'), 'hex') <> r.hash then perform pg_sleep(0.6); return 'pin'; end if;
  if p_mes !~ '^\d{4}-\d{2}$' or p_valor is null or p_valor < 0 or p_valor > 10000000 then return 'invalido'; end if;
  if p_quem is not null and p_quem not in ('juliana','glaucia','sandi','nicole','gabriele','equipe') then return 'quem'; end if;
  select coalesce(valor,'{}'::jsonb) into v from public.nave_config where chave = 'metas';
  v := coalesce(v,'{}'::jsonb);
  m := coalesce(v->p_mes, '{}'::jsonb) || jsonb_build_object(coalesce(p_quem,'padrao'), p_valor, 'por', p_por, 'em', now());
  insert into public.nave_config(chave, valor) values ('metas', jsonb_set(v, array[p_mes], m))
    on conflict (chave) do update set valor = excluded.valor;
  return 'ok';
end $function$
;
CREATE OR REPLACE FUNCTION public.salvar_preco_atacado(p_cnpj text, p_nome text, p_precos jsonb, p_por text, p_pin text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r record; v jsonb; c text := regexp_replace(coalesce(p_cnpj,''), '\D', '', 'g'); k text; limpo jsonb := '{}'::jsonb;
begin
  if not public.tem_acesso() then return 'sem_acesso'; end if;
  if p_por not in ('pai','mae') then return 'so_gerencia'; end if;
  select * into r from public.pessoas_pin where id = p_por;
  if not found or encode(digest(r.sal || ':' || coalesce(p_pin,''), 'sha256'), 'hex') <> r.hash then perform pg_sleep(0.6); return 'pin'; end if;
  if length(c) <> 14 then return 'cnpj'; end if;
  for k in select jsonb_object_keys(coalesce(p_precos,'{}'::jsonb)) loop
    if k in ('azul','amarela','vermelha','verde','prata','laranja','preta','marrom','rosa') and jsonb_typeof(p_precos->k) = 'number'
       and (p_precos->>k)::numeric > 0 and (p_precos->>k)::numeric < 10000 then
      limpo := limpo || jsonb_build_object(k, (p_precos->>k)::numeric);
    end if;
  end loop;
  select coalesce(valor,'{}'::jsonb) into v from public.nave_config where chave = 'atacado_precos';
  v := coalesce(v,'{}'::jsonb);
  if limpo = '{}'::jsonb then v := v - c;
  else v := v || jsonb_build_object(c, jsonb_build_object('nome', left(coalesce(p_nome,''),120), 'precos', limpo, 'por', p_por, 'em', now()));
  end if;
  insert into public.nave_config(chave, valor) values ('atacado_precos', v) on conflict (chave) do update set valor = excluded.valor;
  return 'ok';
end $function$
;
CREATE OR REPLACE FUNCTION public.trocar_pin(p_id text, p_antigo text, p_novo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r record; o record; novo_sal text;
  eid bigint := (extract(epoch from clock_timestamp()) * 1000000)::bigint * 10 + floor(random() * 10)::bigint;
begin
  if not public.tem_acesso() then return 'sem_acesso'; end if;
  select * into r from public.pessoas_pin where id = p_id;
  if not found then return 'quem'; end if;
  if encode(digest(r.sal || ':' || coalesce(p_antigo,''), 'sha256'), 'hex') <> r.hash then
    perform pg_sleep(0.6);
    insert into public.eventos(acao, quem, detalhes) values ('pin_troca_negada', p_id, '{}'::jsonb);
    return 'antigo_errado';
  end if;
  if p_novo !~ '^[0-9]{4}$' or p_novo ~ '^(.)\1{3}$' or p_novo in ('1234','2345','3456','4567','5678','6789','0123','9876','8765','7654','6543','5432','4321','3210') then
    return 'fraco';
  end if;
  if p_novo = p_antigo then return 'igual'; end if;
  for o in select * from public.pessoas_pin where id <> p_id loop
    if encode(digest(o.sal || ':' || p_novo, 'sha256'), 'hex') = o.hash then return 'repetido'; end if;
  end loop;
  novo_sal := encode(gen_random_bytes(8), 'hex');
  update public.pessoas_pin set sal = novo_sal, hash = encode(digest(novo_sal || ':' || p_novo, 'sha256'), 'hex'), atualizado_em = now() where id = p_id;
  insert into public.eventos(acao, quem, detalhes) values ('pin_trocado', p_id, '{}'::jsonb);
  return 'ok';
end $function$
;
drop trigger if exists pessoas_pin_perfil_tg on public.pessoas_pin; drop function if exists public.tg_pessoas_pin_perfil();
do $ss$ declare t text; begin
  foreach t in array array['ss_vendas','ss_vendas_itens','ss_vendas_pagamentos','ss_notas_compra','ss_notas_compra_itens','ss_produtos','ss_os','ss_receitas','ss_clientes','ss_bruto','ss_arquivos','ss_importacoes'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_ler', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.tem_acesso()))', t || '_ler', t);
  end loop; end $ss$;
drop policy if exists ler on public.eventos; create policy ler on public.eventos for select to authenticated using ((select public.tem_acesso()));
drop policy if exists mudar on public.ia_perguntas_chefe; create policy mudar on public.ia_perguntas_chefe for update to authenticated using ((select public.tem_acesso())) with check ((select public.tem_acesso()));
drop function if exists public.pin_conferir(text, text);
drop function if exists public.pin_entrar(text, text, text); drop function if exists public.pin_sair(); drop function if exists public.pins_cadastrados();
-- políticas como eram
drop policy if exists ler on public.nave_config; create policy ler on public.nave_config for select to public using ((select public.tem_acesso()));
drop policy if exists gravar on public.ia_conversas; create policy gravar on public.ia_conversas for insert to authenticated with check ((select public.tem_acesso()));
drop policy if exists gravar on public.ia_perguntas_chefe; create policy gravar on public.ia_perguntas_chefe for insert to authenticated with check ((select public.tem_acesso()));
drop policy if exists gravar on public.ia_lembretes; create policy gravar on public.ia_lembretes for insert to authenticated with check ((select public.tem_acesso()));
drop policy if exists mudar on public.ia_lembretes; create policy mudar on public.ia_lembretes for update to authenticated using ((select public.tem_acesso())) with check ((select public.tem_acesso()));
drop policy if exists ler on public.ia_conversas; create policy ler on public.ia_conversas for select to authenticated using ((select public.tem_acesso()));
drop policy if exists mudar on public.ia_perfil; create policy mudar on public.ia_perfil for update to authenticated using ((select public.tem_acesso())) with check ((select public.tem_acesso()));
drop policy if exists gravar on public.ia_perfil; create policy gravar on public.ia_perfil for insert to authenticated with check ((select public.tem_acesso()));
drop policy if exists ler on public.ia_perfil; create policy ler on public.ia_perfil for select to authenticated using ((select public.tem_acesso()));
drop policy if exists mudar on public.ia_conhecimento; create policy mudar on public.ia_conhecimento for update to authenticated using ((select public.tem_acesso())) with check ((select public.tem_acesso()));
drop policy if exists gravar on public.ia_conhecimento; create policy gravar on public.ia_conhecimento for insert to authenticated with check ((select public.tem_acesso()));
drop policy if exists gravar on public.ia_orientacoes; create policy gravar on public.ia_orientacoes for insert to authenticated with check ((select public.tem_acesso()));
drop policy if exists mudar on public.ia_orientacoes; create policy mudar on public.ia_orientacoes for update to authenticated using ((select public.tem_acesso())) with check ((select public.tem_acesso()));
drop policy if exists apagar on public.ia_orientacoes; create policy apagar on public.ia_orientacoes for delete to authenticated using ((select public.tem_acesso()));
drop policy if exists ia_pareceres_ler on public.ia_pareceres; drop policy if exists ia_pareceres_gravar on public.ia_pareceres;
create policy ia_pareceres_tudo on public.ia_pareceres for all to authenticated using (tem_acesso()) with check (tem_acesso());
drop policy if exists escala_folga_ler on public.escala_folga; create policy escala_folga_acesso on public.escala_folga for all to authenticated using (tem_acesso()) with check (tem_acesso());
drop policy if exists escala_almoco_ler on public.escala_almoco; create policy escala_almoco_acesso on public.escala_almoco for all to authenticated using (tem_acesso()) with check (tem_acesso());
drop policy if exists escala_trocas_ler on public.escala_trocas; drop policy if exists escala_trocas_pedir on public.escala_trocas;
create policy escala_trocas_acesso on public.escala_trocas for all to authenticated using (tem_acesso()) with check (tem_acesso());
alter function public._func_id(text) reset search_path; alter function public._litzcam_ref(text, date) reset search_path;
drop function if exists public.eh_gerencia(); drop function if exists public.sessao_quem(); drop function if exists public._sessao();
drop function if exists public._pin_bloqueado(text, text); drop function if exists public._pin_confere(text, text); drop function if exists public._cabecalho(text);
commit;
