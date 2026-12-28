-- SS-003 (23/12/2026): importação das vendas do SS COM itens e pagamentos, com registro de cada rodada. PROPOSTA: só aplicar com OK do Synnuhê.
-- Regras: rodar de novo não duplica; venda, item ou pagamento que já existe nunca é alterado nem apagado; nada é presumido.
-- Rodada que não bate com o resumo do próprio SS é FALHA e não grava venda nenhuma. Toda rodada, boa ou ruim, fica em ss_rodadas.
-- Desfazer: PROPOSTA_20261223_ss_importacao_DESFAZER.sql
create table public.ss_reconciliacao (
  num int primary key, situacao text not null, detalhe jsonb not null default '{}', lote text not null, em timestamptz not null default now()
);
create table public.ss_rodadas (
  id bigint generated always as identity primary key, em timestamptz not null default clock_timestamp(), lote text not null, de date, ate date,
  estado text not null check (estado in ('OK','FALHA')), tipo text, motivo text, lidas int not null default 0, novas int not null default 0,
  itens int not null default 0, pagamentos int not null default 0, pendentes int not null default 0, resumo jsonb, clientes_antes jsonb
);
-- Porta de entrega: o navegador que lê o SS entrega o pacote direto aqui, com uma senha de uso único que vence em 15 minutos.
-- Entregar NÃO grava venda: o pacote fica guardado até ser conferido por ss_importa_completa. Ninguém lê por esta porta.
create table public.ss_entrada (
  id bigint generated always as identity primary key, senha_sha text not null unique, criada timestamptz not null default now(), vence timestamptz not null default now() + interval '15 minutes', entregue timestamptz, texto text
);
alter table public.ss_entrada enable row level security;
revoke all on public.ss_entrada from public, anon, authenticated;
alter table public.ss_reconciliacao enable row level security;
alter table public.ss_rodadas enable row level security;
revoke all on public.ss_reconciliacao, public.ss_rodadas from public, anon, authenticated;

-- p_texto: o pacote exato devolvido por naveLeVendasSS; p_sha: a conferência dele (uma letra trocada na cópia = FALHA).
create function public.ss_importa_completa(p_texto text, p_sha text, p_lote text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare p jsonb; x jsonb; v public.ss_vendas; n int; val numeric; tro numeric; si numeric; sp numeric; ti int; tp int; ei numeric; ep numeric; ni int; np int; s text; cli jsonb;
  novas int := 0; it int := 0; pg int := 0; pend int; tipo_ text; motivo_ text; r jsonb := '{}'; res jsonb; de_ date; ate_ date; lidas_ int := 0;
begin
  if coalesce(p_lote,'') = '' then raise exception 'lote vazio'; end if;
  perform pg_catalog.pg_advisory_xact_lock(20261223);                       -- duas rodadas ao mesmo tempo: a segunda espera
  begin
    if p_texto is null or p_sha is distinct from encode(pg_catalog.sha256(convert_to(p_texto,'UTF8')),'hex') then tipo_ := 'COPIA_ALTERADA'; motivo_ := 'o pacote chegou diferente do que foi lido no SS'; raise exception 'falha'; end if;
    p := p_texto::jsonb; de_ := (p->>'de')::date; ate_ := (p->>'ate')::date; res := p->'resumo';
    if p->>'estado' is distinct from 'OK' then tipo_ := coalesce(p->>'tipo','SEM_DADOS'); motivo_ := coalesce(p->>'motivo','a leitura terminou sem dados'); raise exception 'falha'; end if;
    if jsonb_typeof(p->'vendas') is distinct from 'array' or res->>'n' is null or de_ is null or ate_ is null then tipo_ := 'SEM_DADOS'; motivo_ := 'pacote sem vendas, resumo ou período'; raise exception 'falha'; end if;
    lidas_ := jsonb_array_length(p->'vendas');
    if lidas_ <> (res->>'n')::int or lidas_ <> (select count(distinct y->>'num') from jsonb_array_elements(p->'vendas') y) then tipo_ := 'INTERROMPIDA'; motivo_ := format('o SS diz %s vendas e chegaram %s', res->>'n', lidas_); raise exception 'falha'; end if;
    if exists (select 1 from jsonb_array_elements(p->'vendas') y where y->>'num' is null or y->>'valor' is null or (y->>'data')::date is null or (y->>'data')::date not between de_ and ate_
        or (y->>'curta' is null and (y->>'func' is null or jsonb_typeof(y->'itens') is distinct from 'array' or jsonb_typeof(y->'pagamentos') is distinct from 'array'
          or exists (select 1 from jsonb_array_elements(y->'itens') i where i->>'qtd' is null or i->>'unit' is null or i->>'total' is null or coalesce(i->>'produto','') = '')
          or exists (select 1 from jsonb_array_elements(y->'pagamentos') q where q->>'valor' is null or q->>'lancamento' is null or coalesce(q->>'forma','') = ''))))
      then tipo_ := 'DADOS_AUSENTES'; motivo_ := 'venda, item ou pagamento sem dado obrigatório'; raise exception 'falha'; end if;
    if lidas_ > 0 then                                                      -- confere de novo aqui, sem confiar no navegador (valores em centavos)
      select string_agg(k || ': SS ' || coalesce(round(a/100,2)::text,'?') || ', veio ' || round(b/100,2), '; ') into motivo_ from (
        select 'liquido' k, (res->>'liquido')::numeric a, sum((y->>'valor')::numeric) b from jsonb_array_elements(p->'vendas') y
        union all select 'trocas', (res->>'trocas')::numeric, sum(coalesce((y->>'troca')::numeric,0)) from jsonb_array_elements(p->'vendas') y
        union all select 'bruto', (res->>'bruto')::numeric, sum(coalesce((y->>'bruto')::numeric,(select sum(round((i->>'qtd')::numeric*(i->>'unit')::numeric)) from jsonb_array_elements(y->'itens') i))) from jsonb_array_elements(p->'vendas') y
        union all select 'recebido fora do período', (res->>'fora')::numeric, sum(coalesce((y->>'fora')::numeric,(select sum((q->>'valor')::numeric) from jsonb_array_elements(y->'pagamentos') q where to_date(q->>'lancamento','DD/MM/YYYY') < de_),0)) from jsonb_array_elements(p->'vendas') y) z where a is distinct from b;
      if motivo_ is not null then tipo_ := 'DIVERGENCIA'; raise exception 'falha'; end if;
    end if;
    tipo_ := 'ERRO_NA_GRAVACAO';                                            -- daqui em diante, qualquer erro desfaz a rodada inteira
    for x in select * from jsonb_array_elements(p->'vendas') loop
      n := (x->>'num')::int; val := round((x->>'valor')::numeric/100,2); tro := round(coalesce((x->>'troca')::numeric,0)/100,2);
      select * into v from public.ss_vendas z where z.num = n;
      if found and (abs(coalesce(v.valor,v.liq,0) - val) > 0.001 or v.data <> (x->>'data')::date) then s := 'VALOR OU DATA MUDOU NO SS';   -- só avisa
        res := jsonb_build_object('nave',coalesce(v.valor,v.liq),'ss',val,'data_nave',v.data,'data_ss',x->>'data');
      else
        if not found then
          if x->>'curta' is not null then motivo_ := 'venda ' || n || ' veio resumida e não existe na NAVE'; raise exception 'falha'; end if;
          insert into public.ss_vendas(num,data,hora,cliente,funcionaria,valor,liq,os_ids,obs,dados)
          values (n,(x->>'data')::date,x->>'hora',nullif(x->>'cliente',''),x->>'func',val,val,coalesce(x->>'os',''),nullif(x->>'obs',''),(x - 'itens' - 'pagamentos') || jsonb_build_object('valor',val,'troca',tro,'fonte','lista_ss_completa','lote',p_lote));
          novas := novas + 1;
        end if;
        select coalesce(sum(i.total),0), count(*) into ei, ni from public.ss_vendas_itens i where i.venda = n;
        select coalesce(sum(q.valor),0), count(*) into ep, np from public.ss_vendas_pagamentos q where q.venda = n;
        if x->>'curta' is null then
          select coalesce(sum((i->>'total')::numeric),0)/100, count(*) into si, ti from jsonb_array_elements(x->'itens') i;
          select coalesce(sum((q->>'valor')::numeric),0)/100, count(*) into sp, tp from jsonb_array_elements(x->'pagamentos') q;
          if ni = 0 and ti > 0 and si = val + tro then                       -- item inteiro: o que o cliente pagou + o crédito de troca usado
            insert into public.ss_vendas_itens(venda,data,ref,produto,qtd,unit,total,funcionaria,dados)
            select n,(x->>'data')::date,nullif(i->>'ref',''),i->>'produto',(i->>'qtd')::numeric,round((i->>'unit')::numeric/100,2),round((i->>'total')::numeric/100,2),x->>'func',
              jsonb_build_object('qtd',(i->>'qtd')::numeric,'ref',i->>'ref','data',x->>'data','unit',round((i->>'tabela')::numeric/100,2),'unit_liq',round((i->>'unit')::numeric/100,2),'total',round((i->>'total')::numeric/100,2),'venda',n,'ajuste',i->>'ajuste','desc_acres',i->>'desc_acres','produto',i->>'produto','funcionaria',x->>'func','lote',p_lote)
            from jsonb_array_elements(x->'itens') with ordinality o(i,ord) order by ord;
            it := it + ti; ei := si; ni := ti;
          end if;
          if np = 0 and tp > 0 and sp = val then
            insert into public.ss_vendas_pagamentos(venda,forma,valor,lancamento,dt,dados)
            select n,q->>'forma',round((q->>'valor')::numeric/100,2),q->>'lancamento',to_date(q->>'lancamento','DD/MM/YYYY'),(q || jsonb_build_object('valor',round((q->>'valor')::numeric/100,2),'venda',n,'lote',p_lote))
            from jsonb_array_elements(x->'pagamentos') with ordinality o(q,ord) order by ord;
            pg := pg + tp; ep := sp; np := tp;
          end if;
        end if;
        s := case when ei = val + tro and ni > 0 and ep = val and (np > 0 or val = 0) then 'COMPLETA' when ei <> val + tro or ni = 0 then case when ep <> val then 'ITENS E PAGAMENTOS NAO FECHAM' else 'ITENS NAO FECHAM' end else 'PAGAMENTOS NAO FECHAM' end;
        res := jsonb_build_object('valor',val,'troca',tro,'itens',ei,'pagamentos',ep);
      end if;
      insert into public.ss_reconciliacao values (n,s,res,p_lote) on conflict (num) do update set situacao=excluded.situacao, detalhe=excluded.detalhe, lote=excluded.lote, em=now();
      r := jsonb_set(r, array[s], to_jsonb(coalesce((r->>s)::int,0)+1));
    end loop;
    -- contagem de compras do cadastro, igual à rotina antiga; o valor de antes fica guardado para o desfazer
    with k as (select lower(z.cliente) c, count(*) q, sum(coalesce(z.valor,z.liq)) t, max(z.data) u from public.ss_vendas z
        where lower(z.cliente) in (select lower(z2.cliente) from public.ss_vendas z2 where z2.dados->>'lote' = p_lote and z2.dados->>'fonte' = 'lista_ss_completa' and z2.cliente is not null) group by 1),
      a as (select c.ss_id id, c.n_vendas, c.total_vendas, c.ultima_venda, k.q, k.t, k.u from public.ss_clientes c join k on k.c = lower(c.nome) where c.n_vendas is null or c.n_vendas < k.q),
      m as (update public.ss_clientes c set n_vendas = a.q, total_vendas = a.t, ultima_venda = a.u::timestamptz from a where c.ss_id = a.id returning a.id)
    select jsonb_agg(jsonb_build_object('id',a.id,'n',a.n_vendas,'t',a.total_vendas,'u',a.ultima_venda)) into cli from a where (select count(*) from m) >= 0;
    -- venda que a NAVE tem no período e o SS não lista mais: só avisa, nunca apaga
    for n, s in select z.num, case when p->'canceladas' @> to_jsonb(z.num) then 'CANCELADA NO SS' else 'NAO ESTA MAIS NO SS' end from public.ss_vendas z
        where z.data between de_ and ate_ and not exists (select 1 from jsonb_array_elements(p->'vendas') y where (y->>'num')::int = z.num) loop
      insert into public.ss_reconciliacao values (n,s,'{}',p_lote) on conflict (num) do update set situacao=excluded.situacao, detalhe=excluded.detalhe, lote=excluded.lote, em=now();
      r := jsonb_set(r, array[s], to_jsonb(coalesce((r->>s)::int,0)+1));
    end loop;
    tipo_ := null; motivo_ := null;
  exception when others then
    if sqlerrm <> 'falha' then motivo_ := left(sqlstate || ' ' || sqlerrm, 300); tipo_ := coalesce(tipo_,'PACOTE_INVALIDO'); end if;
    novas := 0; it := 0; pg := 0; r := '{}';
  end;
  select count(*) into pend from public.ss_reconciliacao c where c.situacao <> 'COMPLETA';
  insert into public.ss_rodadas(lote,de,ate,estado,tipo,motivo,lidas,novas,itens,pagamentos,pendentes,resumo,clientes_antes)
  values (p_lote,de_,ate_,case when tipo_ is null then 'OK' else 'FALHA' end,tipo_,motivo_,lidas_,novas,it,pg,pend,case when p is not null then p->'resumo' end,case when tipo_ is null then cli end);
  if tipo_ is null then insert into public.ss_importacoes(quando,fonte,linhas,corte,obs) values (now(),'vendas_completa',novas,p_lote,format('%s vendas novas, %s itens, %s pagamentos, %s pendentes',novas,it,pg,pend)); end if;
  return jsonb_build_object('estado',case when tipo_ is null then 'OK' else 'FALHA' end,'tipo',tipo_,'motivo',motivo_,'lidas',lidas_,'vendas_novas',novas,'itens',it,'pagamentos',pg,'pendentes',pend,'situacao',r);
end $$;

create function public.ss_abre_entrada() returns text language plpgsql security invoker set search_path = '' as $$
declare k text := encode(extensions.gen_random_bytes(32),'hex');
begin
  delete from public.ss_entrada where criada < now() - interval '1 day';
  insert into public.ss_entrada(senha_sha) values (encode(pg_catalog.sha256(convert_to(k,'UTF8')),'hex')); return k;
end $$;
create function public.ss_entrega(p_senha text, p_texto text) returns text language plpgsql security definer set search_path = '' as $$
declare i bigint;
begin
  if p_senha is null or length(p_senha) <> 64 or p_texto is null or octet_length(p_texto) > 6000000 then return 'recusado'; end if;
  update public.ss_entrada e set entregue = now(), texto = p_texto where e.senha_sha = encode(pg_catalog.sha256(convert_to(p_senha,'UTF8')),'hex') and e.entregue is null and e.vence > now() returning e.id into i;
  return case when i is null then 'recusado' else 'entregue' end;
end $$;
-- p_sha é a conferência mostrada por quem leu o SS, não a que veio junto do pacote. Pacote aceito é apagado (tem nome de cliente).
create function public.ss_importa_entrada(p_senha text, p_sha text, p_lote text) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare e public.ss_entrada; r jsonb;
begin
  select * into e from public.ss_entrada z where z.senha_sha = encode(pg_catalog.sha256(convert_to(p_senha,'UTF8')),'hex');
  r := public.ss_importa_completa(e.texto, p_sha, p_lote);
  if r->>'estado' = 'OK' then update public.ss_entrada z set texto = null where z.id = e.id; end if;
  return r;
end $$;

-- O que a Gestão mostra: as vendas do SS estão em dia? No expediente (seg. a sáb., 10h às 19h30) cobra rodada boa nas últimas 2h30;
-- fora dele, cobra a do fim do último expediente. Não devolve venda, valor nem cliente.
create function public._ss_situacao(agora timestamptz) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare l timestamp := agora at time zone 'America/Sao_Paulo'; ref timestamp; ok_ timestamptz; u public.ss_rodadas; d date := l::date;
begin
  if extract(isodow from l) < 7 and l::time >= '10:00' then ref := least(l, d + time '19:30');
  else d := d - 1; while extract(isodow from d) = 7 loop d := d - 1; end loop; ref := d + time '19:30'; end if;
  select max(z.em) into ok_ from public.ss_rodadas z where z.estado = 'OK' and z.em <= agora and z.ate >= (z.em at time zone 'America/Sao_Paulo')::date;
  select * into u from public.ss_rodadas z where z.em <= agora order by z.id desc limit 1;
  return jsonb_build_object('em_dia', coalesce((ok_ at time zone 'America/Sao_Paulo') >= ref - interval '150 minutes', false), 'ultima', ok_, 'motivo', case when u.estado = 'FALHA' then u.tipo end);
end $$;
create function public.ss_situacao() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.tem_acesso() is not true then return null; end if;
  return public._ss_situacao(now());
end $$;

-- O que o Guardian pergunta. Só leitura. Terminou sem os dados = falha; calado há mais de 2h30 no expediente = falha.
create function public.ss_saude(agora timestamptz default now()) returns table (estado text, motivo text)
language plpgsql stable security invoker set search_path = '' as $$
declare u public.ss_rodadas; ok_ timestamptz; antes int; sem int;
begin
  select * into u from public.ss_rodadas z where z.em <= agora order by z.id desc limit 1;
  if u.id is null then return query select 'NAO MONITORADO', 'nenhuma rodada registrada'; return; end if;
  if u.estado = 'FALHA' then return query select 'INDISPONIVEL', 'última rodada falhou: ' || u.tipo; return; end if;
  ok_ := u.em;
  if ok_ < agora - interval '150 minutes' then return query select 'INDISPONIVEL', 'nenhuma rodada boa há mais de 2h30'; return; end if;
  select count(*) into sem from public.ss_vendas v where v.data >= (agora at time zone 'America/Sao_Paulo')::date - 14 and v.num > 0 and not exists (select 1 from public.ss_vendas_itens i where i.venda = v.num);
  if sem > 0 then return query select 'DEGRADADO', sem || ' venda(s) dos últimos 14 dias sem itens'; return; end if;
  select z.pendentes into antes from public.ss_rodadas z where z.em <= agora - interval '24 hours' order by z.id desc limit 1;
  if u.pendentes - coalesce(antes, 0) >= 5 then return query select 'DEGRADADO', 'pendências cresceram de ' || coalesce(antes,0) || ' para ' || u.pendentes; return; end if;
  return query select 'SAUDAVEL', '';
end $$;
revoke all on function public.ss_importa_completa(text,text,text), public.ss_saude(timestamptz), public.ss_abre_entrada(), public.ss_entrega(text,text), public.ss_importa_entrada(text,text,text), public._ss_situacao(timestamptz), public.ss_situacao() from public, anon, authenticated;
grant execute on function public.ss_entrega(text,text) to anon;             -- só entrega, só com a senha de uso único
grant execute on function public.ss_situacao() to authenticated;
