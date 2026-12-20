/* NAVE Gestão · Sede (planta da Litz vista de cima, imagem do Gemini do Synnuhê).
   Cada sala é clicável; o bonequinho anda pelos corredores até a sala e abre o painel com os números de hoje.
   Coordenadas em pixels da imagem (1320 × 713). */
(function () {
  'use strict';
  var W = 1320, H = 713, VEL = 170; // velocidade em px da imagem por segundo
  /* corredores: só por onde dá para andar (o chão claro do open space) */
  var N = {
    tl: [436, 194], tm: [662, 194], tr: [870, 194],
    ml: [438, 252], mm: [662, 252], mr: [872, 252],
    cl: [440, 302], cm: [662, 302], cr: [874, 302],
    l4: [442, 355], m4: [662, 355], r4: [876, 355],
    bl: [444, 407], bm: [662, 407], br: [878, 407]
  };
  var E = [['tl', 'tm'], ['tm', 'tr'], ['bl', 'bm'], ['bm', 'br'],
    ['tl', 'ml'], ['ml', 'cl'], ['cl', 'l4'], ['l4', 'bl'],
    ['tm', 'mm'], ['mm', 'cm'], ['cm', 'm4'], ['m4', 'bm'],
    ['tr', 'mr'], ['mr', 'cr'], ['cr', 'r4'], ['r4', 'br']];
  var VIZ = {}; Object.keys(N).forEach(function (k) { VIZ[k] = []; });
  E.forEach(function (e) { VIZ[e[0]].push(e[1]); VIZ[e[1]].push(e[0]); });
  var dist = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  function rotaNos(de, para) { // Dijkstra
    var d = {}, ant = {}, q = Object.keys(N); q.forEach(function (k) { d[k] = Infinity; }); d[de] = 0;
    while (q.length) { q.sort(function (a, b) { return d[a] - d[b]; }); var u = q.shift(); if (u === para) break;
      VIZ[u].forEach(function (v) { var nd = d[u] + dist(N[u], N[v]); if (nd < d[v]) { d[v] = nd; ant[v] = u; } }); }
    var r = [para]; while (r[0] !== de) { r.unshift(ant[r[0]]); if (!r[0]) return [de, para]; } return r;
  }
  /* salas: r = áreas clicáveis; de = nó do corredor; c = caminho do corredor até onde o bonequinho para */
  var S = [
    { id: 'metas', nome: 'Sala de metas', g: 'Diretoria', r: [[470, 30, 592, 185]], lb: [520, 38], de: 'tm', c: [[560, 194], [560, 178], [530, 150]], tela: '#fx-corrida', ic: '🏁' },
    { id: 'dir', nome: 'Diretoria · Painel', g: 'Diretoria', r: [[592, 25, 735, 185]], lb: [663, 112], de: 'tm', c: [[662, 178], [662, 150]], tela: '#fx-painel', ic: '👑' },
    { id: 'rubia', nome: 'Sala da Rubia · Financeiro', g: 'Diretoria', r: [[735, 30, 852, 185]], lb: [806, 38], de: 'tm', c: [[770, 194], [770, 178], [795, 150]], tela: '#fx-financeiro', ic: '💼' },
    { id: 'lab', nome: 'Laboratório · OS', g: 'Escritório', r: [[140, 205, 398, 300]], lb: [270, 214], de: 'ml', c: [[408, 252], [330, 262]], tela: '#fx-os', ic: '🔬' },
    { id: 'exp', nome: 'Almoxarifado · Patrimônio', g: 'Escritório', r: [[100, 300, 398, 410]], lb: [250, 312], de: 'l4', c: [[408, 355], [300, 368]], tela: '#fx-patrimonio', ic: '🪑' },
    { id: 'cli', nome: 'Clientes', g: 'Open space', r: [[478, 198, 636, 300]], lb: [548, 206], de: 'mm', c: [[628, 252]], tela: '#fx-clientes', ic: '👥' },
    { id: 'ata', nome: 'Atacado', g: 'Open space', r: [[470, 302, 636, 406]], lb: [545, 310], de: 'm4', c: [[628, 355]], tela: '#fx-atac', ic: '🏢' },
    { id: 'fin', nome: 'Comissões', g: 'Open space', r: [[690, 198, 848, 300]], lb: [780, 206], de: 'mm', c: [[696, 252]], tela: '#fx-comissoes', ic: '💵' },
    { id: 'forn', nome: 'Fornecedores', g: 'Open space', r: [[690, 302, 852, 406]], lb: [782, 310], de: 'm4', c: [[696, 355]], tela: '#fx-fornecedores', ic: '🚚' },
    { id: 'est', nome: 'Estoque', g: 'Escritório', r: [[880, 105, 1125, 200]], lb: [1000, 112], de: 'tr', c: [[892, 182], [990, 176]], tela: '#fx-estoque', ic: '🗄️' },
    { id: 'aud', nome: 'Auditoria · Relatórios', g: 'Escritório', r: [[900, 202, 1032, 302]], lb: [966, 210], de: 'mr', c: [[908, 262], [962, 268]], tela: '#fx-relatorios', ic: '🛡️' },
    { id: 'bib', nome: 'Biblioteca · IA', g: 'Escritório', r: [[930, 302, 1095, 410]], lb: [1012, 312], de: 'r4', c: [[912, 372], [1000, 380]], tela: '#fx-ia', ic: '📚' },
    { id: 'ent', nome: 'Entrada · Horários', g: 'Loja', r: [[452, 412, 872, 560], [440, 560, 880, 690]], lb: [662, 655], de: 'bm', c: [[815, 407], [815, 452], [745, 538]], tela: '#fx-horas', ic: '🚪' },
    { id: 'v1', nome: 'Vendas', g: 'Loja', r: [[40, 412, 398, 555]], lb: [215, 420], de: 'bl', c: [[422, 440], [400, 478], [300, 520]], tela: '#/Main', ic: '👓' },
    { id: 'v2', nome: 'Vitrine · Produtos', g: 'Loja', r: [[100, 556, 440, 668]], lb: [270, 650], de: 'bl', c: [[422, 440], [400, 478], [300, 520], [260, 600]], tela: '#fx-produtos', ic: '🕶️' },
    { id: 'cx', nome: 'Caixa', g: 'Loja', r: [[925, 412, 1095, 556]], lb: [1010, 420], de: 'br', c: [[900, 440], [918, 478], [985, 488]], tela: '#fx-fluxo', ic: '💳' },
    { id: 'v3', nome: 'Balcão · Cadastros', g: 'Loja', r: [[1095, 412, 1262, 570], [885, 570, 1215, 668]], lb: [1060, 650], de: 'br', c: [[900, 440], [918, 478], [1010, 560], [1140, 590]], tela: '#fx-cadastros', ic: '🗂️' }
  ];
  var porId = {}; S.forEach(function (s) { porId[s.id] = s; });
  var G = function () { return window.GES || {}; };
  var R = function (x) { return 'R$ ' + Math.round(+x || 0).toLocaleString('pt-BR'); };
  var pl = function (n, um, varios) { n = +n || 0; return n + ' ' + (n === 1 ? um : varios); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  /* números reais de cada sala */
  function status(s) {
    var h = G().hoje, d = G().sede || {}, m = G().mes;
    var pct = d.mes_ant_liq ? (d.mes_liq / d.mes_ant_liq - 1) * 100 : null;
    var sg = function (p) { return p == null ? '' : (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(1).replace('.', ',') + '%'; };
    switch (s.id) {
      case 'dir': return h ? R(h.vendido) + ' vendido hoje' : 'Resumo do dia';
      case 'rubia': return 'Contas e caixa';
      case 'metas': return pct == null ? 'Mês' : 'Mês ' + sg(pct);
      case 'lab': return h ? pl(h.atras, 'OS atrasada', 'OS atrasadas') + ' · ' + (d.ss_a_entregar_n || 0) + ' a entregar' : '…';
      case 'exp': return 'Móveis e equipamentos';
      case 'cli': return d.receitas_vencendo != null ? d.receitas_vencendo + ' receitas vencendo' : '…';
      case 'ata': return 'Boleto e preços';
      case 'fin': return 'Comissão do mês';
      case 'forn': return 'Labs e compras';
      case 'est': return d.catalogo ? d.catalogo.toLocaleString('pt-BR') + ' no catálogo' : '…';
      case 'aud': return 'Todos os relatórios';
      case 'bib': return 'IA da equipe';
      case 'ent': return h ? h.clientesAgora + ' atendendo · vez: ' + h.vez : '…';
      case 'cx': return h ? R(h.recebido) + ' recebido hoje' : '…';
      case 'v2': return 'Catálogo da loja';
      case 'v3': return 'Equipe, fornecedores…';
      default: return h ? pl(h.nVendas, 'venda hoje', 'vendas hoje') : '…';
    }
  }
  function funcoes(s) {
    var h = G().hoje || {}, d = G().sede || {}, m = G().mes || {};
    var vez = ['Quem é a vez?', h.people ? 'A vez é de ' + (h.vez || '—') + '. Em atendimento agora: ' + ((h.people || []).filter(function (p) { return p.st === 'atend'; }).map(function (p) { return p.name; }).join(', ') || 'ninguém') + '.' : 'Carregando a fila…'];
    var hoje = ['Vendas de hoje', (h.teste ? 'Até o lançamento, as vendas da NAVE são de teste. ' : '') + 'Hoje: ' + (h.nVendas || 0) + ' vendas, ' + R(h.vendido) + ' vendido e ' + R(h.recebido) + ' recebido.'];
    var mes = ['Como está o mês?', m.liq != null ? 'Até agora: ' + R(m.liq) + ' em ' + (m.n || 0) + ' vendas (ticket ' + R(m.n ? m.liq / m.n : 0) + '). Mesmo período do mês passado: ' + R(m.ant_liq) + '.' : 'Abra a tela Mês para carregar.'];
    var M = {
      dir: [['Resumo do dia', 'Vendido hoje ' + R(h.vendido) + ' · ' + (h.atras || 0) + ' OS atrasadas · ' + (h.prontas || 0) + ' prontas na NAVE · ' + (d.ss_a_entregar_n || 0) + ' OS do SS Ótica a entregar · ' + (d.receitas_vencendo || 0) + ' receitas vencendo em 30 dias.'], mes],
      rubia: [['Resumo do dia', 'Vendido hoje ' + R(h.vendido) + ' · recebido ' + R(h.recebido) + ' · ' + (h.clientesAgora || 0) + ' em atendimento agora.'], mes],
      metas: [mes, ['Desconto dado', m.desc != null ? R(m.desc) + ' de desconto no mês (' + (m.bruto ? (m.desc / m.bruto * 100).toFixed(1).replace('.', ',') : '0') + '% do preço de tabela).' : 'Abra a tela Mês.']],
      lab: [['OS atrasadas', (h.atras || 0) + ' OS da NAVE há mais de 10 dias no laboratório.'], ['Prontas sem retirada', (h.prontas || 0) + ' prontas na NAVE e ' + (d.ss_a_entregar_n || 0) + ' OS do SS Ótica ainda a entregar.']],
      exp: [['A entregar', (d.ss_a_entregar_n || 0) + ' OS do SS Ótica estão a entregar.']],
      cli: [['Receitas vencendo', (d.receitas_vencendo || 0) + ' receitas vencem nos próximos 30 dias: bons clientes para chamar no WhatsApp.'], ['Base de clientes', (d.clientes || 0).toLocaleString('pt-BR') + ' clientes no histórico do SS Ótica.']],
      ata: [['Triagem CNPJ', (d.cnpj || 0) + ' empresas com CNPJ para marcar como atacado ou varejo.']],
      fin: [['Recebido no mês', m.recebido != null ? R(m.recebido) + ' recebido no mês (' + R(m.sinal_recebido) + ' em sinais).' : 'Abra a tela Mês.']],
      forn: [['Compras', 'Notas de compra e fornecedores ficam na tela Fornecedores (em construção).']],
      est: [['Catálogo', (d.catalogo || 0).toLocaleString('pt-BR') + ' armações e óculos de sol no catálogo da loja.']],
      aud: [['Como funciona', 'Toda ação na NAVE fica com nome e PIN de quem fez. A tela Equipe e auditoria mostra o histórico.']],
      bib: [['Segundo cérebro', 'As notas da loja ficam na tela Hoje → Segundo cérebro.']],
      ent: [vez, hoje],
      cx: [['Recebido hoje', 'Recebido hoje na NAVE: ' + R(h.recebido) + '.'], hoje]
    };
    return M[s.id] || [vez, hoje];
  }
  function equipe(s) {
    var h = G().hoje; if (!h || !h.people) return [];
    if (/^v|ent/.test(s.id)) return h.people;
    if (s.id === 'dir') return [{ i: 'SY', name: 'Synnuhê', note: 'Diretoria' }];
    if (s.id === 'rubia') return [{ i: 'RU', name: 'Rubia', note: 'Gerência' }];
    return [];
  }
  /* ---------- estado ---------- */
  /* estado: no = último cruzamento do corredor alcançado; feito = pontos andados depois dele (para voltar pelo mesmo caminho) */
  var st = { pos: null, no: 'bm', feito: [], fila: [], alvo: null, aberta: null, sel: null, t: 0, raf: 0 };
  (function () { var e = porId.ent; st.feito = e.c.map(function (p) { return p.slice(); }); st.pos = e.c[e.c.length - 1].slice(); })();
  function ir(id) {
    var s = porId[id]; if (!s) return;
    st.sel = id; st.aberta = null; st.alvo = id;
    var f = st.feito.slice().reverse().map(function (p) { return { p: p, no: null }; });
    rotaNos(st.no, s.de).forEach(function (k) { f.push({ p: N[k], no: k }); });
    s.c.forEach(function (p) { f.push({ p: p, no: null }); });
    st.fila = f;
    if (!st.raf) { st.t = performance.now(); st.raf = requestAnimationFrame(passo); }
    desenha(); rolaAte(s);
  }
  function chegou(q) { if (q.no) { st.no = q.no; st.feito = []; } else st.feito.push(q.p.slice()); }
  function passo(t) {
    var dt = Math.min(0.05, (t - st.t) / 1000); st.t = t; var anda = VEL * dt;
    while (anda > 0 && st.fila.length) { var q = st.fila[0], p = q.p, d = dist(st.pos, p);
      if (d <= anda) { st.pos = p.slice(); st.fila.shift(); chegou(q); anda -= d; } else { st.pos = [st.pos[0] + (p[0] - st.pos[0]) * anda / d, st.pos[1] + (p[1] - st.pos[1]) * anda / d]; anda = 0; } }
    posiciona(!!st.fila.length);
    if (st.fila.length) st.raf = requestAnimationFrame(passo); else { st.raf = 0; if (st.alvo) { st.aberta = st.alvo; st.alvo = null; desenha(); var pn = document.getElementById('sdPainel'); if (pn && window.innerWidth < 1000) pn.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  }
  function posiciona(andando) { var b = document.getElementById('sdBoneco'); if (!b) return;
    
    b.setAttribute('transform', 'translate(' + st.pos[0].toFixed(1) + ' ' + st.pos[1].toFixed(1) + ')'); b.setAttribute('class', andando ? 'anda' : ''); }
  function rolaAte(s) { var sc = document.getElementById('sdRola'); if (!sc || sc.scrollWidth <= sc.clientWidth + 4) return;
    var cx = (s.r[0][0] + s.r[0][2]) / 2 / W * sc.scrollWidth; sc.scrollTo({ left: Math.max(0, cx - sc.clientWidth / 2), behavior: 'smooth' }); }
  /* ---------- desenho ---------- */
  var CSS = '#sedePlanta{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start}' +
    '@media(max-width:1000px){#sedePlanta{grid-template-columns:1fr}}' +
    '#sedePlanta{color:#0E1628}#sedePlanta .pl{background:rgba(255,255,255,.62);backdrop-filter:blur(22px);box-shadow:0 10px 30px rgba(30,50,110,.10);border:1px solid rgba(14,22,40,.08);border-radius:28px;padding:18px;min-width:0}' +
    '#sdRola{overflow-x:auto;border-radius:18px}#sdMapa{position:relative;min-width:820px;aspect-ratio:' + W + '/' + H + '}' +
    '#sdMapa img{position:absolute;inset:0;width:100%;height:100%;border-radius:18px;box-shadow:0 0 0 1px rgba(14,22,40,.08),0 20px 60px rgba(30,50,110,.18);user-select:none;-webkit-user-drag:none}' +
    '#sdMapa svg{position:absolute;inset:0;width:100%;height:100%}' +
    '#sdMapa .hit{fill:rgba(255,208,48,0);stroke:transparent;stroke-width:3;cursor:pointer;transition:fill .15s}' +
    '#sdMapa .hit:hover,#sdMapa .hit.sel{fill:rgba(255,208,48,.16);stroke:#FFD030}' +
    '#sdMapa .rot{position:absolute;transform:translate(-50%,0);background:rgba(255,255,255,.94);border:1px solid rgba(37,99,235,.25) !important;color:#0E1628;border:0;border-radius:12px;padding:5px 10px;font:700 12px Inter,sans-serif;white-space:nowrap;cursor:pointer;display:flex;flex-direction:column;align-items:center;line-height:1.25;box-shadow:0 4px 14px rgba(0,0,0,.25)}' +
    '#sdMapa .rot small{font-weight:600;font-size:10.5px;color:#2563EB}#sdMapa .rot.sel{background:#FFD030;color:#101418}#sdMapa .rot.sel small{color:#101418}' +
    '#sdBoneco .pe{transform-box:fill-box;transform-origin:50% 0}#sdBoneco.anda .pa{animation:sdP .32s infinite alternate}#sdBoneco.anda .pb{animation:sdP .32s infinite alternate-reverse}' +
    '#sdBoneco.anda .cp{animation:sdC .32s infinite alternate}@keyframes sdP{from{transform:rotate(-24deg)}to{transform:rotate(24deg)}}@keyframes sdC{from{transform:translateY(0)}to{transform:translateY(-1.5px)}}' +
    '#sedePlanta .pn{background:rgba(255,255,255,.62);backdrop-filter:blur(22px);box-shadow:0 10px 30px rgba(30,50,110,.10);border:1px solid rgba(14,22,40,.08);backdrop-filter:blur(8px);border-radius:28px;padding:22px;position:sticky;top:16px}' +
    '#sedePlanta .pn h3{margin:4px 0 2px;font-size:22px;font-weight:800}#sedePlanta .mono{font:12px "JetBrains Mono",monospace;letter-spacing:2px;color:#2563EB}' +
    '#sedePlanta .fn{display:block;width:100%;text-align:left;margin-top:8px;padding:10px 12px;border-radius:12px;border:1px solid rgba(14,22,40,.08);background:#fff;color:#0E1628;font:600 14px Inter,sans-serif;cursor:pointer}' +
    '#sedePlanta .fn:hover{border-color:rgba(37,99,235,.4);background:#EEF4FF}#sedePlanta .resp{margin-top:8px;padding:12px 14px;border-radius:14px;background:#EEF4FF;border:1px solid rgba(37,99,235,.25);color:#0E1628;font-size:14px;line-height:1.5}' +
    '#sedePlanta .pp{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(14,22,40,.06)}#sedePlanta .av{width:34px;height:34px;border-radius:50%;background:#E5EEFF;color:#2563EB;display:flex;align-items:center;justify-content:center;font:800 12px Inter,sans-serif;flex:none}' +
    '#sedePlanta .ir{display:inline-flex;margin-top:14px;min-height:44px;align-items:center;padding:0 16px;border-radius:14px;background:#2563EB;color:#fff;text-decoration:none;font-weight:800;box-shadow:0 0 22px rgba(37,99,235,.25)}' +
    '#sedePlanta .gr{margin-top:14px;display:grid;gap:10px}#sedePlanta .gr b{font:12px "JetBrains Mono",monospace;letter-spacing:2px;color:#8A95AB}#sedePlanta .chs{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}' +
    '#sedePlanta .ch{min-height:40px;padding:0 14px;border-radius:12px;border:1px solid rgba(14,22,40,.08);background:#fff;color:#0E1628;font:700 14px Inter,sans-serif;cursor:pointer}#sedePlanta .ch.on{background:#fff;color:#0E1628;border-color:rgba(37,99,235,.4)}';
  var resposta = null;
  function boneco() {
    return '<g id="sdBoneco" transform="translate(' + st.pos[0].toFixed(1) + ' ' + st.pos[1].toFixed(1) + ')"><g transform="scale(1.35)"><ellipse cx="0" cy="1" rx="9" ry="3.5" fill="rgba(0,0,0,.28)"/>' +
      '<g class="cp"><rect class="pe pa" x="-4.6" y="-9" width="3.4" height="10" rx="1.6" fill="#101418"/><rect class="pe pb" x="1.2" y="-9" width="3.4" height="10" rx="1.6" fill="#101418"/>' +
      '<rect x="-6.5" y="-23" width="13" height="16" rx="5" fill="#00A3DE" stroke="#fff" stroke-width="1.4"/><circle cx="0" cy="-28.5" r="5.6" fill="#F2C9A0" stroke="#fff" stroke-width="1.4"/>' +
      '<path d="M-5.6 -30 a5.6 5.6 0 0 1 11.2 0 z" fill="#101418"/></g></g></g>';
  }
  function desenha() {
    var raiz = document.getElementById('sedePlanta'); if (!raiz) return;
    if (raiz.__ok && !document.getElementById('sdSvg')) { raiz.__ok = 0; raiz.innerHTML = ''; }
    if (raiz.style.display === 'none') return;
    if (!raiz.__ok) {
      raiz.__ok = 1; var css = document.createElement('style'); css.textContent = CSS; raiz.appendChild(css);
      var pl = document.createElement('section'); pl.className = 'pl'; pl.setAttribute('aria-label', 'Planta da sede');
      pl.innerHTML = '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;margin:2px 4px 12px"><div><div class="mono">SEDE · LITZ ARMAÇÕES</div><div style="font-size:22px;font-weight:800">Clique numa sala: o bonequinho vai até lá</div></div><span style="padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.8);border:1px solid rgba(14,22,40,.08);font-size:13px;font-weight:600;color:#8A95AB">' + S.length + ' setores · números de hoje</span></div>' +
        '<div id="sdRola"><div id="sdMapa"><img src="sede-litz.webp" alt="Planta da sede da Litz vista de cima" draggable="false"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" id="sdSvg"></svg><div id="sdRots"></div></div></div><div class="gr" id="sdLista"></div>';
      var pn = document.createElement('aside'); pn.className = 'pn'; pn.id = 'sdPainel';
      raiz.appendChild(pl); raiz.appendChild(pn);
      raiz.addEventListener('click', function (e) { var t = e.target.closest('[data-sala]'); if (t) { resposta = null; ir(t.getAttribute('data-sala')); return; }
        var f = e.target.closest('[data-fn]'); if (f) { var s = porId[st.aberta || st.sel]; if (s) { resposta = funcoes(s)[+f.getAttribute('data-fn')]; desenhaPainel(); } } });
    }
    document.getElementById('sdSvg').innerHTML = S.map(function (s) { return s.r.map(function (r) { return '<rect class="hit' + (st.sel === s.id ? ' sel' : '') + '" data-sala="' + s.id + '" x="' + r[0] + '" y="' + r[1] + '" width="' + (r[2] - r[0]) + '" height="' + (r[3] - r[1]) + '" rx="8"><title>' + esc(s.nome) + '</title></rect>'; }).join(''); }).join('') + boneco();
    document.getElementById('sdRots').innerHTML = S.map(function (s) { return '<button type="button" class="rot' + (st.sel === s.id ? ' sel' : '') + '" data-sala="' + s.id + '" style="left:' + (s.lb[0] / W * 100) + '%;top:' + (s.lb[1] / H * 100) + '%">' + s.ic + ' ' + esc(s.nome) + '<small>' + esc(status(s)) + '</small></button>'; }).join('');
    var grupos = ['Loja', 'Open space', 'Escritório', 'Diretoria'];
    document.getElementById('sdLista').innerHTML = grupos.map(function (g) { return '<div><b>' + g.toUpperCase() + '</b><div class="chs">' + S.filter(function (s) { return s.g === g; }).map(function (s) { return '<button type="button" class="ch' + (st.sel === s.id ? ' on' : '') + '" data-sala="' + s.id + '">' + s.ic + ' ' + esc(s.nome) + '</button>'; }).join('') + '</div></div>'; }).join('');
    posiciona(!!st.fila.length); desenhaPainel();
  }
  function desenhaPainel() {
    var pn = document.getElementById('sdPainel'); if (!pn) return;
    var id = st.aberta;
    if (!id) { var s0 = st.sel && porId[st.sel];
      pn.innerHTML = s0 ? '<div class="mono">A CAMINHO</div><h3>' + s0.ic + ' ' + esc(s0.nome) + '</h3><p style="color:#8A95AB">O bonequinho está indo até a sala…</p>'
        : '<div class="mono">COMO USAR</div><h3>Cada setor é uma sala</h3><p style="color:#8A95AB;line-height:1.5">Clique numa sala da imagem ou na lista embaixo. O bonequinho anda pelos corredores até lá e abre o painel com os números de hoje. Se clicar em outra sala no meio do caminho, ele volta pelo corredor e muda o rumo.</p>';
      return; }
    var s = porId[id], fs = funcoes(s), eq = equipe(s);
    pn.innerHTML = '<div class="mono">' + esc(s.g.toUpperCase()) + '</div><h3>' + s.ic + ' ' + esc(s.nome) + '</h3><div style="color:#2563EB;font-weight:700">' + esc(status(s)) + '</div>' +
      (eq.length ? '<div style="margin-top:12px">' + eq.map(function (p) { return '<div class="pp"><span class="av">' + esc(p.i) + '</span><span><b>' + esc(p.name) + '</b><br><small style="color:#8A95AB">' + esc(p.note || '') + '</small></span></div>'; }).join('') + '</div>' : '') +
      '<div style="margin-top:14px" class="mono">PERGUNTE À SALA</div>' + fs.map(function (f, i) { return '<button type="button" class="fn" data-fn="' + i + '">' + esc(f[0]) + '</button>'; }).join('') +
      (resposta ? '<div class="resp">' + esc(resposta[1]) + '</div>' : '') +
      '<a class="ir" href="' + s.tela + '">Abrir a tela do setor →</a>';
  }
  window.__gesDepois = function () { var r = document.getElementById('sedePlanta'); if (r) desenha(); };
})();
