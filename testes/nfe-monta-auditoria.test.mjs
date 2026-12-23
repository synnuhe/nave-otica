// Auditoria 20/12/2026 — testes extras do montador da NFC-e (dados fictícios).
// Rodar: node --experimental-strip-types testes/nfe-monta-auditoria.test.mjs
import { montaNFCe } from '../supabase/functions/nfe/monta.ts';
const cfg = { cnpj: '00000000000191', csosn: '102', cfop_dentro: '5102' };
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('FALHOU:', m); } else console.log('ok  ', m); };
const it = (n, v, q = 1, extra = {}) => ({ n, ref: 'X' + n, tipo: 'armacao', desc: 'Arm ' + n, qtd: q, vBruto: v, vDesc: 0, vLiq: v, cad: 'ss', ncm: '90031100', ...extra });
const venda = (itens, total, pags) => ({ os: 'OSTE0001', total, pags, fiscal: { v: 1, total, itens } });

/* bolinha com o código do SS: o código sai na nota e o NCM continua o definido pela gerência, não o do cadastro */
{ const v = venda([it(1, 159.9, 1, { ref: '0055', cad: 'loja', ncm: null })], 159.9, [{ meio: 'Pix', valor: 159.9 }]), cat = { '0055': { ncm: '90031990', grupo: 'Armações' } };
  const x = montaNFCe(v, { ...cfg, ncm_padrao: { bolinha: '90031100' } }, cat).payload.items[0];
  ok(x.codigo_produto === '0055' && x.codigo_ncm === '90031100', 'bolinha: código do SS na nota, NCM da gerência'); }

/* A1 — quantidade > 1 sem valor unitário exato: qtd × unitário tem de bater com o valor bruto (rejeição 629 da Sefaz) */
{ const m = montaNFCe(venda([it(1, 100, 7)], 100, [{ meio: 'Pix', valor: 100 }]), cfg, {});
  const x = m.payload.items[0];
  ok(Math.abs(x.quantidade_comercial * x.valor_unitario_comercial - x.valor_bruto) <= 0.01, `A1 qtd×unit=${(x.quantidade_comercial * x.valor_unitario_comercial).toFixed(4)} bruto=${x.valor_bruto}`); }

/* A2 — recebido a mais com a última forma menor que o excesso: nenhuma forma pode ficar negativa ou zerada */
{ const m = montaNFCe(venda([it(1, 150)], 150, [{ meio: 'Crédito', valor: 200 }, { meio: 'Dinheiro', valor: 10 }]), cfg, {});
  const f = m.payload.formas_pagamento, soma = f.reduce((t, x) => t + x.valor_pagamento, 0);
  ok(f.every(x => x.valor_pagamento > 0), 'A2 nenhuma forma negativa: ' + JSON.stringify(f));
  ok(Math.abs(soma - 150) < 0.005, 'A2 soma das formas = total (' + soma + ')'); }

/* A3 — arredondamento de centavos em valores com representação binária ruim (1,005 / 2,675) */
{ const m = montaNFCe(venda([it(1, 1.005), it(2, 2.675)], 3.69, [{ meio: 'Dinheiro', valor: 3.69 }]), cfg, {});
  ok(m.payload.items[0].valor_bruto === 1.01 && m.payload.items[1].valor_bruto === 2.68, 'A3 arredonda meio centavo para cima: ' + m.payload.items.map(x => x.valor_bruto)); }

/* A4 — muitos itens com centavos: soma sem erro de ponto flutuante */
{ const itens = Array.from({ length: 30 }, (_, i) => it(i + 1, 0.1)); const m = montaNFCe(venda(itens, 3, [{ meio: 'Pix', valor: 3 }]), cfg, {});
  ok(m.total === 3 && !m.problemas.length, 'A4 30 × 0,10 = 3,00 sem problema: ' + m.total + ' ' + m.problemas); }

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES OK'); process.exit(falhas ? 1 : 0);
