-- Prova do brinde sem quantidade, com vendas INVENTADAS. Mesmo arquivo na réplica local e na homologação. Só define a função; quem chama roda dentro de transação DESFEITA.
-- Recebe os textos das propostas (importador, ajuste, desfazer) e devolve a lista de verificações. Nunca rodar no banco principal.
create function pg_temp.prova_brinde(p_comp text, p_aj text, p_desf text) returns jsonb language plpgsql as $prova$
declare r jsonb := '[]'; base jsonb; semb jsonb; combr jsonb; est text; imp0 text; ges0 text; imp1 text; ges1 text; v0 text; x jsonb; ref_ text; k text; ruim jsonb; n int; vend jsonb; outra jsonb; itb jsonb; dia date := (now() at time zone 'America/Sao_Paulo')::date; ds text; q0 text; q1 text;
begin
  if (select count(*) from public.ss_vendas) > 1000 then raise exception 'isto parece o banco principal: não rodo'; end if;
  if exists (select 1 from public.ss_vendas where num in (990501,990502)) then raise exception 'número de teste já usado: trocar'; end if;
  ds := to_char(dia,'DD/MM/YYYY');
  -- prepara (tudo desfeito no fim): acesso de teste, produtos inventados e o importador igual ao do principal
  if to_regclass('public.ss_rodadas') is not null then alter table public.ss_rodadas rename to ss_rodadas_guarda; end if;
  drop function if exists public.ss_situacao(); drop function if exists public._ss_situacao(timestamptz);
  execute p_comp;
  create or replace function public.tem_acesso() returns boolean language sql stable as 'select true';
  insert into public.ss_produtos(ref,descricao,grupo,grife,custo,preco,estoque,dados) values ('TST-PAGO','Produto pago inventado','Armações','Marca Teste',20,100,7,'{}'),('TST-BRINDE','Brinde inventado','Armações','Marca Teste',5,30,0,'{}');
  itb := jsonb_build_object('ref','TST-BRINDE','produto','Brinde inventado','tabela',3000,'ajuste','30,00','unit',0,'total',0);
  vend := jsonb_build_object('num',990501,'data',dia,'hora','10:00','func','Funcionária Teste','os','','valor',20000,'troca',0,'itens',jsonb_build_array(jsonb_build_object('ref','TST-PAGO','produto','Produto pago inventado','qtd',2,'tabela',10000,'ajuste','-','unit',10000,'total',20000,'desc_acres','-')),
    'pagamentos',jsonb_build_array(jsonb_build_object('tipo','C','forma','Pix','valor',15000,'lancamento',ds,'credito',ds,'natureza','Venda','descricao',''),jsonb_build_object('tipo','C','forma','Dinheiro','valor',5000,'lancamento',ds,'credito',ds,'natureza','Venda','descricao','')));
  create function pg_temp.pac(vs jsonb, d date) returns text language sql as $f$ select jsonb_build_object('estado','OK','de',d,'ate',d,'canceladas','[]'::jsonb,'vendas',vs,'resumo',jsonb_build_object('n',jsonb_array_length(vs),'liquido',(select sum((y->>'valor')::numeric) from jsonb_array_elements(vs) y),'trocas',0,'fora',0,'bruto',(select sum(coalesce((i->>'qtd')::numeric,0)*(i->>'unit')::numeric) from jsonb_array_elements(vs) y, jsonb_array_elements(y->'itens') i)))::text $f$;
  create function pg_temp.imp(t text, l text) returns jsonb language sql volatile as $f$ select public.ss_importa_completa(t, encode(sha256(convert_to(t,'UTF8')),'hex'), l) $f$;
  -- tudo o que a Gestão mostra a partir das vendas do SS
  create function pg_temp.telas(d date) returns jsonb language sql volatile as $f$ select jsonb_build_object('mes',public._sg_ges_mes(extract(year from d)::int,extract(month from d)::int),'comissoes',public._sg_ges_comissoes(extract(year from d)::int,extract(month from d)::int),'ranking',public._sg_ges_corrida(d,d),'vendas',public._sg_ges_vendas(d,d),'precos',public._sg_ges_fin_precos(),'estoque',public.ges_estoque()) $f$;
  create function pg_temp.dados() returns text language sql volatile as $f$ select md5(coalesce((select string_agg(t::text,'|' order by num) from public.ss_vendas t),'')||coalesce((select string_agg(t::text,'|' order by id) from public.ss_vendas_itens t),'')||coalesce((select string_agg(t::text,'|' order by id) from public.ss_vendas_pagamentos t),'')) $f$;
  create function pg_temp.ok(c boolean, m text) returns jsonb language sql as $f$ select jsonb_build_array(jsonb_build_object(case when c is true then 'ok' else 'FALHOU' end, m)) $f$;
  select md5(string_agg(t::text,'|' order by ref)) into est from public.ss_produtos t;
  select md5(prosrc) into imp0 from pg_proc where oid='public.ss_importa_completa(text,text,text)'::regprocedure; select md5(prosrc) into ges0 from pg_proc where oid='public.ges_estoque()'::regprocedure;
  v0 := pg_temp.dados();
  -- 1. função atual: recusa a cópia inteira
  outra := jsonb_set(vend,'{itens}',(vend->'itens')||itb);
  x := pg_temp.imp(pg_temp.pac(jsonb_build_array(outra),dia),'T0'); r := r || pg_temp.ok(x->>'tipo'='DADOS_AUSENTES' and pg_temp.dados()=v0,'hoje: um brinde sem quantidade recusa a cópia inteira, nada gravado');
  -- 2. a mesma venda SEM o brinde é a régua dos valores; depois volta
  begin
    x := pg_temp.imp(pg_temp.pac(jsonb_build_array(vend),dia),'T1'); if x->>'estado'<>'OK' then raise exception 'regua: %',x; end if; semb := pg_temp.telas(dia); raise exception 'volta' using errcode='P0099';
  exception when sqlstate 'P0099' then null; end;
  base := pg_temp.telas(dia);
  r := r || pg_temp.ok((select bool_and(semb->z is distinct from base->z) from unnest(array['mes','comissoes','ranking','vendas','estoque']) z),'a régua é de verdade: a venda sem brinde muda essas telas');
  execute p_aj; select md5(prosrc) into imp1 from pg_proc where oid='public.ss_importa_completa(text,text,text)'::regprocedure; select md5(prosrc) into ges1 from pg_proc where oid='public.ges_estoque()'::regprocedure;
  r := r || pg_temp.ok(imp1<>imp0 and ges1<>ges0,'ajuste aplicado nas duas funções') || pg_temp.ok(pg_temp.telas(dia)=base,'aplicar o ajuste não muda nenhum número da Gestão');
  -- 3. recusas
  for k, ruim in select * from (values ('valor unitário e total com valor', itb||'{"unit":5000,"total":5000}'), ('unitário zero, total com valor', itb||'{"unit":0,"total":5000}'), ('unitário com valor, total zero', itb||'{"unit":5000,"total":0}'), ('sem valor unitário', itb-'unit'), ('sem total', itb-'total'), ('sem produto', itb||'{"produto":""}')) z(a,b) loop
    x := pg_temp.imp(pg_temp.pac(jsonb_build_array(jsonb_set(vend,'{itens}',(vend->'itens')||ruim)),dia),'R'); r := r || pg_temp.ok(x->>'tipo'='DADOS_AUSENTES' and pg_temp.dados()=v0,'sem quantidade, '||k||': recusado, nada gravado');
  end loop;
  -- 4. entra em branco
  x := pg_temp.imp(pg_temp.pac(jsonb_build_array(outra),dia),'T2'); r := r || pg_temp.ok(x->>'estado'='OK' and x->'situacao'->>'COMPLETA'='1','brinde sem quantidade: a venda entra e fecha com o SS');
  r := r || pg_temp.ok((select count(*)=1 and bool_and(qtd is null and unit=0 and total=0 and dados->'qtd'='null'::jsonb) from public.ss_vendas_itens where ref='TST-BRINDE'),'a quantidade fica em branco na coluna e no registro original (nem 0, nem 1)');
  r := r || pg_temp.ok((select valor=200 and liq=200 from public.ss_vendas where num=990501) and (select sum(total)=200 and sum(qtd)=2 from public.ss_vendas_itens where venda=990501) and (select sum(valor)=200 and count(*)=2 from public.ss_vendas_pagamentos where venda=990501),'total da venda, itens e as duas formas de pagamento exatos');
  combr := pg_temp.telas(dia);
  foreach k in array array['mes','comissoes','ranking','vendas','precos'] loop r := r || pg_temp.ok(combr->k=semb->k,'Gestão, '||k||': idêntico à mesma venda sem o brinde'); end loop;
  r := r || pg_temp.ok((combr->'estoque')-'foto'=(semb->'estoque')-'foto','Gestão, estoque: giro, mais vendidos e repor idênticos à venda sem o brinde (não inventa 1)');
  r := r || pg_temp.ok((select md5(string_agg(t::text,'|' order by ref)) from public.ss_produtos t)=est,'estoque dos produtos não mexe');
  r := r || pg_temp.ok(public.ss_venda_detalhe(990501)->'itens'->1->'qtd'='null'::jsonb and public.ss_venda_detalhe(990501)->>'valor'='200.00','detalhe da venda entrega a quantidade em branco ao app');
  -- 5. repetir; e o SS mostrar depois a quantidade
  v0 := pg_temp.dados(); for n in 1..3 loop x := pg_temp.imp(pg_temp.pac(jsonb_build_array(outra),dia),'T3'); end loop; r := r || pg_temp.ok(x->>'estado'='OK' and x->>'vendas_novas'='0' and x->>'itens'='0' and x->>'pagamentos'='0' and pg_temp.dados()=v0,'repetir 3 vezes: nada duplica nem muda');
  x := pg_temp.imp(pg_temp.pac(jsonb_build_array(jsonb_set(vend,'{itens}',(vend->'itens')||(itb||'{"qtd":3}'))),dia),'T4'); r := r || pg_temp.ok(x->>'estado'='OK' and pg_temp.dados()=v0,'se a quantidade aparecer depois, o registro antigo não é alterado sozinho (fica em branco até correção autorizada)');
  -- 6. quantidade conhecida continua igual
  begin
    x := pg_temp.imp(pg_temp.pac(jsonb_build_array(outra, jsonb_set(jsonb_set(vend,'{num}','990502'),'{itens}',(vend->'itens')||(itb||'{"qtd":3}'))),dia),'T5'); q0 := x->>'estado'||'/'||(select qtd from public.ss_vendas_itens where venda=990502 and ref='TST-BRINDE')||'/'||(select y->>'q' from jsonb_array_elements(public.ges_estoque()->'top') y where y->>'ref'='TST-BRINDE'); raise exception 'volta' using errcode='P0099';
  exception when sqlstate 'P0099' then null; end;
  r := r || pg_temp.ok(q0='OK/3/3','brinde com quantidade visível: grava e conta a quantidade real');
  -- 7. desfazer com registro já importado, tentar de novo, reaplicar
  execute p_desf;
  r := r || pg_temp.ok((select md5(prosrc) from pg_proc where oid='public.ss_importa_completa(text,text,text)'::regprocedure)=imp0,'desfazer: importador volta idêntico ao original') || pg_temp.ok(pg_temp.dados()=v0,'desfazer: as vendas já importadas continuam gravadas e iguais') || pg_temp.ok(pg_temp.telas(dia)=combr,'desfazer: a Gestão continua sem unidade inventada');
  x := pg_temp.imp(pg_temp.pac(jsonb_build_array(outra),dia),'T6'); r := r || pg_temp.ok(x->>'tipo'='DADOS_AUSENTES' and pg_temp.dados()=v0,'depois de desfazer: período com brinde volta a ser recusado, sem perder nem duplicar');
  x := pg_temp.imp(pg_temp.pac(jsonb_build_array(jsonb_set(vend,'{itens}',(vend->'itens')||(itb||'{"qtd":3}'))),dia),'T7'); r := r || pg_temp.ok(x->>'estado'='OK' and pg_temp.dados()=v0,'depois de desfazer: com a quantidade informada, aceita sem duplicar');
  -- 8. sem registro em branco, o desfazer devolve tudo
  delete from public.ss_vendas_itens where venda=990501; delete from public.ss_vendas_pagamentos where venda=990501; delete from public.ss_vendas where num=990501;
  execute p_aj; r := r || pg_temp.ok((select md5(prosrc) from pg_proc where oid='public.ss_importa_completa(text,text,text)'::regprocedure)=imp1 and (select md5(prosrc) from pg_proc where oid='public.ges_estoque()'::regprocedure)=ges1,'reaplicar depois de desfazer: mesmas funções da primeira vez');
  execute p_desf;
  r := r || pg_temp.ok((select md5(prosrc) from pg_proc where oid='public.ss_importa_completa(text,text,text)'::regprocedure)=imp0 and (select md5(prosrc) from pg_proc where oid='public.ges_estoque()'::regprocedure)=ges0,'reaplicar e desfazer sem registro em branco: as duas funções idênticas às originais');
  return jsonb_build_object('total',jsonb_array_length(r),'falhas',(select count(*) from jsonb_array_elements(r) y where y ? 'FALHOU'),'importador_antes',imp0,'estoque_antes',ges0,'provas',r);
end $prova$;
