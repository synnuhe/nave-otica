/* NAVE, integração SS (Guardian, 23/12/2026). Lê (SÓ LÊ) as vendas do SS Ótica já aberto e logado no navegador, com itens e pagamentos.
   Itens e pagamentos vêm na mesma página, em abas fechadas: por isso a leitura do texto visível (rotina antiga) não os via.
   Só usa o filtro de busca da lista. Não cria, altera, cancela nem emite nada no SS.
   A leitura só vale se bater com o RESUMO que o próprio SS calcula (nº de vendas, bruto, desconto, trocas, líquido, recebido).
   Uso:  await naveLeVendasSS({ de:'10/12/2026', ate:'22/12/2026', completas:[56014] })
     → { estado:'OK', texto, sha, n }     texto = o que vai para ss_importa_completa, sem redigitar; sha = conferência da cópia
     → { estado:'FALHA', tipo, motivo, texto, sha }   tipo: SEM_LOGIN | ESTRUTURA_MUDOU | DADOS_AUSENTES | INTERROMPIDA | DIVERGENCIA
   "completas": vendas já inteiras na NAVE. Vão resumidas (só os totais), para o pacote ser pequeno.
   Nome, telefone e documento do cliente vão só em "cliente" (nome), e só com { comCliente:true }. */
async function naveLeVendasSS(op) {
  const L = location.origin + '/movimentacao/vendas/LAXDWP/listar', falha = (tipo, motivo) => Object.assign(new Error(motivo), { tipo });
  const lim = s => String(s || '').replace(/\s+/g, ' ').trim();
  const cent = s => { const m = lim(s).match(/^-?(?:R\$ ?)?(-?[\d.]*\d(?:,\d+)?)$/); return m ? Math.round(parseFloat(m[1].replace(/\./g, '').replace(',', '.')) * 100) : null; };
  const qtd = s => { const m = lim(s).match(/^-?[\d.]*\d(?:,\d+)?$/); return m ? parseFloat(m[0].replace(/\./g, '').replace(',', '.')) : null; };
  const iso = s => { const m = lim(s).match(/^(\d\d)\/(\d\d)\/(\d{4})$/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
  const pega = async (u, o) => {
    let r, h; try { r = await fetch(u, Object.assign({ credentials: 'same-origin' }, o)); h = await r.text(); } catch (e) { throw falha('INTERROMPIDA', 'a página do SS não respondeu'); }
    const d = new DOMParser().parseFromString(h, 'text/html');
    if (/login/i.test(new URL(r.url || u).pathname) || r.status === 401 || r.status === 419 || (d.querySelector('input[type=password]') && !d.getElementById('formFilter'))) throw falha('SEM_LOGIN', 'o SS saiu do login');
    if (!r.ok) throw falha('INTERROMPIDA', 'o SS respondeu com erro ' + r.status);
    return d;
  };
  const filtra = async (de, ate, sit) => {
    const f = (await pega(L)).getElementById('formFilter'), nomes = ['filterForm[periodo][inicio]', 'filterForm[periodo][fim]', 'filterForm[situacao][]'];
    if (!f || nomes.some(n => !f.querySelector('[name="' + n + '"]'))) throw falha('ESTRUTURA_MUDOU', 'o filtro da lista de vendas mudou');
    const b = new URLSearchParams(new FormData(f)); b.set('clearFilter', '0'); b.delete('filterForm[periodo][periodo]'); b.set(nomes[0], de); b.set(nomes[1], ate); b.delete(nomes[2]); b.append(nomes[2], sit);
    return pega(L, { method: 'POST', body: b });
  };
  const resumo = d => {
    const c = d.body.cloneNode(true); c.querySelectorAll('li.card-principal,script,style').forEach(x => x.remove()); const t = lim(c.textContent);
    const v = r => { const m = t.match(new RegExp(r + '[^R]{0,40}R\\$ ?(-?[\\d.]+,\\d\\d)')); return m ? cent(m[1]) : null; }, n = t.match(/Foram encontradas ([\d.]+) vendas?|Foi encontrada (1) venda/);
    if (!n) return /Não foi encontrada nenhuma venda/i.test(t) ? { n: 0 } : null;
    return { n: +(n[1] || n[2]).replace(/\./g, ''), bruto: v('Total Bruto'), desconto: v('Desconto \\(-\\)'), acrescimo: v('Acréscimo \\(\\+\\)'), trocas: v('Crédito Trocas \\(-\\)'), liquido: v('Total Líquido \\(=\\)'), fora: v('Adiantamentos recebidos fora do período \\(-\\)'), periodo: v('Total recebido no período \\(=\\)') };
  };
  const CI = 'Ref. - Produto|Validade|Qtde|Val. Unit.|Ajuste|Val. Un.Liq.|Desc./Acres.|Val. Total', CF = 'Tipo|Natureza|Data Lanc.|Data Crédito|Valor|Taxa|Valor Liq.|Forma Recebimento|Descrição';
  const cabecalho = (t, quer, qual) => { const tem = [...t.querySelectorAll('thead th')].map(x => lim(x.textContent)).join(' '); if (lim(tem) !== quer.replace(/\|/g, ' ')) throw falha('ESTRUTURA_MUDOU', 'as colunas de ' + qual + ' mudaram: ' + tem.slice(0, 120)); };
  const cartao = (d, li) => {
    const id = li.id, tI = d.getElementById('tabItens-' + id), tF = d.getElementById('tabFinanceiro-' + id), tC = d.getElementById('tabUsoCredito-' + id), cab = li.cloneNode(true);
    cab.querySelectorAll('.tab-content,script').forEach(x => x.remove());
    const t = lim(cab.textContent), m = t.match(/(?:^|\s)(\d{5,6})(?:\s+(\d{3,6}))?\s+(\d\d\/\d\d\/\d{4}) (\d\d:\d\d)\s+R\$ ?([\d.]+,\d\d)/), f = cab.querySelector('.big-text') && [...cab.querySelectorAll('span.small > span')].map(x => lim(x.textContent)).filter(Boolean)[0];
    if (!m || !tI || !tF || !f) throw falha('ESTRUTURA_MUDOU', 'não achei número, data, valor, funcionária ou abas numa venda');
    const a = cab.querySelector('a[href*="/cadastro/cliente/"]'), v = { num: +m[1], os: m[2] || '', data: iso(m[3]), hora: m[4], func: f, valor: cent(m[5]), troca: 0 };
    if (op.comCliente) v.cliente = a ? lim(a.textContent) : '';
    if (tC && lim(tC.textContent)) { const c = lim(tC.textContent).match(/Crédito utilizado na venda R\$ ?([\d.]+,\d\d)/); if (!c) throw falha('ESTRUTURA_MUDOU', 'o quadro de crédito de troca mudou'); v.troca = cent(c[1]); }
    if (tI.querySelector('tbody > tr')) cabecalho(tI, CI, 'produtos'); if (tF.querySelector('tbody > tr')) cabecalho(tF, CF, 'pagamentos');
    v.itens = [...tI.querySelectorAll('tbody > tr')].map(tr => {
      const c = [...tr.querySelectorAll('.pull-left')].map(x => lim(x.textContent)), l = tr.querySelector('a[href*="/cadastro/produto"]'), cel = l && l.parentElement;
      return { ref: cel ? lim(cel.textContent.replace(l.textContent, '')) : '', produto: l ? lim(l.textContent) : '', qtd: qtd(c[0]), tabela: cent(c[1]), ajuste: c[2], unit: cent(c[3]), desc_acres: c[4], total: cent(c[5]) };
    });
    v.pagamentos = [...tF.querySelectorAll('tbody > tr')].map(tr => {
      const c = [...tr.children].map(x => lim(x.textContent)), n = c.length; if (n !== 7 && n !== 9) throw falha('ESTRUTURA_MUDOU', 'a linha de pagamento tem ' + n + ' colunas');
      const val = cent(c[4]); return { tipo: c[0], natureza: c[1], lancamento: c[2], credito: c[3], valor: val === null ? null : c[0] === 'D' ? -val : val, forma: c[n - 2], descricao: c[n - 1] };
    });
    const falta = []; if (!v.itens.length) falta.push('itens'); if (v.itens.some(i => !i.produto || i.qtd === null || i.unit === null || i.total === null)) falta.push('dado de item');
    if (v.valor > 0 && !v.pagamentos.length) falta.push('pagamentos'); if (v.pagamentos.some(p => p.valor === null || !p.forma || !iso(p.lancamento))) falta.push('dado de pagamento');
    if (falta.length) v.falta = falta;
    return v;
  };
  const le = async (de, ate, sit) => {
    let d = await filtra(de, ate, sit), r = resumo(d), mapa = new Map();
    if (!r) throw falha('ESTRUTURA_MUDOU', 'não achei o resumo da lista (nº de vendas e totais)');
    for (let p = 1; r.n && p <= 400; p++) {
      if (p > 1) d = await pega(L + '?page=' + p);
      const c = [...d.querySelectorAll('li.card-principal[id]')]; if (!c.length) throw falha(p === 1 ? 'ESTRUTURA_MUDOU' : 'INTERROMPIDA', 'a página ' + p + ' veio sem vendas');
      for (const li of c) { const v = cartao(d, li); mapa.set(v.num, v); }
      if (!d.querySelector('a[href*="page=' + (p + 1) + '"]')) break;
    }
    return { r, v: [...mapa.values()].sort((a, b) => a.num - b.num) };
  };
  const soma = (l, f) => l.reduce((a, x) => a + f(x), 0), bruto = v => soma(v.itens, i => Math.round(i.qtd * i.unit)), dia = p => iso(p.lancamento) < iso(op.de);
  const confere = ({ r, v }) => {
    if (r.n !== v.length) return ['INTERROMPIDA', 'o SS diz ' + r.n + ' vendas e li ' + v.length]; if (!r.n) return null;
    const tem = { bruto: soma(v, bruto), trocas: soma(v, x => x.troca), liquido: soma(v, x => x.valor), fora: soma(v, x => soma(x.pagamentos.filter(dia), p => p.valor)), periodo: soma(v, x => soma(x.pagamentos.filter(p => !dia(p)), p => p.valor)) };
    if (Object.keys(tem).some(k => r[k] === null)) return ['ESTRUTURA_MUDOU', 'o resumo do SS mudou'];
    const dif = Object.keys(tem).filter(k => tem[k] !== r[k]); return dif.length ? ['DIVERGENCIA', dif.map(k => k + ': SS ' + r[k] / 100 + ', lido ' + tem[k] / 100).join('; ')] : null;
  };
  let res;
  try {
    let l = await le(op.de, op.ate, 'NORMAL'), e = confere(l);
    if (e) { l = await le(op.de, op.ate, 'NORMAL'); e = confere(l); } /* uma venda nova pode ter entrado no meio da leitura: tenta mais uma vez */
    const sem = l.v.filter(x => x.falta); if (sem.length && !(e && e[0] === 'INTERROMPIDA')) e = ['DADOS_AUSENTES', sem.length + ' venda(s) sem ' + [...new Set(sem.flatMap(x => x.falta))].join(', ') + ': ' + sem.slice(0, 5).map(x => x.num).join(', ')];
    if (e) throw falha(e[0], e[1]);
    const canc = await le(op.de, op.ate, 'CANCELADO'), ok = new Set(op.completas || []);
    res = { estado: 'OK', de: iso(op.de), ate: iso(op.ate), resumo: l.r, canceladas: canc.v.map(x => x.num), vendas: l.v.map(v => ok.has(v.num) ? { num: v.num, data: v.data, valor: v.valor, troca: v.troca, bruto: bruto(v), fora: soma(v.pagamentos.filter(dia), p => p.valor), curta: true } : v) };
  } catch (e) { res = { estado: 'FALHA', tipo: e.tipo || 'ESTRUTURA_MUDOU', motivo: String(e.message).slice(0, 300), de: iso(op.de), ate: iso(op.ate) }; }
  try { const h = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }); if (res.tipo !== 'SEM_LOGIN') await filtra(h, h, 'NORMAL'); } catch (e) { /* deixar a lista em "hoje" é só cortesia */ }
  const texto = JSON.stringify(res), sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))].map(b => b.toString(16).padStart(2, '0')).join('');
  return { estado: res.estado, tipo: res.tipo, motivo: res.motivo, n: res.vendas ? res.vendas.length : 0, resumo: res.resumo, canceladas: res.canceladas, sha, texto };
}
