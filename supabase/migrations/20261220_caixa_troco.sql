-- 20/12/2026 (Synnuhê): retirada do caixa com categoria, troco que volta e foto do comprovante (depósito para a Rúbia).
-- O caixa desconta só o que foi gasto de verdade (valor − troco). "Deveria ter na gaveta" só para Synnuhê e Rúbia (com PIN).
alter table public.caixa_saidas add column if not exists categoria text, add column if not exists volta boolean not null default false,
  add column if not exists troco numeric, add column if not exists troco_em timestamptz, add column if not exists troco_por text,
  add column if not exists comprovante text, add column if not exists comp_em timestamptz, add column if not exists comp_por text;

create or replace function public._caixa_agora() returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare u public.caixa; ac numeric := public._caixa_acum(); s numeric; begin
  select * into u from public.caixa where situacao='fechado' order by id desc limit 1;
  select coalesce(sum(valor - coalesce(troco,0)),0) into s from public.caixa_saidas where caixa_id is null;
  return jsonb_build_object('primeiro',u.id is null,'abertura',coalesce(u.fica,0),'acum',ac,'vendas',ac-coalesce(u.acum,0),'retirado',s,'esperado',coalesce(u.fica,0)+ac-coalesce(u.acum,0)-s,'desde',u.fechado_em); end $function$;

create or replace function public.caixa_saida2(p_valor numeric, p_cat text, p_detalhe text, p_volta boolean, p_por text, p_pin text) returns text
language plpgsql security definer set search_path to '' as $function$
declare nome text; m text; begin
  if not public.tem_acesso() then return 'sem_acesso'; end if; if not public._pessoa_pin_ok(p_por,p_pin) then return 'pin'; end if;
  if coalesce(p_valor,0)<=0 or p_valor>100000 then return 'valor'; end if;
  nome := case p_cat when 'motoboy' then 'Motoboy' when 'transportadora' then 'Transportadora' when 'limpeza' then 'Limpeza' when 'correio' then 'Correio'
    when 'banco' then 'Banco: depósito na conta da Rúbia' when 'escritorio' then 'Material de escritório' when 'outros' then 'Outros' else null end;
  if nome is null then return 'categoria'; end if;
  if p_cat='outros' and length(trim(coalesce(p_detalhe,'')))<3 then return 'detalhe'; end if;
  m := nome || case when length(trim(coalesce(p_detalhe,'')))>0 then ' · '||left(trim(p_detalhe),200) else '' end;
  insert into public.caixa_saidas(valor,motivo,por,categoria,volta) values (round(p_valor,2),m,p_por,p_cat,coalesce(p_volta,false) and p_cat<>'banco');
  insert into public.eventos(acao,quem,detalhes,em) values ('caixa_retirada',p_por,jsonb_build_object('valor',round(p_valor,2),'motivo',m,'volta',p_volta),now()); return 'ok'; end $function$;

create or replace function public.caixa_troco(p_id bigint, p_valor numeric, p_por text, p_pin text) returns text
language plpgsql security definer set search_path to '' as $function$
declare r public.caixa_saidas; begin
  if not public.tem_acesso() then return 'sem_acesso'; end if; if not public._pessoa_pin_ok(p_por,p_pin) then return 'pin'; end if;
  select * into r from public.caixa_saidas where id=p_id for update;
  if not found or r.caixa_id is not null then return 'fechado'; end if;
  if r.troco is not null then return 'ja_lancado'; end if;
  if p_valor is null or p_valor<0 or p_valor>r.valor then return 'valor'; end if;
  update public.caixa_saidas set troco=round(p_valor,2), troco_em=now(), troco_por=p_por, volta=true where id=p_id;
  insert into public.eventos(acao,quem,detalhes,em) values ('caixa_troco',p_por,jsonb_build_object('id',p_id,'saiu',r.valor,'voltou',round(p_valor,2)),now()); return 'ok'; end $function$;

create or replace function public.caixa_comprovante(p_id bigint, p_foto text, p_por text, p_pin text) returns text
language plpgsql security definer set search_path to '' as $function$
declare r public.caixa_saidas; begin
  if not public.tem_acesso() then return 'sem_acesso'; end if; if not public._pessoa_pin_ok(p_por,p_pin) then return 'pin'; end if;
  select * into r from public.caixa_saidas where id=p_id;
  if not found or r.em < now() - interval '30 days' then return 'nao_achei'; end if;
  if p_foto is null or left(p_foto,4)<>'/9j/' or length(p_foto)>4000000 then return 'foto'; end if;
  update public.caixa_saidas set comprovante=p_foto, comp_em=now(), comp_por=p_por where id=p_id;
  insert into public.eventos(acao,quem,detalhes,em) values ('caixa_comprovante',p_por,jsonb_build_object('id',p_id,'valor',r.valor),now()); return 'ok'; end $function$;

create or replace function public.caixa_comp_ver(p_id bigint) returns text
language plpgsql stable security definer set search_path to '' as $function$
begin if not public.tem_acesso() then return null; end if; return (select comprovante from public.caixa_saidas where id=p_id); end $function$;

create or replace function public.caixa_esperado(p_por text, p_pin text) returns jsonb
language plpgsql security definer set search_path to 'public', 'extensions' as $function$
begin if not public.tem_acesso() then return jsonb_build_object('erro','acesso'); end if;
  if not public._ger_pin_ok(p_por,p_pin) then return jsonb_build_object('erro','pin'); end if;
  return public._caixa_agora(); end $function$;

create or replace function public.caixa_ver() returns jsonb language plpgsql stable security definer set search_path to '' as $function$
begin if not public.tem_acesso() then return null; end if;
  return jsonb_build_object('primeiro',not exists(select 1 from public.caixa where situacao='fechado'),
    'ultimo',(select jsonb_build_object('por',fechado_por,'em',fechado_em,'fica',fica,'lib',liberado_por,'dif',diferenca) from public.caixa where situacao='fechado' order by id desc limit 1),
    'aguardando',(select jsonb_build_object('id',id,'por',fechado_por,'em',fechado_em,'dif',diferenca,'motivo',motivo) from public.caixa where situacao='aguardando' order by id desc limit 1),
    'recusado',(select jsonb_build_object('por',liberado_por,'em',liberado_em) from public.caixa c where c.situacao='recusado' and c.id=(select max(id) from public.caixa) limit 1),
    'saidas',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'valor',valor,'motivo',motivo,'cat',categoria,'volta',volta,'troco',troco,'troco_em',troco_em,'troco_por',troco_por,'comp',comprovante is not null,'por',por,'em',em) order by em),'[]') from public.caixa_saidas where caixa_id is null),
    'banco_pend',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'valor',valor,'motivo',motivo,'por',por,'em',em) order by em),'[]') from public.caixa_saidas where caixa_id is not null and categoria='banco' and comprovante is null and em > now() - interval '15 days')); end $function$;

revoke execute on function public.caixa_saida2(numeric,text,text,boolean,text,text), public.caixa_troco(bigint,numeric,text,text), public.caixa_comprovante(bigint,text,text,text), public.caixa_comp_ver(bigint), public.caixa_esperado(text,text) from public, anon;
grant execute on function public.caixa_saida2(numeric,text,text,boolean,text,text), public.caixa_troco(bigint,numeric,text,text), public.caixa_comprovante(bigint,text,text,text), public.caixa_comp_ver(bigint), public.caixa_esperado(text,text) to authenticated;
