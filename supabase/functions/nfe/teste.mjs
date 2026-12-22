// Teste do montador da NFC-e: node --experimental-strip-types teste.mjs <venda.json> ...
import { montaNFCe, cpfValido, codPag, dentroDoPrazoCancelar, ambienteFiscal } from './monta.ts';
import fs from 'node:fs';
const cfg={cnpj:'19889796000103',csosn:'102',cfop_dentro:'5102',texto_simples:'Documento emitido por ME ou EPP optante pelo Simples Nacional.',ncm_padrao:{lente_contato:'90013000'},cest_lente_contato:'2805700'};
let falhas=0;const ok=(c,m)=>{if(!c){falhas++;console.log('FALHOU:',m);}};
ok(cpfValido('52998224725'),'cpf valido');ok(!cpfValido('11111111111'),'cpf repetido');ok(codPag('Pix',{})==='17'&&codPag('Crédito',{})==='03'&&codPag('Débito',{})==='04'&&codPag('Dinheiro',{})==='01','pagamentos');
for(const arq of process.argv.slice(2)){const r=JSON.parse(fs.readFileSync(arq,'utf8'));
  const cat={'BOMBER BRA11B':{ncm:'90031100',origem:'1'},'0VO5622 W44 55':{ncm:'90031100',origem:'0'},'RB3025':{ncm:'90041000',origem:'1'}};
  const m=montaNFCe(r,cfg,cat,{cpf:'52998224725',agora:new Date('2026-12-19T12:00:00Z')});
  const soma=m.payload?m.payload.items.reduce((t,x)=>t+x.valor_bruto-(x.valor_desconto||0),0):0;
  const pag=m.payload?m.payload.formas_pagamento.reduce((t,x)=>t+x.valor_pagamento,0):0;
  console.log('\n==',arq,'total',r.total,'itens',m.payload&&m.payload.items.length,'soma',soma.toFixed(2),'pago',pag.toFixed(2));
  console.log('problemas:',m.problemas);console.log('avisos:',m.avisos);
  if(m.payload)m.payload.items.forEach(x=>console.log(' ',x.numero_item,x.codigo_produto,'|',x.descricao,'|',x.codigo_ncm,x.quantidade_comercial,x.valor_unitario_comercial,x.valor_bruto,x.valor_desconto||0));
  ok(Math.abs(soma-r.total)<0.005,'soma = total '+arq);ok(Math.abs(pag-r.total)<0.005,'pagamento = total '+arq);ok(m.payload.data_emissao==='2026-12-19T09:00:00-03:00','data '+m.payload.data_emissao);}
/* ajustes da gerência: lente cadastrada como armação, Ray-Ban Meta, display da HB, bijuteria */
{const base=(itens,t)=>({os:'T1',total:t,pags:[{meio:'Pix',valor:t}],fiscal:{v:1,total:t,itens}});
 const cfg2={...cfg,ncm_padrao:{...cfg.ncm_padrao,bijuteria:'71171900'},ajustes:{'AC159494':{ncm:'90015000',tipo:'lente'},'0RW4011 601S1M50':{ncm:'85176299'},'20100390781':{naoVende:true,obs:'kit PDV da HB'}}};
 const cat2={'AC159494':{grupo:'Armações Acetato',ncm:'90015000'},'0RW4011 601S1M50':{grupo:'Armações Acetato/metal',ncm:'85176299'},'270':{grupo:'Jóias',ncm:null},'20100390781':{grupo:'Armações',ncm:'49111010'}};
 const it=(n,ref,tipo,v)=>({n,ref,tipo,desc:'x'+n,qtd:1,vUnit:v,vBruto:v,vDesc:0,vLiq:v,cad:'ss'});
 let m=montaNFCe(base([it(1,'AC159494','armacao',280),it(2,'0RW4011 601S1M50','armacao',4189),it(3,'270','acessorio',10)],4479),cfg2,cat2,{});
 ok(!m.problemas.length,'ajustes resolvem: '+JSON.stringify(m.problemas));ok(m.payload.items[2].codigo_ncm==='71171900','bijuteria 7117');ok(m.payload.items[1].codigo_ncm==='85176299','meta 8517');
 m=montaNFCe(base([it(1,'20100390781','armacao',199)],199),cfg2,cat2,{});ok(m.problemas.some(x=>/material de loja/.test(x)),'display HB bloqueia');}
/* forma de pagamento por configuração: real (padrão), "outros" igual ao SS, e maquininha integrada */
{const v={os:'T2',total:300,pags:[{meio:'Crédito',valor:200,parc:2,band:'Visa',aut:'123456'},{meio:'Dinheiro',valor:100}],fiscal:{v:1,total:300,itens:[{n:1,ref:'X',tipo:'armacao',desc:'Arm',qtd:1,vUnit:300,vBruto:300,vDesc:0,vLiq:300,cad:'ss',ncm:'90031100'}]}};
 let m=montaNFCe(v,cfg,{},{});ok(m.payload.formas_pagamento[0].forma_pagamento==='03'&&m.payload.formas_pagamento[0].tipo_integracao==='2','real nao integrado');
 m=montaNFCe(v,{...cfg,pag_modo:'outros'},{},{});ok(m.payload.formas_pagamento[0].forma_pagamento==='99'&&m.payload.formas_pagamento[0].descricao_pagamento==='Crédito'&&m.payload.formas_pagamento[1].forma_pagamento==='01','modo outros');
 m=montaNFCe(v,{...cfg,pag_integracao:'integrado',credenciadora:{cnpj:'01027058000191'}},{},{});const f=m.payload.formas_pagamento[0];ok(f.tipo_integracao==='1'&&f.cnpj_credenciadora==='01027058000191'&&f.bandeira_operadora==='01'&&f.numero_autorizacao==='123456'&&!m.problemas.length,'integrado '+JSON.stringify(f)+m.problemas);
 const v2=JSON.parse(JSON.stringify(v));delete v2.pags[0].aut;m=montaNFCe(v2,{...cfg,pag_integracao:'integrado',credenciadora:{cnpj:'01027058000191'}},{},{});ok(m.problemas.some(x=>/autoriza/.test(x)),'integrado sem codigo bloqueia');}
/* venda antiga sem itens */
const v=montaNFCe({os:'X',total:100,pags:[]},cfg,{});ok(v.problemas.length&&!v.payload,'venda antiga bloqueia');
/* trava de produção */
{const a=(c,l)=>{const x=ambienteFiscal(c,l);return x.amb+'/'+x.bloqueado;};
 ok(a('homologacao')==='homologacao/false'&&a(undefined)==='homologacao/false','homologacao livre');ok(a('producao')==='homologacao/true'&&a('producao','true')==='homologacao/true','producao sem segredo bloqueia');
 ok(a('homologacao','sim')==='homologacao/false','segredo sozinho nao liga producao');ok(a('producao','sim')==='producao/false','as duas chaves ligam');}
/* cancelamento: 30 min contados da autorização da Sefaz */
{const A='2026-12-22T14:00:00-03:00',c='2026-12-22T13:00:00-03:00',em=(h)=>new Date('2026-12-22T'+h+'-03:00');
 ok(dentroDoPrazoCancelar(A,c,em('14:29:59')),'29m59 da autorizacao cancela');ok(dentroDoPrazoCancelar(A,c,em('14:30:00')),'30 min cancela');ok(!dentroDoPrazoCancelar(A,c,em('14:30:01')),'30m01 bloqueia');
 ok(!dentroDoPrazoCancelar(null,c,em('13:31:00'))&&dentroDoPrazoCancelar(null,c,em('13:20:00')),'sem protocolo conta da criacao');ok(!dentroDoPrazoCancelar(null,null,em('13:20:00')),'sem data nenhuma bloqueia');}
console.log(falhas?`\n${falhas} FALHA(S)`:'\nTODOS OS TESTES OK');process.exit(falhas?1:0);
