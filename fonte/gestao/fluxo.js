/* NAVE Gestão · telas do nosso fluxo dentro do kit do Vini (14/12/2026).
   Abre por cima da Gestão, no visual claro em vidro: Painel, Fluxo de vendas, Horários, Quem mexeu, OS, WhatsApp,
   Equipe e metas e Atacado. Os links "#fx-…" do menu de cima e das salas do prédio/planta abrem estas telas. */
(function () {
  'use strict';
  var EQ = [['juliana', 'Juliana', '#2563EB'], ['glaucia', 'Gláucia', '#DB2777'], ['sandi', 'Sandy', '#D97706'], ['nicole', 'Nycole', '#7C3AED'], ['gabriele', 'Gabriele', '#059669'], ['simone', 'Simone', '#0EA5E9']];
  var GER = { pai: ['pai', 'Synnuhê', '#0E1628'], mae: ['mae', 'Rúbia', '#9333EA'] };
  var TELAS = [['painel', 'Painel', '📊'], ['corrida', 'Corrida de vendas', '🏁'], ['vivo', 'Ao vivo', '⚡'], ['fluxo', 'Fluxo de vendas', '🧾'], ['horas', 'Horários', '🕘'], ['mexeu', 'Quem mexeu', '🛡️'], ['os', 'OS', '🔬'], ['wa', 'WhatsApp', '💬'], ['clientes', 'Clientes', '👥'], ['estoque', 'Estoque', '🗄️'], ['equipe', 'Equipe e metas', '🏆'], ['ia', 'IA da equipe', '✨'], ['atac', 'Atacado', '📦']];
  var api = function (m, c, b) { return window.NaveNuvem.api(m, c, b); };
  var $ = function (i) { return document.getElementById(i); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var R = function (v, c) { return 'R$ ' + (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: c ? 2 : 0 }); };
  var norm = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hm = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var dia = function (d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function pessoa(id) { id = norm(id).split(' ')[0]; if (id === 'sandy') id = 'sandi'; if (id === 'nycole' || id === 'nicoly') id = 'nicole'; if (id === 'gabriela') id = 'gabriele'; if (id === 'synnuhe') id = 'pai'; if (id === 'rubia') id = 'mae';
    var e = EQ.find(function (x) { return x[0] === id; }) || GER[id]; return e ? { id: e[0], nome: e[1], cor: e[2] } : { id: id || '?', nome: id || '—', cor: '#64748B' }; }
  var F = { tela: null, d: new Date(), quem: '', per: 'hoje', q: '', osf: 'todas' };
  F.d.setHours(0, 0, 0, 0);

  var CSS = '#fx{position:fixed;inset:0;z-index:900;overflow:auto;-webkit-overflow-scrolling:touch;color:#0E1628;font:15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;' +
    'background:radial-gradient(900px 600px at 8% -8%,#DCE8FF 0,transparent 60%),radial-gradient(700px 520px at 100% 0,#F4E7FF 0,transparent 60%),radial-gradient(800px 600px at 60% 110%,#E2F4F1 0,transparent 60%),#EEF2FA}' +
    '#fx *{box-sizing:border-box}#fx .tp{position:sticky;top:0;z-index:3;background:rgba(238,242,250,.72);backdrop-filter:saturate(1.6) blur(20px);-webkit-backdrop-filter:saturate(1.6) blur(20px);border-bottom:1px solid rgba(14,22,40,.07)}' +
    '#fx .tp1{max-width:1240px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 12px) 16px 8px;display:flex;align-items:center;gap:12px}' +
    '#fx .bk{border:1px solid rgba(14,22,40,.08);background:rgba(255,255,255,.8);border-radius:12px;min-height:38px;padding:0 14px;font:700 14px inherit;color:#0E1628;cursor:pointer}' +
    '#fx h1{margin:0;font-size:22px;letter-spacing:-.5px}#fx .sp{flex:1}' +
    '#fx nav{max-width:1240px;margin:0 auto;padding:0 16px 10px;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}#fx nav::-webkit-scrollbar{display:none}' +
    '#fx nav a{white-space:nowrap;text-decoration:none;color:#4A5670;font-weight:650;font-size:14px;padding:7px 12px;border-radius:999px;border:1px solid transparent}#fx nav a.on{background:#fff;color:#0E1628;border-color:rgba(37,99,235,.3);box-shadow:0 2px 8px rgba(37,99,235,.12)}' +
    '#fx main{max-width:1240px;margin:0 auto;padding:16px 16px 60px;display:grid;gap:14px;grid-template-columns:repeat(12,1fr)}' +
    '#fx .c{grid-column:span 12;background:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.9);border-radius:22px;padding:18px;box-shadow:0 1px 1px rgba(20,30,60,.04),0 10px 30px rgba(30,50,110,.10);backdrop-filter:saturate(1.8) blur(22px);-webkit-backdrop-filter:saturate(1.8) blur(22px)}' +
    '#fx .c h2{margin:0 0 2px;font-size:17px;letter-spacing:-.2px}#fx .c .sub{color:#8A95AB;font-size:13px;margin:0 0 12px}' +
    '#fx .w8{grid-column:span 8}#fx .w4{grid-column:span 4}#fx .w6{grid-column:span 6}#fx .w3{grid-column:span 3}' +
    '#fx .k small{color:#4A5670;font-weight:650;font-size:13px}#fx .k b{display:block;font-size:25px;letter-spacing:-.7px;margin-top:2px;font-variant-numeric:tabular-nums}#fx .k em{font-style:normal;font-size:13px;color:#8A95AB;font-weight:600}' +
    '#fx .up{color:#14965B!important}#fx .dn{color:#D93A4A!important}' +
    '#fx .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#fx .ch{border:1px solid rgba(14,22,40,.08);background:rgba(255,255,255,.6);border-radius:999px;padding:7px 13px;font:650 13px inherit;color:#4A5670;cursor:pointer}' +
    '#fx .ch.on{background:#fff;color:#0E1628;border-color:rgba(37,99,235,.35);box-shadow:0 2px 8px rgba(37,99,235,.12)}' +
    '#fx .dt{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.9);border-radius:14px;padding:3px}#fx .dt button{width:34px;height:34px;border:0;background:transparent;border-radius:10px;font-size:19px;cursor:pointer;color:#4A5670}#fx .dt span{min-width:150px;text-align:center;font-weight:700;font-size:14px}' +
    '#fx table{width:100%;border-collapse:collapse;font-size:14px}#fx th{text-align:left;color:#8A95AB;font-weight:650;font-size:12px;padding:6px 8px;white-space:nowrap}#fx td{padding:9px 8px;border-top:1px solid rgba(14,22,40,.06);vertical-align:top}#fx td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '#fx .av{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:11px;font-weight:800;margin-right:6px;vertical-align:middle}' +
    '#fx .pl{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:750;white-space:nowrap}#fx .g{background:#E3F6EC;color:#11744A}#fx .y{background:#FFF3D6;color:#93650B}#fx .r{background:#FDE7EA;color:#B42336}#fx .b{background:#E5EEFF;color:#1D4ED8}#fx .x{background:#EEF0F5;color:#5B6478}' +
    '#fx .ev{display:grid;grid-template-columns:64px 1fr;gap:10px;padding:9px 0;border-top:1px solid rgba(14,22,40,.06)}#fx .ev:first-child{border-top:0}#fx .ev time{font-variant-numeric:tabular-nums;color:#8A95AB;font-weight:650;font-size:13px}#fx .ev b{font-weight:700}' +
    '#fx .tl{position:relative;height:30px;border-radius:9px;background:rgba(14,22,40,.05);margin-top:6px}#fx .tl i{position:absolute;top:5px;bottom:5px;border-radius:6px;opacity:.9}#fx .tl s{position:absolute;top:9px;width:6px;height:12px;border-radius:3px;text-decoration:none}' +
    '#fx .hx{display:flex;justify-content:space-between;color:#8A95AB;font-size:11px;font-weight:600;margin-top:4px}' +
    '#fx input.q{min-height:38px;border-radius:12px;border:1px solid rgba(14,22,40,.1);background:#fff;padding:0 12px;font:15px inherit;min-width:220px}' +
    '#fx .vz{color:#8A95AB;padding:18px 0;text-align:center}#fx iframe{width:100%;border:0;border-radius:22px;min-height:calc(100vh - 150px);background:transparent}' +
    '#fx .hb{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:18px}#fx .hb div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}#fx .hb u{display:block;width:100%;max-width:36px;border-radius:7px 7px 3px 3px;background:#2563EB;text-decoration:none}#fx .hb small{font-size:11px;color:#8A95AB;font-weight:600}#fx .hb em{font-style:normal;font-size:11px;font-weight:700;color:#4A5670}' +
    '@media(max-width:900px){#fx .w8,#fx .w4,#fx .w6{grid-column:span 12}#fx .w3{grid-column:span 6}#fx .dt span{min-width:120px}}' +
    '@media(max-width:600px){#fx .tp1{flex-wrap:wrap;gap:8px}#fx h1{font-size:19px;white-space:nowrap}#fx .bk{white-space:nowrap}#fx #fxTop{width:100%}#fx #fxTop .dt{width:100%;justify-content:space-between}#fx .hide-m{display:none}#fx table{font-size:13px}#fx td,#fx th{padding:7px 5px}#fx input.q{min-width:0;flex:1}}';

  function abre(tela) {
    if (tela === 'vivo') { fecha(); location.hash = '#/Main'; return; }
    if (tela === 'ia') { if (window.GESIA) window.GESIA.abrir(); return; }
    var fx = $('fx'); if (!fx) { var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); fx = document.createElement('div'); fx.id = 'fx'; document.body.appendChild(fx); }
    F.tela = tela; document.documentElement.style.overflow = 'hidden';
    var t = TELAS.find(function (x) { return x[0] === tela; }) || TELAS[0];
    fx.innerHTML = '<div class="tp"><div class="tp1"><button class="bk" id="fxV">‹ Sede</button><h1>' + t[2] + ' ' + t[1] + '</h1><div class="sp"></div><div id="fxTop" class="bar"></div></div>' +
      '<nav>' + TELAS.map(function (x) { return '<a href="#fx-' + x[0] + '" class="' + (x[0] === tela ? 'on' : '') + '">' + x[2] + ' ' + x[1] + '</a>'; }).join('') + '</nav></div><main id="fxM"><p class="vz c">Carregando…</p></main>';
    $('fxV').onclick = fecha; fx.scrollTop = 0;
    ({ painel: tPainel, clientes: tClientes, estoque: tEstoque, corrida: tCorrida, fluxo: tFluxo, horas: tHoras, mexeu: tMexeu, os: tOS, wa: tWA, equipe: tEquipe, atac: tAtac })[tela]();
  }
  function fecha() { var fx = $('fx'); if (fx) fx.remove(); F.tela = null; document.documentElement.style.overflow = ''; }
  window.GESFX = { abre: abre, fecha: fecha };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#fx-"]'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); abre(a.getAttribute('href').slice(4));
  }, true);

  function seletorDia(cb) {
    $('fxTop').innerHTML = '<div class="dt"><button id="dA" aria-label="Dia anterior">‹</button><span id="dN"></span><button id="dP" aria-label="Próximo dia">›</button></div>';
    var pinta = function () { var h = new Date(); h.setHours(0, 0, 0, 0); $('dN').textContent = (+F.d === +h ? 'Hoje · ' : SEM[F.d.getDay()] + ' · ') + dia(F.d); $('dP').disabled = +F.d >= +h; $('dP').style.opacity = +F.d >= +h ? .3 : 1; };
    $('dA').onclick = function () { F.d = new Date(+F.d - 864e5); if (F.d.getDay() === 0) F.d = new Date(+F.d - 864e5); pinta(); cb(); };
    $('dP').onclick = function () { var h = new Date(); h.setHours(0, 0, 0, 0); if (+F.d >= +h) return; F.d = new Date(+F.d + 864e5); if (F.d.getDay() === 0 && +F.d < +h) F.d = new Date(+F.d + 864e5); pinta(); cb(); };
    pinta();
  }
  var M = function (h) { $('fxM').innerHTML = h; };
  var falha = function () { M('<p class="c vz">Sem conexão com o banco. Confira a internet.</p>'); };
  function regsNave() { return api('GET', 'registros?select=os,dados&order=atualizado_em.desc&limit=1000').then(function (r) { return (r || []).map(function (x) { var d = x.dados || {}; d.os = d.os || x.os; return d; }); }); }
  function avatar(p) { return '<span class="av" style="background:' + p.cor + '">' + esc(p.nome.slice(0, 2).toUpperCase()) + '</span>'; }

  /* ---------- Painel ---------- */
  function tPainel() { $('fxTop').innerHTML = ''; M('<div class="c" style="padding:0;background:transparent;border:0;box-shadow:none;backdrop-filter:none"><iframe src="painel/" title="Painel"></iframe></div>'); }

  /* ---------- Clientes: quem chamar e quando (dados do cadastro do SS) ---------- */
  function wa(tel, txt) { var d = String(tel || '').replace(/\D/g, ''); if (d.length < 10) return ''; if (d.length <= 11) d = '55' + d;
    return '<a class="pl g" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/' + d + (txt ? '?text=' + encodeURIComponent(txt) : '') + '">WhatsApp</a>'; }
  var dt = function (x) { if (!x) return '—'; var s = String(x); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(2, 4); };
  function tClientes() {
    F.cl = F.cl || 'rv'; $('fxTop').innerHTML = '';
    api('POST', 'rpc/ges_clientes', {}).then(function (D) { D = D || {};
      var AB = [['rv', '👓 Receitas vencendo', D.rec_vencendo, 'Receita vence nos próximos 30 dias: hora de chamar para um exame e óculos novos.'],
        ['rvd', '⏰ Receitas vencidas', D.rec_vencidas, 'Receita venceu nos últimos 60 dias e o cliente ainda não voltou.'],
        ['an', '🎂 Aniversariantes', D.aniv, 'Fazem aniversário nos próximos 7 dias.'],
        ['su', '💤 Sumidos', D.sumidos, 'Compraram 2 vezes ou mais e não voltam há mais de 1 ano e meio. Os que mais gastaram primeiro.'],
        ['me', '⭐ Melhores clientes', D.melhores, 'Quem mais comprou, com compra nos últimos 12 meses.']];
      var ab = AB.find(function (x) { return x[0] === F.cl; }) || AB[0], L = ab[2] || [];
      var msg = { rv: 'Olá! Aqui é da Litz Armações. Sua receita está vencendo, que tal agendar um novo exame?', rvd: 'Olá! Aqui é da Litz Armações. Sua receita já venceu, vamos agendar um novo exame?', an: 'Olá! A Litz Armações deseja um feliz aniversário! 🎉', su: 'Olá! Aqui é da Litz Armações, sentimos sua falta!', me: '' }[ab[0]];
      var k = function (t, v, sub) { return '<div class="c w3 k"><small>' + t + '</small><b>' + v + '</b><em>' + sub + '</em></div>'; };
      M(k('Clientes cadastrados', (D.total || 0).toLocaleString('pt-BR'), 'no cadastro da loja') + k('Novos no mês', D.novos_mes || 0, 'cadastrados este mês') + k('Receitas vencendo', (D.rec_vencendo || []).length + ((D.rec_vencendo || []).length >= 120 ? '+' : ''), 'próximos 30 dias') + k('Sumidos', (D.sumidos || []).length, 'para chamar de volta') +
        '<div class="c"><div class="bar" style="margin-bottom:6px">' + AB.map(function (x) { return '<button class="ch' + (x[0] === ab[0] ? ' on' : '') + '" data-cl="' + x[0] + '">' + x[1] + ' · ' + (x[2] || []).length + '</button>'; }).join('') + '</div><p class="sub">' + ab[3] + '</p>' +
        '<div style="overflow-x:auto"><table><thead><tr><th>Cliente</th><th class="hide-m">Telefone</th><th>' + (ab[0] === 'an' ? 'Aniversário' : ab[0] === 'su' || ab[0] === 'me' ? 'Última compra' : 'Receita vence') + '</th><th class="hide-m">' + (ab[0] === 'su' || ab[0] === 'me' ? 'Compras' : 'Última compra') + '</th><th style="text-align:right">' + (ab[0] === 'me' || ab[0] === 'su' ? 'Total comprado' : '') + '</th><th></th></tr></thead><tbody>' +
        (L.length ? L.map(function (c) { return '<tr><td><b>' + esc(c.nome) + '</b>' + (c.pj ? ' <span class="pl x">CNPJ</span>' : '') + '</td><td class="hide-m">' + esc(c.tel || '—') + '</td><td>' + (ab[0] === 'an' ? esc(c.dia) : ab[0] === 'su' || ab[0] === 'me' ? dt(c.ult) : dt(c.val)) + '</td><td class="hide-m">' + (ab[0] === 'su' || ab[0] === 'me' ? (c.n || 0) + ' compras' : dt(c.ult)) + '</td><td class="n">' + (c.tot != null ? '<b>' + R(c.tot) + '</b>' : '') + '</td><td style="text-align:right">' + wa(c.tel, msg ? msg.replace('Olá!', 'Olá, ' + String(c.nome || '').split(' ')[0] + '!') : '') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="vz">Ninguém nesta lista agora.</td></tr>') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">O botão WhatsApp abre a conversa com uma mensagem pronta (dá para mudar antes de enviar). Lista com até 120 clientes; os dados vêm do cadastro do SS.</p></div>');
      document.querySelectorAll('#fx [data-cl]').forEach(function (b) { b.onclick = function () { F.cl = b.dataset.cl; tClientes(); }; });
    }).catch(falha);
  }

  /* ---------- Estoque: o que está parado, o que gira e o que repor (cadastro do SS) ---------- */
  function tEstoque() {
    F.es = F.es || 'par'; $('fxTop').innerHTML = '';
    Promise.all([api('POST', 'rpc/ges_estoque', {}), api('GET', 'nave_config?select=valor&chave=eq.ss_painel').catch(function () { return null; })]).then(function (r) {
      var D = r[0] || {}, SP = (r[1] && r[1][0] && r[1][0].valor) || {}, G = D.grupos || [];
      var cu = G.reduce(function (s, g) { return s + +g.custo; }, 0), ve = G.reduce(function (s, g) { return s + +g.venda; }, 0), un = G.reduce(function (s, g) { return s + +g.un; }, 0);
      var k = function (t, v, sub, cor) { return '<div class="c w3 k"><small>' + t + '</small><b' + (cor ? ' style="color:' + cor + '"' : '') + '>' + v + '</b><em>' + sub + '</em></div>'; };
      var AB = [['par', '💤 Parados +6 meses', D.parados_n], ['mar', '🏷️ Mais vendidas por marca', (D.marcas || []).length], ['top', '🔥 Mais vendidos', (D.top || []).length], ['rep', '📦 Repor', (D.repor || []).length]];
      var corpo = '';
      if (F.es === 'par') corpo = '<p class="sub">Armações e óculos com estoque que não vendem há mais de 6 meses, começando pelo que tem mais dinheiro parado (estoque × custo).</p><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th style="text-align:right">Estoque</th><th style="text-align:right" class="hide-m">Custo parado</th><th style="text-align:right">Preço</th><th class="hide-m">Última venda</th></tr></thead><tbody>' +
        (D.parados || []).map(function (x) { return '<tr><td><b>' + esc(x.d || x.ref) + '</b><br><small style="color:#8A95AB">' + esc(x.ref) + '</small></td><td class="hide-m">' + esc(x.m) + '</td><td class="n">' + (+x.est).toLocaleString('pt-BR') + '</td><td class="n hide-m">' + R((+x.est) * (+x.custo || 0)) + '</td><td class="n">' + R(x.preco, 1) + '</td><td class="hide-m">' + (x.ult ? dt(x.ult) : 'nunca') + '</td></tr>'; }).join('') + '</tbody></table>';
      else if (F.es === 'mar') { var mx = Math.max.apply(null, (D.marcas || []).map(function (x) { return +x.t; }).concat([1]));
        corpo = '<p class="sub">Armações e óculos vendidos nos últimos 90 dias, por marca. "Rubia Ramos/litz" é a armação da loja (bolinhas).</p><table><thead><tr><th>Marca</th><th style="text-align:right">Peças</th><th style="text-align:right">Vendido</th><th class="hide-m" style="width:35%"></th><th style="text-align:right">Em estoque</th></tr></thead><tbody>' +
        (D.marcas || []).map(function (x) { return '<tr><td><b>' + esc(x.m) + '</b></td><td class="n">' + (+x.q).toLocaleString('pt-BR') + '</td><td class="n"><b>' + R(x.t) + '</b></td><td class="hide-m"><div style="height:8px;border-radius:8px;background:rgba(14,22,40,.06);overflow:hidden"><i style="display:block;height:100%;width:' + (x.t / mx * 100) + '%;background:linear-gradient(90deg,#2563EB,#60A5FA)"></i></div></td><td class="n">' + (+x.est).toLocaleString('pt-BR') + '</td></tr>'; }).join('') + '</tbody></table>'; }
      else if (F.es === 'top') corpo = '<p class="sub">Os modelos que mais saíram nos últimos 90 dias.</p><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th style="text-align:right">Peças</th><th style="text-align:right">Vendido</th><th style="text-align:right">Estoque</th></tr></thead><tbody>' +
        (D.top || []).map(function (x) { return '<tr><td><b>' + esc(x.d || x.ref) + '</b><br><small style="color:#8A95AB">' + esc(x.ref) + '</small></td><td class="hide-m">' + esc(x.m) + '</td><td class="n">' + (+x.q) + '</td><td class="n"><b>' + R(x.t) + '</b></td><td class="n">' + (+x.est > 0 ? (+x.est) : +x.est < 0 ? '<span class="pl x">sem controle</span>' : '<span class="pl r">zerado</span>') + '</td></tr>'; }).join('') + '</tbody></table>';
      else corpo = '<p class="sub">Venderam 2 ou mais nos últimos 90 dias e estão sem estoque: candidatos a comprar de novo.</p><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th style="text-align:right">Vendeu (90 dias)</th><th style="text-align:right">Estoque</th></tr></thead><tbody>' +
        (D.repor || []).map(function (x) { return '<tr><td><b>' + esc(x.d || x.ref) + '</b><br><small style="color:#8A95AB">' + esc(x.ref) + '</small></td><td class="hide-m">' + esc(x.m) + '</td><td class="n">' + (+x.q) + '</td><td class="n"><span class="pl r">' + (+x.est || 0) + '</span></td></tr>'; }).join('') + '</tbody></table>';
      M(k('Estoque a custo', R(cu), un.toLocaleString('pt-BR') + ' peças') + k('Estoque a preço de venda', R(ve), 'se vendesse tudo') + k('Parado há +6 meses', R(D.parados_custo), (D.parados_n || 0).toLocaleString('pt-BR') + ' produtos (a custo)', '#B7791F') + k('Abaixo do estoque mínimo', SP.estoque_min != null ? Number(SP.estoque_min).toLocaleString('pt-BR') : '—', 'número do SS') +
        '<div class="c w8"><div class="bar" style="margin-bottom:6px">' + AB.map(function (x) { return '<button class="ch' + (x[0] === F.es ? ' on' : '') + '" data-es="' + x[0] + '">' + x[1] + ' · ' + (x[2] || 0).toLocaleString('pt-BR') + '</button>'; }).join('') + '</div><div style="overflow-x:auto">' + corpo + '</div></div>' +
        '<div class="c w4"><h2>Estoque por grupo</h2><p class="sub">Peças e valor a custo. Foto do estoque do SS de ' + dt(D.foto) + '.</p><table><tbody>' + G.map(function (g) { return '<tr><td><b>' + esc(g.g) + '</b><br><small style="color:#8A95AB">' + (+g.un).toLocaleString('pt-BR') + ' peças</small></td><td class="n"><b>' + R(g.custo) + '</b><br><small style="color:#8A95AB">venda ' + R(g.venda) + '</small></td></tr>'; }).join('') + '</tbody></table></div>');
      document.querySelectorAll('#fx [data-es]').forEach(function (b) { b.onclick = function () { F.es = b.dataset.es; tEstoque(); }; });
    }).catch(falha);
  }

  /* ---------- Corrida de vendas: disputa do dia, da semana e do mês ---------- */
  function periodo(m) { var h = new Date(); h.setHours(0, 0, 0, 0); var de = new Date(h);
    if (m === 'sem') { var w = (h.getDay() + 6) % 7; de = new Date(+h - w * 864e5); } if (m === 'mes') de = new Date(h.getFullYear(), h.getMonth(), 1);
    var ant = m === 'dia' ? [new Date(+h - 7 * 864e5), new Date(+h - 7 * 864e5)] : m === 'sem' ? [new Date(+de - 7 * 864e5), new Date(+de - 864e5)] : [new Date(h.getFullYear(), h.getMonth() - 1, 1), new Date(h.getFullYear(), h.getMonth(), 0)];
    return { de: de, ate: h, ant: ant }; }
  function serie(L, m, de) { var P = {};
    L.forEach(function (v) { var p = pessoa(v[2]); if (GER[p.id] || !EQ.some(function (e) { return e[0] === p.id; })) return; var x;
      if (m === 'dia') { var hm2 = String(v[1] || '12:00').split(':'); x = (+hm2[0] * 60 + (+hm2[1] || 0)); } else { var d = new Date(v[0] + 'T12:00:00'); x = Math.round((d - de) / 864e5); }
      (P[p.id] = P[p.id] || { p: p, pts: [], tot: 0, n: 0 }); P[p.id].tot += +v[3] || 0; P[p.id].n++; P[p.id].pts.push([x, P[p.id].tot]); });
    return Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.tot - a.tot; }); }
  function grafCorrida(S, m, de) {
    var Wd = 760, Hd = 300, pl = 64, pr = 70, pt = 16, pb = 30, x0, x1, lab = [];
    if (m === 'dia') { var agora = new Date(), mn = agora.getHours() * 60 + agora.getMinutes(); x0 = 510; x1 = Math.max(1110, Math.min(1260, mn + 10)); for (var hh = 9; hh * 60 <= x1; hh += 2) lab.push([hh * 60, hh + 'h']); }
    else if (m === 'sem') { x0 = 0; x1 = 5; ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].forEach(function (d, i) { lab.push([i, d]); }); }
    else { x0 = 0; x1 = new Date(de.getFullYear(), de.getMonth() + 1, 0).getDate() - 1; [1, 5, 10, 15, 20, 25, x1 + 1].forEach(function (d) { lab.push([d - 1, String(d)]); }); }
    var mx = Math.max.apply(null, S.map(function (s) { return s.tot; }).concat([1])), top = Math.ceil(mx / (mx > 50000 ? 10000 : mx > 10000 ? 5000 : 1000)) * (mx > 50000 ? 10000 : mx > 10000 ? 5000 : 1000);
    var X = function (x) { return pl + (x - x0) / Math.max(1, x1 - x0) * (Wd - pl - pr); }, Y = function (v) { return pt + (1 - v / top) * (Hd - pt - pb); };
    var o = '<svg viewBox="0 0 ' + Wd + ' ' + Hd + '" style="width:100%;height:auto;display:block">';
    for (var i = 0; i <= 4; i++) { var v = top * i / 4; o += '<line x1="' + pl + '" x2="' + (Wd - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(14,22,40,.07)"/><text x="' + (pl - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end" style="font:600 11px system-ui;fill:#8A95AB">' + (v >= 1000 ? (v / 1000).toLocaleString('pt-BR') + ' mil' : v) + '</text>'; }
    lab.forEach(function (l) { o += '<text x="' + X(l[0]) + '" y="' + (Hd - 8) + '" text-anchor="middle" style="font:600 11px system-ui;fill:#8A95AB">' + l[1] + '</text>'; });
    S.forEach(function (s) { var p = [[x0, 0]].concat(s.pts.map(function (q) { return [q[0], q[1]]; })); var d = 'M' + X(p[0][0]) + ',' + Y(0);
      for (var j = 1; j < p.length; j++) { var a = p[j - 1], b = p[j], cxm = (X(a[0]) + X(b[0])) / 2; d += ' C' + cxm + ',' + Y(a[1]) + ' ' + cxm + ',' + Y(b[1]) + ' ' + X(b[0]) + ',' + Y(b[1]); }
      var u = p[p.length - 1]; o += '<path d="' + d + '" fill="none" stroke="' + s.p.cor + '" stroke-width="3" stroke-linecap="round"/><circle cx="' + X(u[0]) + '" cy="' + Y(u[1]) + '" r="11" fill="' + s.p.cor + '" stroke="#fff" stroke-width="2"/><text x="' + X(u[0]) + '" y="' + (Y(u[1]) + 4) + '" text-anchor="middle" style="font:800 9px system-ui;fill:#fff">' + s.p.nome.slice(0, 2).toUpperCase() + '</text>'; });
    return o + '</svg>'; }
  function tCorrida() {
    F.cm = F.cm || 'dia';
    $('fxTop').innerHTML = '<div class="bar">' + [['dia', 'Hoje'], ['sem', 'Semana'], ['mes', 'Mês']].map(function (x) { return '<button class="ch' + (F.cm === x[0] ? ' on' : '') + '" data-cm="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    document.querySelectorAll('#fx [data-cm]').forEach(function (b) { b.onclick = function () { F.cm = b.dataset.cm; tCorrida(); }; });
    var m = F.cm, pr = periodo(m), hj = new Date();
    Promise.all([api('POST', 'rpc/ges_corrida', { p_de: iso(pr.de), p_ate: iso(pr.ate) }), api('POST', 'rpc/ges_corrida', { p_de: iso(pr.ant[0]), p_ate: iso(pr.ant[1]) }), api('GET', 'nave_config?select=valor&chave=eq.metas')]).then(function (r) {
      var S0 = serie(r[0] || [], m, pr.de), A = {}; serie(r[1] || [], m === 'dia' ? 'sem' : m, pr.ant[0]).forEach(function (x) { A[x.p.id] = x.tot; });
      var MT = (r[2] && r[2][0] && r[2][0].valor) || {}, mk = hj.getFullYear() + '-' + pad(hj.getMonth() + 1), kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {};
      var meta = function (id) { return +(mm[id] != null ? mm[id] : mm.padrao != null ? mm.padrao : 120000); };
      var nomeAnt = m === 'dia' ? SEM[hj.getDay()] + ' passada' : m === 'sem' ? 'semana passada' : 'mês passado';
      var lider = S0[0];
      M('<div class="c w8"><h2>' + (m === 'dia' ? 'Corrida de hoje' : m === 'sem' ? 'Corrida da semana' : 'Corrida do mês') + '</h2><p class="sub">Cada linha é uma atendente somando as vendas ' + (m === 'dia' ? 'ao longo do dia (8h30 às 18h30)' : m === 'sem' ? 'de segunda a sábado' : 'dia a dia') + '. Atualiza com as vendas do SS de hora em hora.</p>' + (S0.length ? grafCorrida(S0, m, pr.de) : '<p class="vz">Ainda sem vendas neste período.</p>') + '</div>' +
        '<div class="c w4"><h2>' + (lider ? '🏆 ' + esc(lider.p.nome) + ' na frente' : 'Ranking') + '</h2><p class="sub">Comparando com ' + nomeAnt + '.</p><table><tbody>' +
        S0.map(function (x, i) { var a = A[x.p.id] || 0, pc = a ? (x.tot / a - 1) * 100 : null, mt = meta(x.p.id);
          return '<tr><td style="width:22px;color:#8A95AB;font-weight:800">' + (i + 1) + '</td><td>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b><br><small style="color:#8A95AB">' + x.n + ' vendas' + (pc == null ? '' : ' · <span class="' + (pc >= 0 ? 'up' : 'dn') + '">' + (pc >= 0 ? '▲' : '▼') + Math.abs(pc).toFixed(0) + '%</span>') + '</small>' +
            (m === 'mes' ? '<div style="height:6px;border-radius:6px;background:rgba(14,22,40,.07);margin-top:5px;overflow:hidden"><i style="display:block;height:100%;width:' + Math.min(100, x.tot / mt * 100) + '%;background:' + x.p.cor + '"></i></div>' : '') + '</td><td class="n"><b>' + R(x.tot) + '</b></td></tr>'; }).join('') + '</tbody></table>' +
        (m === 'mes' ? '<p class="sub" style="margin-top:10px">Barra: quanto já fez da meta do mês (' + R(meta('__')) + ').</p>' : '') + '</div>');
    }).catch(falha);
  }
  /* mini corrida de hoje na Sede (ao lado do prédio) */
  function corridaMini() { var el = document.getElementById('sedeCorrida'); if (!el || el.__t && Date.now() - el.__t < 60000) return; el.__t = Date.now();
    var h = new Date(); api('POST', 'rpc/ges_corrida', { p_de: iso(h), p_ate: iso(h) }).then(function (r) { var S0 = serie(r || [], 'dia', h), mx = (S0[0] && S0[0].tot) || 1;
      el.innerHTML = '<div style="font:12px \'JetBrains Mono\',monospace;letter-spacing:2px;color:#2563EB">CORRIDA DE HOJE</div><div style="font-size:20px;font-weight:800;margin:2px 0 10px">' + (S0[0] ? '🏆 ' + esc(S0[0].p.nome) + ' na frente' : 'Ainda sem vendas hoje') + '</div>' +
        S0.map(function (x) { return '<div style="display:grid;grid-template-columns:28px 1fr auto;gap:8px;align-items:center;margin-top:8px"><span class="av" style="display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;color:#fff;font:800 11px system-ui;background:' + x.p.cor + '">' + esc(x.p.nome.slice(0, 2).toUpperCase()) + '</span><div><div style="font-weight:700;font-size:14px">' + esc(x.p.nome) + ' <small style="color:#8A95AB;font-weight:600">' + x.n + ' vendas</small></div><div style="height:7px;border-radius:7px;background:rgba(14,22,40,.07);margin-top:4px;overflow:hidden"><i style="display:block;height:100%;width:' + (x.tot / mx * 100) + '%;background:' + x.p.cor + ';border-radius:7px"></i></div></div><b style="font-variant-numeric:tabular-nums;font-size:14px">' + R(x.tot) + '</b></div>'; }).join('') +
        '<a href="#fx-corrida" style="display:inline-flex;margin-top:14px;font-weight:750;color:#2563EB;text-decoration:none">Ver a corrida da semana e do mês →</a>'; }).catch(function () { el.__t = 0; }); }
  setInterval(corridaMini, 1000);

  /* ---------- Fluxo de vendas: cada venda do dia, por hora e por atendente ---------- */
  function tFluxo() {
    seletorDia(tFluxo);
    var d0 = +F.d, d1 = d0 + 864e5;
    Promise.all([api('POST', 'rpc/ges_dia', { p_data: iso(F.d) }), regsNave().catch(function () { return []; })]).then(function (r) {
      var D = r[0] || { ss: [] }, NV = (r[1] || []).filter(function (x) { return !x.ex && +x.data >= d0 && +x.data < d1; });
      var L = (D.ss || []).map(function (v) { return { h: v.hora || '', p: pessoa(v.func), cli: v.cliente || 'Consumidor', valor: +v.valor || 0, os: v.os || '', obs: v.obs || '', num: v.num, f: 'SS' }; })
        .concat(NV.map(function (x) { return { h: hm(x.data), p: pessoa(x.dona), fin: x.fin && x.fin !== x.dona ? pessoa(x.fin) : null, cli: (x.cli && x.cli.nome) || 'Sem nome', valor: +x.total || 0, os: x.os, obs: x.canal === 'atacado' ? 'Atacado' : '', f: 'NAVE', desc: +x.desc || 0 }; }))
        .sort(function (a, b) { return a.h < b.h ? -1 : 1; });
      var tot = L.reduce(function (s, x) { return s + x.valor; }, 0), n = L.length;
      var sp = +D.sem_passada || 0, pct = sp ? (tot / sp - 1) * 100 : null;
      var H = {}; for (var h = 8; h <= 19; h++) H[h] = { n: 0, v: 0 };
      L.forEach(function (x) { var hh = +String(x.h).slice(0, 2); if (H[hh]) { H[hh].n++; H[hh].v += x.valor; } });
      var mx = Math.max.apply(null, Object.keys(H).map(function (k) { return H[k].v; })) || 1;
      var P = {}; L.forEach(function (x) { var k = x.p.id; P[k] = P[k] || { p: x.p, n: 0, v: 0, ini: x.h, fim: x.h }; P[k].n++; P[k].v += x.valor; if (x.h < P[k].ini) P[k].ini = x.h; if (x.h > P[k].fim) P[k].fim = x.h; });
      var PP = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.v - a.v; });
      var h1 = '<div class="c w3 k"><small>Vendido no dia</small><b>' + R(tot) + '</b>' + (pct == null ? '' : '<em class="' + (pct >= 0 ? 'up' : 'dn') + '">' + (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct).toFixed(0) + '%</em> <em>vs. ' + SEM[F.d.getDay()] + ' passada</em>') + '</div>' +
        '<div class="c w3 k"><small>Vendas</small><b>' + n + '</b><em>' + (D.sem_passada_n || 0) + ' na semana passada</em></div>' +
        '<div class="c w3 k"><small>Ticket médio</small><b>' + R(n ? tot / n : 0) + '</b><em>por venda</em></div>' +
        '<div class="c w3 k"><small>Primeira · última venda</small><b>' + (n ? L[0].h + ' · ' + L[n - 1].h : '—') + '</b><em>horário das vendas</em></div>';
      var hb = '<div class="c w8"><h2>Vendas por hora</h2><p class="sub">Quanto foi vendido em cada hora do dia.</p><div class="hb">' + Object.keys(H).map(function (k) { var x = H[k]; return '<div><em>' + (x.v ? (x.v >= 1000 ? (x.v / 1000).toFixed(1).replace('.', ',') + 'k' : Math.round(x.v)) : '') + '</em><u style="height:' + Math.max(x.v ? 4 : 0, x.v / mx * 110) + 'px;' + (x.v ? '' : 'background:rgba(14,22,40,.06);height:4px') + '"></u><small>' + k + 'h</small></div>'; }).join('') + '</div></div>';
      var pp = '<div class="c w4"><h2>Por atendente</h2><p class="sub">Vendas do dia e horário da primeira e da última.</p><table><tbody>' + (PP.length ? PP.map(function (x) { return '<tr><td>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b><br><small style="color:#8A95AB">' + x.n + ' vendas · ' + x.ini + '–' + x.fim + '</small></td><td class="n"><b>' + R(x.v) + '</b></td></tr>'; }).join('') : '<tr><td class="vz">Nenhuma venda.</td></tr>') + '</tbody></table></div>';
      var ls = '<div class="c"><h2>Todas as vendas do dia</h2><p class="sub">Em ordem de horário. “SS” veio do SS Ótica (atualiza de hora em hora); “NAVE” foi feita no app.</p><div style="overflow-x:auto"><table><thead><tr><th>Hora</th><th>Atendente</th><th>Cliente</th><th class="hide-m">OS / obs.</th><th style="text-align:right">Valor</th></tr></thead><tbody>' +
        (L.length ? L.map(function (x) { return '<tr><td>' + esc(x.h) + '</td><td>' + avatar(x.p) + esc(x.p.nome) + (x.fin ? ' <small style="color:#8A95AB">→ ' + esc(x.fin.nome) + '</small>' : '') + '</td><td>' + esc(x.cli) + ' <span class="pl ' + (x.f === 'NAVE' ? 'b' : 'x') + '">' + x.f + '</span></td><td class="hide-m" style="color:#4A5670">' + esc([x.os && 'OS ' + x.os, x.obs].filter(Boolean).join(' · ')) + '</td><td class="n"><b>' + R(x.valor, 1) + '</b></td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nenhuma venda neste dia.</td></tr>') + '</tbody></table></div></div>';
      M(h1 + hb + pp + ls);
    }).catch(falha);
  }

  /* ---------- Horários: quem entrou, quando, pausas e saída ---------- */
  function tHoras() {
    seletorDia(tHoras);
    Promise.all([api('POST', 'rpc/ges_atividade', { p_de: iso(F.d), p_ate: iso(F.d) }), api('POST', 'rpc/ges_dia', { p_data: iso(F.d) })]).then(function (r) {
      var A = (r[0] || []).slice().reverse(), SS = (r[1] && r[1].ss) || [];
      var P = {}; EQ.forEach(function (e) { P[e[0]] = { p: pessoa(e[0]), ev: [], vendas: [] }; });
      A.forEach(function (x) { var p = pessoa(x[1]); if (!P[p.id]) P[p.id] = { p: p, ev: [], vendas: [] }; P[p.id].ev.push(x); });
      SS.forEach(function (v) { var p = pessoa(v.func); if (P[p.id]) P[p.id].vendas.push(v.hora); });
      var X = function (t) { var d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); return Math.max(0, Math.min(100, (m - 480) / (1170 - 480) * 100)); };
      var Xh = function (hh) { var p = String(hh).split(':'); var m = +p[0] * 60 + (+p[1] || 0); return Math.max(0, Math.min(100, (m - 480) / (1170 - 480) * 100)); };
      var linhas = Object.keys(P).map(function (k) { var o = P[k]; if (GER[k] && !o.ev.length) return ''; var ev = o.ev, vd = o.vendas.sort();
        var ent = ev.length ? ev[0][0] : null, sai = ev.length ? ev[ev.length - 1][0] : null, pau = [], ab = null, saiuAp = ev.filter(function (x) { return /saiu do aparelho/.test(x[2]); }).pop();
        ev.forEach(function (x) { if (/saiu para pausa/.test(x[2])) ab = x[0]; if (/voltou da pausa/.test(x[2]) && ab) { pau.push([ab, x[0]]); ab = null; } }); if (ab) pau.push([ab, null]);
        var tp = pau.reduce(function (s, x) { return s + ((x[1] || Date.now()) - x[0]); }, 0);
        var semNada = !ev.length && !vd.length;
        var bar = '<div class="tl">' + (ent ? '<i style="left:' + X(ent) + '%;width:' + Math.max(1, X(saiuAp ? saiuAp[0] : sai) - X(ent)) + '%;background:' + o.p.cor + '33"></i>' : '') +
          pau.map(function (x) { return '<i style="left:' + X(x[0]) + '%;width:' + Math.max(.8, X(x[1] || Date.now()) - X(x[0])) + '%;background:repeating-linear-gradient(45deg,#F59E0B66 0 4px,transparent 4px 8px)"></i>'; }).join('') +
          vd.map(function (h) { return '<s title="venda ' + esc(h) + '" style="left:calc(' + Xh(h) + '% - 3px);background:' + o.p.cor + '"></s>'; }).join('') + '</div>';
        return '<div style="padding:12px 0;border-top:1px solid rgba(14,22,40,.06)"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><span>' + avatar(o.p) + '<b>' + esc(o.p.nome) + '</b></span><span style="font-size:13px;color:#4A5670">' +
          (semNada ? '<span class="pl x">sem registro no dia</span>' : (ent ? 'entrou <b>' + hm(ent) + '</b>' : 'sem PIN registrado') + (vd.length ? ' · 1ª venda <b>' + vd[0] + '</b> · última <b>' + vd[vd.length - 1] + '</b>' : '') + (pau.length ? ' · pausas <b>' + Math.round(tp / 6e4) + ' min</b>' : '') + (saiuAp ? ' · saiu <b>' + hm(saiuAp[0]) + '</b>' : sai && sai !== ent ? ' · última ação <b>' + hm(sai) + '</b>' : '')) +
          '</span></div>' + bar + '</div>'; }).join('');
      M('<div class="c"><h2>Horários do dia</h2><p class="sub">Faixa clara: do primeiro ao último registro no app (PIN). Listras: pausas. Tracinhos: cada venda no SS. Expediente 8h–19h30.</p>' + linhas +
        '<div class="hx"><span>8h</span><span>10h</span><span>12h</span><span>14h</span><span>16h</span><span>18h</span><span>19h30</span></div>' +
        '<p class="sub" style="margin-top:12px">Os registros de PIN, pausa e saída passaram a ser guardados no banco em 14/12/2026. Antes disso aparecem só as últimas ações do aparelho e os horários de venda do SS.</p></div>');
    }).catch(falha);
  }

  /* ---------- Quem mexeu: tudo o que cada pessoa fez, com hora ---------- */
  function tMexeu() {
    $('fxTop').innerHTML = '<div class="bar">' + [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias']].map(function (x) { return '<button class="ch' + (F.per === x[0] ? ' on' : '') + '" data-per="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    document.querySelectorAll('#fx [data-per]').forEach(function (b) { b.onclick = function () { F.per = b.dataset.per; tMexeu(); }; });
    var h = new Date(); h.setHours(0, 0, 0, 0); var de = F.per === 'hoje' ? h : new Date(+h - (+F.per - 1) * 864e5);
    Promise.all([api('POST', 'rpc/ges_atividade', { p_de: iso(de), p_ate: iso(h) }), regsNave().catch(function () { return []; })]).then(function (r) {
      var L = (r[0] || []).map(function (x) { return { t: +x[0], p: pessoa(x[1]), txt: x[2], tipo: 'app' }; });
      (r[1] || []).forEach(function (o) { (o.eventos || []).forEach(function (e) { if (+e[0] < +de) return; var m = String(e[1]).match(/por (\w+)|· (\w+)$/); L.push({ t: +e[0], p: pessoa(m ? (m[1] || m[2]) : o.dona), txt: e[1], os: o.os, tipo: 'os' }); }); });
      L.sort(function (a, b) { return b.t - a.t; });
      var nomes = {}; L.forEach(function (x) { nomes[x.p.id] = x.p; });
      var fil = L.filter(function (x) { return (!F.quem || x.p.id === F.quem) && (!F.q || norm(x.txt + ' ' + (x.os || '')).includes(norm(F.q))); });
      var cnt = {}; L.forEach(function (x) { cnt[x.p.id] = (cnt[x.p.id] || 0) + 1; });
      var dAnt = '';
      M('<div class="c"><div class="bar" style="margin-bottom:12px"><button class="ch' + (F.quem ? '' : ' on') + '" data-q="">Todos · ' + L.length + '</button>' + Object.keys(nomes).map(function (k) { return '<button class="ch' + (F.quem === k ? ' on' : '') + '" data-q="' + k + '">' + esc(nomes[k].nome) + ' · ' + cnt[k] + '</button>'; }).join('') +
        '<input class="q" id="mxQ" placeholder="Buscar: OS, cliente, desconto, pausa…" value="' + esc(F.q) + '"></div>' +
        (fil.length ? fil.slice(0, 400).map(function (x) { var d = dia(new Date(x.t)), cab = d !== dAnt ? '<div style="margin:14px 0 2px;font-weight:800;color:#4A5670;font-size:13px">' + SEM[new Date(x.t).getDay()] + ' · ' + d + '</div>' : ''; dAnt = d;
          return cab + '<div class="ev"><time>' + hm(x.t) + '</time><div>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b> · ' + esc(x.txt) + (x.os ? ' <span class="pl b">OS ' + esc(x.os) + '</span>' : '') + '</div></div>'; }).join('') : '<p class="vz">Nada registrado neste período.</p>') + '</div>');
      document.querySelectorAll('#fx [data-q]').forEach(function (b) { b.onclick = function () { F.quem = b.dataset.q; tMexeu(); }; });
      var q = $('mxQ'); if (F.qf) { F.qf = 0; q.focus(); q.setSelectionRange(q.value.length, q.value.length); } q.oninput = function () { clearTimeout(F.qt); F.qt = setTimeout(function () { F.q = q.value; F.qf = 1; tMexeu(); }, 350); };
    }).catch(falha);
  }

  /* ---------- OS ---------- */
  var ETAPA = ['Na loja', 'No laboratório', 'Pronta na loja', 'Entregue'];
  function etapaDe(o) { if (o.entregue) return 3; var ev = (o.eventos || []).map(function (e) { return String(e[1]); }); var ult = ev.filter(function (t) { return /enviado ao laboratório|recebido do laboratório|entregue ao cliente/.test(t); }).pop() || '';
    if (/entregue ao cliente/.test(ult)) return 3; if (/recebido do laboratório/.test(ult)) return 2; if (/enviado ao laboratório/.test(ult)) return 1; return 0; }
  function tOS() {
    var fs = [['todas', 'Todas'], ['0', 'Na loja'], ['1', 'No laboratório'], ['2', 'Prontas'], ['atr', 'Atrasadas'], ['3', 'Entregues']];
    $('fxTop').innerHTML = '';
    regsNave().then(function (R0) {
      var L = R0.filter(function (o) { return !o.ex; }).map(function (o) { var et = etapaDe(o), ev = o.eventos || [], ult = ev[ev.length - 1] || [o.data, 'Venda concluída'];
        var desde = ev.filter(function (e) { return /enviado ao laboratório/.test(e[1]); }).pop(); var dias = Math.floor((Date.now() - (desde ? desde[0] : o.data)) / 864e5);
        return { o: o, et: et, ult: ult, dias: dias, atr: et === 1 && dias > 10, p: pessoa(o.dona) }; });
      var c = { todas: L.length, atr: L.filter(function (x) { return x.atr; }).length }; [0, 1, 2, 3].forEach(function (k) { c[k] = L.filter(function (x) { return x.et === k; }).length; });
      var fil = L.filter(function (x) { return F.osf === 'todas' || (F.osf === 'atr' ? x.atr : String(x.et) === F.osf); }).sort(function (a, b) { return +b.o.data - +a.o.data; });
      var cor = ['x', 'y', 'g', 'b'];
      M('<div class="c"><div class="bar" style="margin-bottom:12px">' + fs.map(function (f) { return '<button class="ch' + (F.osf === f[0] ? ' on' : '') + '" data-osf="' + f[0] + '">' + f[1] + ' · ' + c[f[0]] + '</button>'; }).join('') + '</div>' +
        '<div style="overflow-x:auto"><table><thead><tr><th>OS</th><th>Cliente</th><th>Atendente</th><th>Fase</th><th class="hide-m">Última ação (quem mexeu)</th></tr></thead><tbody>' +
        (fil.length ? fil.map(function (x) { return '<tr data-osx="' + esc(x.o.os) + '" style="cursor:pointer"><td><b>' + esc(x.o.os) + '</b><br><small style="color:#8A95AB">' + dia(new Date(+x.o.data)) + '</small></td><td>' + esc((x.o.cli && x.o.cli.nome) || '—') + '</td><td>' + avatar(x.p) + esc(x.p.nome) + '</td><td><span class="pl ' + (x.atr ? 'r' : cor[x.et]) + '">' + ETAPA[x.et] + (x.et === 1 ? ' · ' + x.dias + ' d' : '') + '</span></td><td class="hide-m" style="color:#4A5670">' + hm(x.ult[0]) + ' ' + dia(new Date(x.ult[0])) + ' · ' + esc(x.ult[1]) + '</td></tr>' +
          '<tr data-osd="' + esc(x.o.os) + '" hidden><td colspan="5"><div style="padding:4px 0 8px">' + (x.o.eventos || []).slice().reverse().map(function (e) { return '<div class="ev"><time>' + hm(e[0]) + ' ' + dia(new Date(e[0])) + '</time><div>' + esc(e[1]) + '</div></div>'; }).join('') + '</div></td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nenhuma OS aqui.</td></tr>') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">OS feitas no app NAVE. Toque numa OS para ver tudo o que aconteceu com ela e quem fez. As OS antigas do SS entram aqui quando a cópia do SS passar a atualizar sozinha.</p></div>');
      document.querySelectorAll('#fx [data-osf]').forEach(function (b) { b.onclick = function () { F.osf = b.dataset.osf; tOS(); }; });
      document.querySelectorAll('#fx [data-osx]').forEach(function (tr) { tr.onclick = function () { var d = document.querySelector('#fx [data-osd="' + tr.dataset.osx + '"]'); if (d) d.hidden = !d.hidden; }; });
    }).catch(falha);
  }

  /* ---------- WhatsApp ---------- */
  function tWA() {
    $('fxTop').innerHTML = '';
    M('<div class="c w8"><h2>WhatsApp da loja</h2><p class="sub">O que esta tela vai mostrar quando o WhatsApp estiver ligado à NAVE.</p>' +
      '<table><tbody>' + [['Conversas abertas agora', 'quem está atendendo cada cliente e há quanto tempo'], ['Sem resposta há mais de 2 h', 'alerta em vermelho, com o nome da atendente'], ['Tempo de resposta', 'média do dia por atendente'], ['Encerradas com motivo', 'comprou, só orçamento, sem resposta do cliente…'],
        ['Volta no mesmo dia', 'vai para quem encerrou; em outro dia entra na fila mostrando o último atendimento'], ['Resumo do dia', 'conversas, vendas que vieram do WhatsApp e pendências']].map(function (x) { return '<tr><td><b>' + x[0] + '</b></td><td style="color:#4A5670">' + x[1] + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="c w4"><h2>Para ligar</h2><p class="sub">Depende de uma coisa só.</p><p><span class="pl r">Falta</span> A Rúbia te adiciona como administrador do portfólio de negócios dela no Meta (Gerenciador de Negócios). Depois disso eu ligo o número da loja à NAVE sem tirar o WhatsApp do celular.</p><p style="color:#4A5670;font-size:14px">Enquanto isso, a tela de demonstração está no app das vendas (Mais › WhatsApp).</p></div>');
  }

  /* ---------- Equipe e metas ---------- */
  function tEquipe() {
    $('fxTop').innerHTML = '';
    var h = new Date();
    Promise.all([api('POST', 'rpc/ges_painel', { p_ano: h.getFullYear(), p_mes: h.getMonth() + 1 }), api('GET', 'nave_config?select=valor&chave=eq.metas'), api('POST', 'rpc/ges_dia', { p_data: iso(h) })]).then(function (r) {
      var D = r[0] || {}, MT = (r[1] && r[1][0] && r[1][0].valor) || {}, DIA = (r[2] && r[2].ss) || [];
      var mk = h.getFullYear() + '-' + pad(h.getMonth() + 1), kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {};
      var meta = function (id) { return +(mm[id] != null ? mm[id] : mm.padrao != null ? mm.padrao : 120000); };
      var hoje = {}; DIA.forEach(function (v) { var p = pessoa(v.func); hoje[p.id] = hoje[p.id] || { n: 0, v: 0 }; hoje[p.id].n++; hoje[p.id].v += +v.valor || 0; });
      var L = (D.func || []).map(function (f) { return { p: pessoa(f[0]), v: +f[1], n: f[2] }; }).filter(function (x) { return !GER[x.p.id]; });
      var du = 0, dr = 0, fim = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate(); for (var d = 1; d <= fim; d++) { var dd = new Date(h.getFullYear(), h.getMonth(), d).getDay(); if (dd !== 0) { if (d < h.getDate()) du++; else dr++; } }
      M('<div class="c"><h2>Equipe no mês</h2><p class="sub">Vendas do mês, meta, quanto falta e quanto precisa vender por dia útil até o fim do mês (' + dr + ' dias úteis restantes).</p><div style="overflow-x:auto"><table><thead><tr><th>Atendente</th><th style="text-align:right">Hoje</th><th style="text-align:right">Mês</th><th style="text-align:right" class="hide-m">Vendas</th><th style="text-align:right" class="hide-m">Ticket</th><th>Meta</th><th style="text-align:right">Precisa por dia</th></tr></thead><tbody>' +
        L.map(function (x, i) { var mt = meta(x.p.id), p = Math.min(100, x.v / mt * 100), hj = hoje[x.p.id] || { n: 0, v: 0 }; return '<tr><td>' + (i === 0 ? '🏆 ' : '') + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b></td><td class="n">' + R(hj.v) + '<br><small style="color:#8A95AB">' + hj.n + ' vendas</small></td><td class="n"><b>' + R(x.v) + '</b></td><td class="n hide-m">' + x.n + '</td><td class="n hide-m">' + R(x.n ? x.v / x.n : 0) + '</td>' +
          '<td style="min-width:140px"><div style="height:8px;border-radius:8px;background:rgba(14,22,40,.07);overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:' + p + '%;background:' + x.p.cor + '"></i></div><small style="color:#8A95AB">' + p.toFixed(0) + '% de ' + R(mt) + '</small></td><td class="n">' + (x.v >= mt ? '<span class="pl g">meta batida</span>' : R(dr ? (mt - x.v) / dr : mt - x.v)) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">Para mudar a meta: app das vendas › Mais › Gerência › 🎯 Metas (com o seu PIN).</p></div>');
    }).catch(falha);
  }

  /* ---------- Atacado ---------- */
  function tAtac() {
    $('fxTop').innerHTML = '<input class="q" id="atQ" placeholder="Buscar ótica, empresa, CNPJ" value="' + esc(F.aq || '') + '">';
    var q = $('atQ'); q.oninput = function () { clearTimeout(F.at); F.at = setTimeout(function () { F.aq = q.value; carrega(); }, 300); };
    var K = ['azul', 'amarela', 'vermelha', 'verde', 'prata', 'laranja', 'preta', 'marrom', 'rosa'], COR = { azul: '#3B82F6', amarela: '#FACC15', vermelha: '#EF4444', verde: '#22C55E', prata: '#CBD5E1', laranja: '#F97316', preta: '#111827', marrom: '#8B5A2B', rosa: '#EC4899' };
    function carrega() {
      Promise.all([api('POST', 'rpc/atac_busca', { q: F.aq || '' }), api('GET', 'nave_config?select=valor&chave=eq.atacado_tabela')]).then(function (r) {
        var L = r[0] || [], T = (r[1] && r[1][0] && r[1][0].valor && r[1][0].valor.precos) || {};
        M('<div class="c w4"><h2>Tabela do atacado</h2><p class="sub">Preço de cada bolinha.</p><table><tbody>' + K.map(function (k) { return '<tr><td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:' + COR[k] + ';margin-right:8px;vertical-align:-1px"></span>' + k + '</td><td class="n"><b>' + R(T[k], 1) + '</b></td></tr>'; }).join('') + '</tbody></table><p class="sub" style="margin-top:10px">Para mudar: app das vendas › Mais › Gerência › 📦 Atacado.</p></div>' +
          '<div class="c w8"><h2>Clientes de atacado</h2><p class="sub">' + L.filter(function (c) { return c.boleto; }).length + ' com boleto liberado nesta lista. ⭐ = preço especial.</p><div style="overflow-x:auto"><table><thead><tr><th>Cliente</th><th class="hide-m">CNPJ / CPF</th><th>Boleto</th><th class="hide-m">Última compra</th><th style="text-align:right">Compras</th></tr></thead><tbody>' +
          (L.length ? L.map(function (c) { var esp = c.precos && Object.keys(c.precos).length; return '<tr><td><b>' + esc(c.fantasia || c.nome) + '</b>' + (esp ? ' ⭐' : '') + (c.fantasia && c.fantasia !== c.nome ? '<br><small style="color:#8A95AB">' + esc(c.nome) + '</small>' : '') + '</td><td class="hide-m">' + esc(c.doc || '—') + '</td><td>' + (c.boleto ? '<span class="pl g">liberado</span>' : '<span class="pl x">não</span>') + '</td><td class="hide-m">' + (c.ultima_venda ? dia(new Date(c.ultima_venda)) + '/' + String(c.ultima_venda).slice(2, 4) : '—') + '</td><td class="n">' + (c.n_vendas || 0) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nenhum cliente.</td></tr>') + '</tbody></table></div></div>');
      }).catch(falha);
    }
    carrega();
  }
})();
