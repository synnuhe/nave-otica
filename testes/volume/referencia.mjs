/* Conta de REFERÊNCIA, independente do SQL: lê TODAS as OS (uma por linha) e aplica as regras do próprio app, com as funções copiadas do código publicado. */
import fs from 'node:fs'; import readline from 'node:readline';
const [, , arq, agoraS, fonte] = process.argv, agora = +agoraS, DIA = 864e5;
const src = fs.readFileSync(fonte, 'utf8'), pega = re => { const m = src.match(re); if (!m) throw new Error('regra não encontrada no app: ' + re); return m[0]; };
const regras = new Function('normalizaFicha', [pega(/const pagoDe=r=>.*;/), pega(/const saldoDe=r=>.*;/), pega(/function sinc\(r\)\{[\s\S]*?\n[^\n]*r\.etapa=[^\n]*\}/), pega(/function temAss\(r\)\{.*\}/)].join('\n') + '\nreturn {pagoDe,saldoDe,sinc,temAss};')(() => {});
const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const h0 = agora - DIA / 2, mes = agora - 20 * DIA, corte = agora - 31 * DIA, S = v => Math.round(v * 100) / 100;
const o = { total: 0, fase: {}, abertas: [], hoje: { n: 0, vendido: 0, recebido: 0, por: {} }, atras: 0, prontas: 0, labSub: [], sempag: [], fiscal: [], atrOS: [], pendEnt: [], busca: [], buscaPronta: [], eventos: 0, eventos7: 0, notas: { vendas: 0, pend: 0, entregues: 0 }, dia: [], antigas: { entregue: 0, nf: 0, cancelada: 0 }, caixa: 0, vendidoMes: {}, recebido: 0, aReceber: 0, parciais: 0 };
for await (const l of readline.createInterface({ input: fs.createReadStream(arq) })) {
  const r = JSON.parse(l); regras.sinc(r); o.total++;
  const f = r.cancelada ? 4 : r.etapa >= 4 ? 3 : Math.min(...r.fichas.map(x => x.st)); o.fase[f] = (o.fase[f] || 0) + 1;
  const ab = !r.cancelada && (r.etapa < 4 || !!r.semPag || regras.saldoDe(r) > 0.01 || regras.temAss(r)); if (ab) o.abertas.push(r.os); if (ab && f === 3) o.pendEnt.push(r.os);
  if (r.data >= h0 && !r.semPag) { o.hoje.n++; o.hoje.vendido += r.total; o.hoje.recebido += regras.pagoDe(r); o.hoje.por[r.dona] = (o.hoje.por[r.dona] || 0) + 1; o.dia.push(r.os); }
  if (!r.cancelada) for (const x of r.fichas) { const d = Math.floor((agora - r.data) / DIA); if (x.st === 1 && d > 10) { o.atras++; o.labSub.push(x.sub); } if (x.st === 2) { o.prontas++; o.labSub.push(x.sub); } }
  if (r.semPag && !r.perdida) o.sempag.push(r.os);
  const fp = r.fiscal && (r.fiscal.pend.length || r.fiscal.alerta || r.fiscal.erro); if (fp && !r.semPag) o.fiscal.push(r.os);
  if (r.fiscal) { o.notas.vendas++; if (fp) o.notas.pend++; if (f === 3 && r.data >= mes) o.notas.entregues++; }
  const lab = r.eventos.filter(e => /enviado ao laboratório/.test(e[1]) && !/desfeit/i.test(e[1])).pop(); if (f === 1 && Math.floor((agora - (lab ? lab[0] : r.data)) / DIA) > 10) o.atrOS.push(r.os);
  if (norm([r.os, ...r.sub, r.cli.nome, r.cli.tel].join(' ')).includes('joao concei')) { o.busca.push(r.os); if (f === 2) o.buscaPronta.push(r.os); }
  for (const e of r.eventos) { if (e[0] >= agora - 30 * DIA) o.eventos++; if (e[0] >= agora - 7 * DIA) o.eventos7++; }
  if (r.data < corte && !ab) { if (f === 3) o.antigas.entregue++; if (f === 4) o.antigas.cancelada++; if (f !== 4 && !r.nf) o.antigas.nf++; }
  if (!r.ex) for (const p of r.pags) if (p.meio === 'Dinheiro') o.caixa += p.valor; if (!r.cancelada) { const sd = regras.saldoDe(r); o.recebido += regras.pagoDe(r); if (sd > 0) { o.aReceber += sd; if (regras.pagoDe(r) > 0) o.parciais++; } }
  if (r.data >= mes && !r.semPag && r.comissao !== false) o.vendidoMes[r.dona] = S((o.vendidoMes[r.dona] || 0) + r.total);
}
for (const k of ['abertas', 'labSub', 'sempag', 'fiscal', 'atrOS', 'pendEnt', 'busca', 'buscaPronta', 'dia']) o[k].sort();
for (const k of ['caixa', 'recebido', 'aReceber']) o[k] = S(o[k]); o.hoje.vendido = S(o.hoje.vendido); o.hoje.recebido = S(o.hoje.recebido); fs.writeFileSync(1, JSON.stringify(o));
