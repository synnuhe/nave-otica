-- SS-003 (23/12/2026): importação das vendas do SS COM itens e pagamentos. PROPOSTA: só aplicar com OK do Synnuhê.
-- Regras: rodar de novo não duplica; venda existente nunca é alterada nem apagada; nada é presumido.
-- Itens e pagamentos só entram se a soma de cada um fechar com o valor da venda. O que não fecha vai para conferência humana.
-- Desfazer: drop function public.ss_importa_completa(jsonb,text); drop table public.ss_reconciliacao;  (os itens importados ficam marcados com dados->>'lote')
create table public.ss_reconciliacao (
  num int primary key, situacao text not null, detalhe jsonb not null default '{}', lote text not null, em timestamptz not null default now()
);
alter table public.ss_reconciliacao enable row level security;
revoke all on public.ss_reconciliacao from public, anon, authenticated;

create function public.ss_importa_completa(p jsonb, p_lote text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare x jsonb; v public.ss_vendas; n int; val numeric; si numeric; sp numeric; ti int; tp int; s text; novas int := 0; it int := 0; pg int := 0; r jsonb := '{}';
begin
  if jsonb_typeof(p) <> 'array' or coalesce(p_lote,'') = '' then raise exception 'lista ou lote inválido'; end if;
  perform pg_catalog.pg_advisory_xact_lock(20261223);                       -- duas rodadas ao mesmo tempo: a segunda espera
  for x in select * from jsonb_array_elements(p) loop
    n := (x->>'num')::int; val := (x->>'valor')::numeric;
    if n is null or val is null or x->>'data' is null then raise exception 'venda sem número, valor ou data: nada foi gravado'; end if;
    select coalesce(sum((i->>'total')::numeric),0), count(*) into si, ti from jsonb_array_elements(coalesce(x->'itens','[]')) i;
    select coalesce(sum((q->>'valor')::numeric),0), count(*) into sp, tp from jsonb_array_elements(coalesce(x->'pagamentos','[]')) q;
    select * into v from public.ss_vendas z where z.num = n;
    if not found then
      insert into public.ss_vendas(num,data,hora,cliente,funcionaria,valor,liq,os_ids,obs,dados)
      values (n,(x->>'data')::date,x->>'hora',nullif(x->>'cliente',''),x->>'func',val,val,coalesce(x->>'os',''),nullif(x->>'obs',''),(x - 'itens' - 'pagamentos') || jsonb_build_object('fonte','lista_ss_completa','lote',p_lote));
      novas := novas + 1;
    elsif abs(coalesce(v.valor,v.liq,0) - val) > 0.01 or v.data <> (x->>'data')::date then
      s := 'VALOR OU DATA MUDOU NO SS';                                     -- só avisa; a venda gravada fica como está
      insert into public.ss_reconciliacao values (n,s,jsonb_build_object('nave',coalesce(v.valor,v.liq),'ss',val,'data_nave',v.data,'data_ss',x->>'data'),p_lote)
        on conflict (num) do update set situacao=excluded.situacao, detalhe=excluded.detalhe, lote=excluded.lote, em=now();
      r := jsonb_set(r, array[s], to_jsonb(coalesce((r->>s)::int,0)+1)); continue;
    end if;
    s := 'COMPLETA';
    if ti = 0 or abs(si - val) > 0.01 then s := 'ITENS NAO FECHAM';
    elsif not exists (select 1 from public.ss_vendas_itens i where i.venda = n) then
      insert into public.ss_vendas_itens(venda,data,ref,produto,qtd,unit,total,funcionaria,dados)
      select n,(x->>'data')::date,nullif(i->>'ref',''),i->>'produto',(i->>'qtd')::numeric,(i->>'unit')::numeric,(i->>'total')::numeric,x->>'func',i || jsonb_build_object('lote',p_lote) from jsonb_array_elements(x->'itens') i;
      get diagnostics ti = row_count; it := it + ti;
    end if;
    if tp = 0 or abs(sp - val) > 0.01 then s := case s when 'COMPLETA' then 'PAGAMENTOS NAO FECHAM' else 'ITENS E PAGAMENTOS NAO FECHAM' end;
    elsif not exists (select 1 from public.ss_vendas_pagamentos q where q.venda = n) then
      insert into public.ss_vendas_pagamentos(venda,forma,valor,lancamento,dt,dados)
      select n,q->>'forma',(q->>'valor')::numeric,q->>'lancamento',to_date(q->>'lancamento','DD/MM/YYYY'),q || jsonb_build_object('lote',p_lote) from jsonb_array_elements(x->'pagamentos') q;
      get diagnostics tp = row_count; pg := pg + tp;
    end if;
    insert into public.ss_reconciliacao values (n,s,jsonb_build_object('valor',val,'itens',si,'pagamentos',sp),p_lote)
      on conflict (num) do update set situacao=excluded.situacao, detalhe=excluded.detalhe, lote=excluded.lote, em=now();
    r := jsonb_set(r, array[s], to_jsonb(coalesce((r->>s)::int,0)+1));
  end loop;
  insert into public.ss_importacoes(quando,fonte,linhas,corte,obs) values (now(),'vendas_completa',novas,p_lote,format('%s vendas novas, %s itens, %s pagamentos',novas,it,pg));
  return jsonb_build_object('vendas_novas',novas,'itens',it,'pagamentos',pg,'situacao',r);
end $$;
revoke all on function public.ss_importa_completa(jsonb,text) from public, anon, authenticated;
