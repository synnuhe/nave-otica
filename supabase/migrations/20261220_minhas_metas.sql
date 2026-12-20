-- 20/12/2026 (Synnuhê): "Minhas metas" no app das vendedoras. Meta do mês (nave_config 'metas') ÷ dias de trabalho dela
-- (segunda a sábado, sem as folgas da escala e sem 25/12 e 01/01) = meta do dia. Vendas por dia vêm do SS (ss_vendas);
-- o app soma as da NAVE e usa o maior dos dois para não contar duas vezes. Troféus ficam gravados (um por dia/semana/mês).
create table if not exists public.metas_trofeus (quem text not null, tipo text not null check (tipo in ('dia','semana','mes')), ref date not null,
  valor numeric, meta numeric, em timestamptz not null default now(), primary key (quem, tipo, ref));
alter table public.metas_trofeus enable row level security;
revoke all on public.metas_trofeus from anon, authenticated;

create or replace function public._func_id(p text) returns text language sql immutable as $$
  select case translate(lower(split_part(trim(coalesce(p,'')),' ',1)),'áàâãéêíóôõúç','aaaaeeiooouc')
    when 'juliana' then 'juliana' when 'glaucia' then 'glaucia' when 'sandy' then 'sandi' when 'sandi' then 'sandi'
    when 'nycole' then 'nicole' when 'nicole' then 'nicole' when 'nicoly' then 'nicole' when 'gabriele' then 'gabriele' when 'gabriela' then 'gabriele'
    when 'gabi' then 'gabriele' when 'rubia' then 'mae' when 'synnuhe' then 'pai' else null end $$;

create or replace function public.minhas_metas(p_quem text, p_mes text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare a date; b date; v jsonb; k text; m jsonb; meta numeric;
begin
  if not public.tem_acesso() then return null; end if;
  if p_quem not in ('juliana','glaucia','sandi','nicole','gabriele') or p_mes !~ '^\d{4}-\d{2}$' then return jsonb_build_object('erro','dados'); end if;
  a := (p_mes||'-01')::date; b := (a + interval '1 month - 1 day')::date;
  select valor into v from public.nave_config where chave='metas';
  select max(x) into k from jsonb_object_keys(coalesce(v,'{}'::jsonb)) x where x ~ '^\d{4}-\d{2}$' and x <= p_mes;
  m := case when k is null then null else v->k end;
  meta := coalesce((m->>p_quem)::numeric, (m->>'padrao')::numeric, 120000);
  return jsonb_build_object('mes', p_mes, 'meta', meta,
    'folgas', (select coalesce(jsonb_agg(data order by data),'[]') from public.escala_folga where quem=p_quem and data between a and b),
    'ss', (select coalesce(jsonb_object_agg(d, jsonb_build_array(t, n)),'{}') from (select data d, round(sum(coalesce(valor,liq,0)),2) t, count(*) filter (where coalesce(valor,liq,0)>0) n from public.ss_vendas
            where data between a and b and public._func_id(funcionaria)=p_quem group by data) z),
    'trofeus', (select coalesce(jsonb_agg(jsonb_build_object('tipo',tipo,'ref',ref,'valor',valor) order by ref),'[]') from public.metas_trofeus where quem=p_quem and ref between a - 6 and b),
    'ss_em', (select max(quando) from public.ss_importacoes));
end $$;

create or replace function public.meta_trofeu(p_quem text, p_tipo text, p_ref date, p_valor numeric, p_meta numeric) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if not public.tem_acesso() then return false; end if;
  if p_quem not in ('juliana','glaucia','sandi','nicole','gabriele') or p_tipo not in ('dia','semana','mes') or p_ref is null or p_ref > current_date + 1 then return false; end if;
  insert into public.metas_trofeus (quem, tipo, ref, valor, meta) values (p_quem, p_tipo, p_ref, p_valor, p_meta) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then insert into public.eventos(quem, acao, detalhes) values (p_quem, 'meta_'||p_tipo, jsonb_build_object('ref',p_ref,'valor',p_valor,'meta',p_meta)); end if;
  return n > 0;
end $$;

revoke execute on function public.minhas_metas(text,text), public.meta_trofeu(text,text,date,numeric,numeric) from public, anon;
grant execute on function public.minhas_metas(text,text), public.meta_trofeu(text,text,date,numeric,numeric) to authenticated;
revoke execute on function public._func_id(text) from public, anon, authenticated;

-- 20/12/2026 (Synnuhê): meta da equipe para o dono (quem='equipe'): meta lançada em nave_config metas[mês].equipe
-- ou a soma das metas das cinco; vendas da loja toda. salvar_meta e meta_trofeu aceitam 'equipe'. (aplicado via migração metas_equipe)
