/* OS FICTÍCIAS do roteiro da NAVE TESTE (01/01/2027). SOMENTE no banco de homologação. Rodar de novo devolve as três ao estado inicial. As fotos são desenhos. */
do $t$ declare b text := 'https://raw.githubusercontent.com/synnuhe/nave-otica/fc20f64d79c27868056506599d46f632fc45e98a/testes/homolog/'; r text; c text; h bigint := (extract(epoch from now())*1000)::bigint - 400*86400000::bigint; i record; begin
  if not exists(select 1 from pg_namespace where nspname='guardian') or (select count(*) from public.ss_vendas) > 100 then raise exception 'NAO E A HOMOLOGACAO'; end if;
  create extension if not exists http with schema extensions;
  r := 'data:image/jpeg;base64,'||replace(encode(extensions.text_to_bytea((extensions.http_get(b||'foto_rosto.jpg')).content),'base64'),E'\n','');
  c := 'data:image/jpeg;base64,'||replace(encode(extensions.text_to_bytea((extensions.http_get(b||'foto_receita.jpg')).content),'base64'),E'\n','');
  if length(r) < 100000 or length(c) < 100000 then raise exception 'foto nao veio inteira: % %', length(r), length(c); end if;
  for i in select * from (values ('OSTT7001','TESTE LABORATORIO',1,500,500), ('OSTT7002','TESTE CONCLUIDA',3,500,500), ('OSTT7003','TESTE RECEBER',3,500,100)) v(os,nome,st,total,pago) loop
    insert into public.registros(os,dados,atualizado_por,aparelho) values (i.os, jsonb_build_object('v',2,'os',i.os,'sub',jsonb_build_array(i.os||'HO1'),'avulsos','[]'::jsonb,'cli',jsonb_build_object('nome',i.nome,'tel','(00) 00000-0000','cpf',''),'dona','juliana','fin','juliana','comissao',true,'data',h,'canal','varejo',
      'itens',jsonb_build_array(jsonb_build_array('Lentes',i.total)),'bruto',i.total,'desc',0,'promo',0,'total',i.total,'pags',jsonb_build_array(jsonb_build_object('meio','Pix','valor',i.pago)),'etapa',case when i.st=3 then 4 else 1 end,'entregue',i.st=3,'grau',true,'nf',true,'ex',false,'hist','[]'::jsonb,'impressoes','[]'::jsonb,
      'fotos',jsonb_build_array(r),'recFotos',jsonb_build_array(c),'rx','OD -1,25 · OE -1,00','med','','lente','Lente fictícia','arm','Armação fictícia','eventos',jsonb_build_array(jsonb_build_array(h,'Venda concluída por Juliana')),
      'fichas',jsonb_build_array(jsonb_build_object('os',i.os,'sub',i.os||'HO1','st',i.st,'fab','HO','produto','Lente fictícia','familia','','cliente',i.nome,'log','[]'::jsonb,'tLab',h+86400000,'tEnt',case when i.st=3 then to_jsonb(h+864000000) end,'rx','{"OD":{"esf":"-1,25","cil":"-0,50","eixo":"90","add":""},"OE":{"esf":"-1,00","cil":"-0,75","eixo":"85","add":""}}'::jsonb,'md','{"dnpOd":"31,0","dnpOe":"31,5","altOd":"18","altOe":"18","h":"52","v":"38","d":"54","p":"18"}'::jsonb)),
      'fiscal','{"v":1,"itens":[{"n":1,"desc":"Item fictício","vLiq":500,"qtd":1}],"total":500,"soma":500,"alerta":"","pend":[]}'::jsonb), 'Roteiro de teste', 'roteiro')
    on conflict (os) do update set dados = excluded.dados, atualizado_por = excluded.atualizado_por, aparelho = excluded.aparelho;
  end loop; end $t$;
