  renderVals() {
    const s = this.state; const C = this.common('Mês'); const G = (window.GES && GES.mes) || null;
    const fmt = (x) => 'R$ ' + Math.round(+x || 0).toLocaleString('pt-BR');
    const mil = (x) => { const v = (+x || 0) / 1000; return (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('pt-BR') + ' mil'; };
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const ano = GES.ano, mes = GES.mesN, cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const nav = { mesAnt: () => GES.trocaMes(-1), mesProx: () => GES.trocaMes(1), mesProxStyle: GES.ehMesAtual() ? 'visibility: hidden' : '' };
    if (!G) return Object.assign({}, C, nav, { kpis: [{ label: GES.erroMes || 'Carregando o mês…', value: '…', sub: '' }], formula: [], years: [], months: [], staff: [], splits: [],
      topLabel: (MES[mes - 1] + ' ' + ano).toUpperCase(), topValor: GES.erroMes ? 'Não consegui carregar' : 'Carregando…', topComp: '', topPct: '', fonte: '', sinalTxt: '', anosTit: '', parcialTxt: '', anoCur: String(ano), anoPrev: String(ano - 1) });
    const parcial = GES.ehMesAtual();
    const pct = (a, b) => b ? ((a / b - 1) * 100) : null;
    const p1 = pct(+G.liq, +G.ant_liq), p2 = pct(+G.liq, +G.anoant_liq);
    const sg = (p) => p == null ? '—' : (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(1).replace('.', ',') + '%';
    const n = +G.n || 0, liq = +G.liq || 0, bruto = +G.bruto || 0, desc = Math.max(0, +G.desc || 0), rec = +G.recebido || 0;
    const kpis = [
      { label: 'Faturamento líquido', value: fmt(liq), sub: sg(p1) + ' vs. mesmo período do mês passado' },
      { label: 'Nº de vendas', value: n.toLocaleString('pt-BR'), sub: (+G.ant_n || 0) + ' no mesmo período do mês passado' },
      { label: 'Ticket médio', value: fmt(n ? liq / n : 0), sub: 'líquido ÷ vendas' },
      { label: 'Desconto dado', value: fmt(desc), sub: (bruto ? (desc / bruto * 100).toFixed(1).replace('.', ',') : '0') + '% do preço de tabela' }
    ];
    const row = (strong) => 'display: flex; justify-content: space-between; gap: 12px; font-size: 15px; padding: 10px 0; ' + (strong ? 'font-weight: 800; border-top: 2px solid #101418' : 'border-top: 1px solid #EEF1F4; color: #26313A');
    const formula = [['Bruto (preço de tabela dos itens)', bruto, 0], ['− Desconto comercial', -desc, 0], ['− Benefício de fabricante', 0, 0], ['= Líquido vendido', liq, 1], ['Recebido no período (todos os meios)', rec, 0], ['= Vendido − recebido', liq - rec, 1]]
      .map(([label, v, st]) => ({ label, value: (v < 0 ? '− ' : '') + fmt(Math.abs(v)), row: row(st) }));
    const A = G.anos || []; const maxA = Math.max(1, ...A.map((x) => +x.v || 0));
    const years = A.map((x) => ({ y: x.y, v: mil(x.v), bar: 'width: 100%; max-width: 44px; border-radius: 8px 8px 0 0; height: ' + Math.max(2, Math.round((+x.v || 0) / maxA * 160)) + 'px; background: ' + (x.y === ano ? (parcial ? 'repeating-linear-gradient(45deg, #00B0F0 0 6px, #7FD6F6 6px 12px)' : '#00B0F0') : x.y === ano - 1 ? '#00B0F0' : '#9FDDF4') }));
    const M = G.meses || []; const maxM = Math.max(1, ...M.map((x) => Math.max(+x.cur || 0, +x.prev || 0)));
    const ABR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const months = M.map((x, i) => ({ m: ABR[+x.m.slice(5) - 1] + (i === M.length - 1 && parcial ? '*' : ''), cur: 'width: 16px; border-radius: 5px 5px 0 0; background: #00B0F0; height: ' + Math.round((+x.cur || 0) / maxM * 200) + 'px', prev: 'width: 16px; border-radius: 5px 5px 0 0; background: #C9D1D8; height: ' + Math.round((+x.prev || 0) / maxM * 200) + 'px' }));
    const staff = (G.staff || []).map((x) => ({ n: x.f, v: x.n, l: fmt(x.liq), t: fmt(x.n ? x.liq / x.n : 0), pl: (x.pct_lente || 0) + '%', d: String(x.desc_pct || 0).replace('.', ',') + '%' }));
    const bar = (p, c) => 'height: 8px; border-radius: 8px; width: ' + p + '%; background: ' + (c || '#00B0F0');
    const mk = (title, rows) => { const t = rows.reduce((a, r) => a + (+r[1] || 0), 0) || 1; return { title, rows: rows.map(([label, v], i) => { const p = Math.round((+v || 0) / t * 100); return { label, pct: p + '%', bar: bar(Math.max(p, 1), i === 0 ? '#101418' : '#00B0F0') }; }) }; };
    const FN = (f) => String(f || '').replace('Cartao de Credito', 'Crédito').replace('Cartao de Debito', 'Débito').replace('Boleto Bancário', 'Boleto').replace('Deposito', 'Depósito');
    const splits = [mk('Recebido por forma de pagamento', (G.formas || []).map((x) => [FN(x.f), x.v])), mk('Por categoria', (G.cats || []).map((x) => [x.c, x.v])), mk('Lente por fabricante', (G.fabs || []).map((x) => [x.f, x.v]))];
    const ate = String(G.ate || '');
    return Object.assign({}, C, nav, { formula, years, months, staff, splits, kpis,
      topLabel: (MES[mes - 1] + ' ' + ano + (parcial ? ' · até hoje' : '')).toUpperCase(),
      topValor: (parcial ? 'Até hoje: ' : 'Total do mês: ') + fmt(liq),
      topComp: '· mesmo período do mês passado: ' + fmt(G.ant_liq) + ' · do ano passado: ' + fmt(G.anoant_liq),
      topPct: '(' + sg(p1) + ')',
      fonte: 'Fonte: histórico do SS Ótica (até 10/12/2026), com o mesmo total do relatório do SS. ' + (+G.sem_total_n ? G.sem_total_n + ' vendas estão sem total no SS (' + fmt(G.sem_total_itens) + ' pela soma dos itens) e ficam de fora, como no SS. ' : '') + 'As vendas da NAVE entram a partir do lançamento oficial.',
      sinalTxt: 'Do recebido no período, ' + fmt(G.sinal_recebido) + ' foram sinais (adiantamentos). Por isso “vendido” e “recebido” não batem no mesmo mês: o sinal entra quando é pago e a venda fecha na entrega.',
      anosTit: cap(MES[mes - 1]) + ', de 2019 a ' + ano,
      parcialTxt: (parcial ? ano + ' é parcial (até ' + ate.slice(8, 10) + '/' + ate.slice(5, 7) + '). ' : '') + 'Vendas antigas aparecem como SS-V, sem mudar o número original.',
      anoCur: String(ano), anoPrev: String(ano - 1) });
  }
}
