/* Guardian, 23/12/2026. Lê (SÓ LÊ) as vendas da lista do SS Ótica já aberta e logada no navegador, com itens e pagamentos.
   Os itens e pagamentos vêm na mesma página, nas abas "Produtos/Serviços" e "Informações Financeiras" de cada venda, que ficam
   fechadas: por isso a leitura do texto visível (rotina antiga) não os via. Não clica, não envia formulário e não altera nada no SS.
   Uso: await naveLeVendasSS(paginas) → [{num,data,hora,func,cliente,os,valor,itens:[…],pagamentos:[…]}] */
async function naveLeVendasSS(maxPaginas) {
  const num = s => { const m = String(s || '').match(/-?[\d.]*\d(?:,\d+)?/); return m ? parseFloat(m[0].replace(/\./g, '').replace(',', '.')) : null; };
  const iso = s => { const m = String(s || '').match(/(\d\d)\/(\d\d)\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
  const lim = s => String(s || '').replace(/\s+/g, ' ').trim();
  const url = location.origin + location.pathname, vendas = {};
  for (let p = 1; p <= (maxPaginas || 30); p++) {
    const r = await fetch(url + '?page=' + p, { credentials: 'same-origin' });
    if (!r.ok || /login/i.test(r.url)) throw new Error('SS fora do login ou com erro (' + r.status + ')');
    const d = new DOMParser().parseFromString(await r.text(), 'text/html'), cards = [...d.querySelectorAll('li.card-principal[id]')];
    if (!cards.length) break;
    for (const li of cards) {
      const id = li.id, tI = d.getElementById('tabItens-' + id), tF = d.getElementById('tabFinanceiro-' + id), cab = li.cloneNode(true);
      cab.querySelectorAll('.tab-content,script').forEach(x => x.remove());
      const t = lim(cab.textContent), m = t.match(/(?:^|\s)(\d{5,6})(?:\s+(\d{3,6}))?\s+(\d\d\/\d\d\/\d{4}) (\d\d:\d\d)\s+R\$ ?([\d.]+,\d\d)/);
      const v = { ss_id: id, num: m ? +m[1] : null, os: (m && m[2]) || '', data: m ? iso(m[3]) : null, hora: m ? m[4] : null, valor: m ? num(m[5]) : null };
      const a = cab.querySelector('a[href*="/cadastro/cliente/"]'); v.cliente = a ? lim(a.textContent) : '';
      v.itens = tI ? [...tI.querySelectorAll('tbody > tr')].map(tr => {
        const c = [...tr.querySelectorAll('.pull-left')].map(x => lim(x.textContent)), l = tr.querySelector('a[href*="/cadastro/produto"]'), cel = l && l.parentElement;
        return { ref: cel ? lim(cel.textContent.replace(l.textContent, '')) : '', produto: l ? lim(l.textContent) : lim(tr.textContent).slice(0, 120), qtd: num(c[0]), unit_tabela: num(c[1]), ajuste: c[2], unit: num(c[3]), desc_acres: c[4], total: num(c[5]) };
      }) : [];
      v.pagamentos = tF ? [...tF.querySelectorAll('tbody > tr')].map(tr => {
        const c = [...tr.children].map(x => lim(x.textContent)), k = c.findIndex((x, i) => i >= 4 && /\d,\d\d/.test(x));
        return { tipo: c[0], natureza: c[1], lancamento: c[2], credito: c[3], valor: k < 0 ? null : num(c[k]) * (c[0] === 'D' ? -1 : 1), forma: c[c.length - 2], descricao: c[c.length - 1] };
      }) : [];
      vendas[id] = v;
    }
    if (!d.querySelector('a[href*="page=' + (p + 1) + '"]')) break;
  }
  return Object.values(vendas);
}
