// Teste do montador da NFC-e: node --experimental-strip-types teste.mjs <venda.json> ...
import { montaNFCe, cpfValido, codPag } from './monta.ts';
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
/* venda antiga sem itens */
const v=montaNFCe({os:'X',total:100,pags:[]},cfg,{});ok(v.problemas.length&&!v.payload,'venda antiga bloqueia');
console.log(falhas?`\n${falhas} FALHA(S)`:'\nTODOS OS TESTES OK');process.exit(falhas?1:0);
