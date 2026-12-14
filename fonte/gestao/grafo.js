/* NAVE Gestão · Graph View (14/12/2026) — a empresa vista como o Graph View do Obsidian:
   nós (áreas, equipe, laboratórios, fornecedores, clientes do atacado) ligados por linhas finas, com física.
   Passar o mouse / tocar acende o nó e as ligações dele; arrastar move; roda do mouse ou pinça = zoom; arrastar o fundo = mover.
   Duplo clique (ou "Abrir" no cartão) abre a tela. Venda nova = pulso da menina até Vendas. Dados reais do banco. */
(function () {
  'use strict';
  var api = function (m, c, b) { return window.NaveNuvem.api(m, c, b); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var Rf = function (v) { return 'R$ ' + Math.round(+v || 0).toLocaleString('pt-BR'); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var GC = { area: '#A78BFA', eq: '#38BDF8', ger: '#FBBF24', lab: '#F87171', forn: '#34D399', cli: '#F472B6', core: '#FFFFFF' };
  var GN = { area: 'Áreas', eq: 'Equipe', ger: 'Gerência', lab: 'Laboratórios', forn: 'Fornecedores', cli: 'Clientes do atacado' };
  var N = [], E = [], by = {}, PU = [];
  function no(id, t, g, w, extra) { if (by[id]) return by[id]; var n = Object.assign({ id: id, t: t, g: g, w: w || 1, x: (Math.random() - .5) * 400, y: (Math.random() - .5) * 400, vx: 0, vy: 0 }, extra || {}); N.push(n); by[id] = n; return n; }
  function li(a, b) { if (by[a] && by[b]) E.push([by[a], by[b]]); }
  function monta(D) {
    N = []; E = []; by = {};
    no('litz', 'Litz', 'core', 9, { go: 'painel' });
    [['painel', 'Painel', 'painel'], ['clientes', 'Clientes', 'clientes'], ['produtos', 'Produtos', 'produtos'], ['os', 'Ordem de serviço', 'os'], ['vendas', 'Vendas', 'fluxo'], ['relatorios', 'Relatórios', 'relatorios'],
      ['financeiro', 'Financeiro', 'financeiro'], ['estoque', 'Estoque', 'estoque'], ['patrimonio', 'Controle patrimonial', 'patrimonio'], ['comissoes', 'Gestão de comissões', 'comissoes'], ['cadastros', 'Cadastros', 'cadastros'],
      ['atacado', 'Atacado', 'atac'], ['corrida', 'Corrida e metas', 'corrida'], ['ia', 'IA da equipe', 'ia'], ['mexeu', 'Quem mexeu', 'mexeu'], ['whats', 'WhatsApp', 'wa'], ['fornecedores', 'Fornecedores', 'fornecedores']].forEach(function (a) { no(a[0], a[1], 'area', 4, { go: a[2] }); });
    [['litz', 'painel'], ['litz', 'vendas'], ['litz', 'clientes'], ['litz', 'os'], ['litz', 'estoque'], ['litz', 'financeiro'], ['litz', 'cadastros'], ['litz', 'relatorios'],
      ['clientes', 'vendas'], ['vendas', 'os'], ['clientes', 'atacado'], ['clientes', 'whats'], ['vendas', 'corrida'], ['vendas', 'comissoes'], ['produtos', 'estoque'], ['produtos', 'vendas'], ['estoque', 'fornecedores'],
      ['financeiro', 'comissoes'], ['financeiro', 'patrimonio'], ['relatorios', 'mexeu'], ['relatorios', 'painel'], ['cadastros', 'fornecedores'], ['cadastros', 'patrimonio'], ['ia', 'vendas'], ['atacado', 'vendas']].forEach(function (l) { li(l[0], l[1]); });
    no('pai', 'Synnuhê', 'ger', 5, { go: 'painel' }); no('mae', 'Rúbia', 'ger', 5, { go: 'financeiro' }); li('pai', 'litz'); li('mae', 'litz'); li('mae', 'financeiro'); li('pai', 'relatorios');
    var F = (D.func || []), mx = Math.max.apply(null, F.map(function (f) { return +f[1]; }).concat([1]));
    [['juliana', 'Juliana'], ['glaucia', 'Gláucia'], ['sandi', 'Sandy'], ['nicole', 'Nycole'], ['gabriele', 'Gabriele'], ['simone', 'Simone']].forEach(function (e) {
      var f = F.find(function (x) { var p = window.GESFX && window.GESFX.pessoa ? window.GESFX.pessoa(x[0]).id : norm(x[0]); return p === e[0]; });
      no(e[0], e[1], 'eq', 2.5 + (f ? +f[1] / mx * 4 : 0), { go: 'equipe', v: f ? Rf(f[1]) + ' no mês · ' + f[2] + ' vendas' : '' }); li(e[0], 'vendas'); li(e[0], 'corrida'); li(e[0], 'ia'); });
    var L = (D.labs || []).slice(0, 10), ml = Math.max.apply(null, L.map(function (x) { return +x.n12; }).concat([1]));
    L.forEach(function (x, i) { no('lab' + i, x.lab, 'lab', 1.5 + x.n12 / ml * 4, { go: 'fornecedores', v: x.n12 + ' OS em 12 meses · ' + x.aent + ' a entregar' }); li('lab' + i, 'os'); });
    var FO = (D.fornec || []).filter(function (x) { return +x.v12 > 0; }).slice(0, 14), mf = Math.max.apply(null, FO.map(function (x) { return +x.v12; }).concat([1]));
    FO.forEach(function (x, i) { no('fo' + i, String(x.nome || '').split(' ').slice(0, 3).join(' '), 'forn', 1.3 + x.v12 / mf * 3.5, { go: 'fornecedores', v: Rf(x.v12) + ' comprados em 12 meses' }); li('fo' + i, 'fornecedores'); });
    var CL = (D.tri || []).filter(function (x) { return x.tipo === 'atacado'; }).slice(0, 16), mc = Math.max.apply(null, CL.map(function (x) { return +x.tot || 0; }).concat([1]));
    CL.forEach(function (x, i) { no('cl' + i, x.fantasia || x.nome, 'cli', 1.2 + (+x.tot || 0) / mc * 3, { go: 'atac', v: Rf(x.tot) + ' em compras' + (x.boleto ? ' · boleto' : '') }); li('cl' + i, 'atacado'); });
    var deg = {}; E.forEach(function (e) { deg[e[0].id] = (deg[e[0].id] || 0) + 1; deg[e[1].id] = (deg[e[1].id] || 0) + 1; }); N.forEach(function (n) { n.deg = deg[n.id] || 0; });
    try { var o = JSON.parse(localStorage.getItem('grafo-pos') || '{}'); N.forEach(function (n) { if (o[n.id]) { n.x = o[n.id][0]; n.y = o[n.id][1]; n.fix = 1; } }); } catch (e) {}
    calor = 1;
  }
  var root, cv, cx, W, H, DPR, cam = { x: 0, y: 0, k: 1 }, hov = null, sel = null, drag = null, raf = 0, calor = 1, t0 = performance.now(), nV = null, filtro = {};
  function tela(x, y) { return [(x - W / 2 - cam.x) / cam.k, (y - H / 2 - cam.y) / cam.k]; }
  function raio(n) { return 3 + Math.sqrt(n.w) * 3.2; }
  function fisica() {
    var vis = N.filter(function (n) { return !filtro[n.g]; });
    for (var i = 0; i < vis.length; i++) { var a = vis[i];
      for (var j = i + 1; j < vis.length; j++) { var b = vis[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + .01, f = 1400 / d2; if (d2 > 160000) continue; var d = Math.sqrt(d2); dx /= d; dy /= d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; } }
    E.forEach(function (e) { var a = e[0], b = e[1]; if (filtro[a.g] || filtro[b.g]) return; var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, L = 60 + (raio(a) + raio(b)) * 1.6, f = (d - L) * .012; dx /= d; dy /= d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; });
    vis.forEach(function (n) { n.vx -= n.x * .0016; n.vy -= n.y * .0016; if (n === drag || n.fix) { n.vx = 0; n.vy = 0; return; } n.vx *= .82; n.vy *= .82; var s = Math.min(8, Math.hypot(n.vx, n.vy)) * calor; var m = Math.hypot(n.vx, n.vy) || 1; n.x += n.vx / m * s; n.y += n.vy / m * s; });
    calor = Math.max(.35, calor * .995);
  }
  function viz(n) { var s = new Set([n]); E.forEach(function (e) { if (e[0] === n) s.add(e[1]); if (e[1] === n) s.add(e[0]); }); return s; }
  function draw(now) {
    if (!cv || !cv.isConnected) { raf = 0; return; }
    if (!root.offsetWidth) { raf = requestAnimationFrame(draw); return; }
    if (Math.abs(root.querySelector('.gv').offsetWidth - W) > 2) tam();
    fisica(); var t = (now - t0) / 1000;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    cx.translate(W / 2 + cam.x, H / 2 + cam.y); cx.scale(cam.k, cam.k);
    var f = hov || sel, V = f ? viz(f) : null;
    E.forEach(function (e) { var a = e[0], b = e[1]; if (filtro[a.g] || filtro[b.g]) return; var on = V && V.has(a) && V.has(b) && (a === f || b === f);
      cx.strokeStyle = on ? '#A78BFA' : 'rgba(200,200,215,' + (V ? .06 : .22) + ')'; cx.lineWidth = (on ? 1.6 : 1) / cam.k; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke(); });
    for (var i = PU.length - 1; i >= 0; i--) { var p = PU[i]; p.t += .02; if (p.t >= 1) { PU.splice(i, 1); p.b.bump = 1; if (p.nx) pulsa(p.b.id, p.nx, p.c); continue; } var x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t, g = cx.createRadialGradient(x, y, 0, x, y, 12); g.addColorStop(0, p.c); g.addColorStop(1, p.c + '00'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 12, 0, 7); cx.fill(); }
    var lbl = cam.k > .75;
    N.forEach(function (n) { if (filtro[n.g]) return; var on = !V || V.has(n), r = raio(n) * (1 + (n.bump || 0) * .5); n.bump = (n.bump || 0) * .92;
      cx.globalAlpha = on ? 1 : .15; cx.fillStyle = n === f ? '#A78BFA' : GC[n.g]; if (n.g === 'core') { cx.shadowColor = 'rgba(167,139,250,.8)'; cx.shadowBlur = 18 + Math.sin(t * 2) * 6; }
      cx.beginPath(); cx.arc(n.x, n.y, r, 0, 7); cx.fill(); cx.shadowBlur = 0;
      if (n === f) { cx.strokeStyle = 'rgba(167,139,250,.5)'; cx.lineWidth = 3 / cam.k; cx.beginPath(); cx.arc(n.x, n.y, r + 5 / cam.k, 0, 7); cx.stroke(); }
      if ((lbl || n.w >= 4 || (V && V.has(n))) && on) { cx.fillStyle = V && V.has(n) ? '#F5F5F7' : 'rgba(220,220,230,.85)'; cx.font = (n.g === 'core' || n.g === 'area' ? '600 ' : '500 ') + (12 / Math.max(.8, cam.k)) + 'px -apple-system,system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillText(n.t, n.x, n.y + r + 13 / Math.max(.8, cam.k)); }
      cx.globalAlpha = 1; });
    raf = requestAnimationFrame(draw);
  }
  function pulsa(a, b, c) { if (by[a] && by[b]) PU.push({ a: by[a], b: by[b], t: 0, c: c || '#34D399' }); }
  function acha(x, y) { var p = tela(x, y), m = null, d = 1e9; N.forEach(function (n) { if (filtro[n.g]) return; var dd = Math.hypot(n.x - p[0], n.y - p[1]); if (dd < raio(n) + 6 / cam.k && dd < d) { d = dd; m = n; } }); return m; }
  function tam() { var el = root.querySelector('.gv'), r = el.getBoundingClientRect(); W = r.width; H = W < 700 ? 560 : Math.max(620, Math.min(780, W * .6)); DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + 'px'; el.style.height = H + 'px'; }
  function cartao(n) { var c = root.querySelector('.gcard'); if (!n) { c.hidden = true; return; }
    var lig = E.filter(function (e) { return e[0] === n || e[1] === n; }).map(function (e) { return e[0] === n ? e[1] : e[0]; });
    c.hidden = false; c.innerHTML = '<div style="font-size:11px;letter-spacing:1.4px;font-weight:800;color:' + GC[n.g] + '">' + (GN[n.g] || 'NÚCLEO').toUpperCase() + '</div><b style="font-size:18px;display:block;margin:2px 0">' + esc(n.t) + '</b>' + (n.v ? '<div style="color:#C8C8D4;font-size:13px">' + esc(n.v) + '</div>' : '') +
      '<div style="color:#8A8A99;font-size:12px;margin-top:8px">Ligado a: ' + lig.slice(0, 8).map(function (x) { return esc(x.t); }).join(', ') + (lig.length > 8 ? '…' : '') + '</div>' + (n.go ? '<button type="button" class="gab">Abrir ' + esc(n.g === 'area' || n.g === 'core' ? n.t : 'a tela') + ' →</button>' : '');
    var b = c.querySelector('.gab'); if (b) b.onclick = function () { abrir(n); }; }
  function abrir(n) { if (!n || !n.go) return; if (n.go === 'ia') { if (window.GESIA) window.GESIA.abrir(); return; } if (window.GESFX) window.GESFX.abre(n.go); }
  function salva() { var o = {}; N.forEach(function (n) { if (n.fix) o[n.id] = [Math.round(n.x), Math.round(n.y)]; }); try { localStorage.setItem('grafo-pos', JSON.stringify(o)); } catch (e) {} }
  var CSS = '#sedeGrafo .gw{display:grid;gap:10px}#sedeGrafo .gv{position:relative;border-radius:24px;overflow:hidden;background:radial-gradient(900px 600px at 50% 45%,#26262E 0,#1C1C21 60%,#17171B 100%);box-shadow:0 10px 30px rgba(30,50,110,.18)}' +
    '#sedeGrafo canvas{position:absolute;inset:0;width:100%;touch-action:none;cursor:grab}#sedeGrafo .gh{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:0 4px}#sedeGrafo .gh b{font-size:18px;font-weight:800;color:#0E1628}#sedeGrafo .gh span{color:#8A95AB;font-size:12.5px;font-weight:650}' +
    '#sedeGrafo .gf{position:absolute;left:14px;top:14px;z-index:2;display:grid;gap:4px;background:rgba(30,30,36,.82);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:10px 12px;color:#D4D4DC;font:600 12.5px -apple-system,system-ui;backdrop-filter:blur(10px)}' +
    '#sedeGrafo .gf label{display:flex;align-items:center;gap:8px;cursor:pointer}#sedeGrafo .gf i{width:10px;height:10px;border-radius:50%;display:inline-block}#sedeGrafo .gf input{margin:0}' +
    '#sedeGrafo .gz{position:absolute;right:14px;top:14px;z-index:2;display:flex;gap:6px}#sedeGrafo .gz button{width:34px;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:rgba(30,30,36,.82);color:#E4E4EA;font:700 16px system-ui;cursor:pointer}' +
    '#sedeGrafo .gcard{position:absolute;right:14px;bottom:14px;z-index:3;width:290px;background:rgba(30,30,36,.92);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:14px;color:#F0F0F4;font:14px -apple-system,system-ui;backdrop-filter:blur(10px)}' +
    '#sedeGrafo .gab{margin-top:10px;width:100%;min-height:38px;border:0;border-radius:10px;background:#7C3AED;color:#fff;font:700 14px system-ui;cursor:pointer}' +
    '@media(max-width:700px){#sedeGrafo .gf{font-size:11px;padding:8px}#sedeGrafo .gcard{left:10px;right:10px;width:auto;bottom:10px}#sedeGrafo .gh span{display:none}}';
  function montaDom(r) {
    root = r; r.__ok = 1;
    if (!document.getElementById('gvCss')) { var st = document.createElement('style'); st.id = 'gvCss'; st.textContent = CSS; document.head.appendChild(st); }
    r.innerHTML = '<div class="gw"><div class="gh"><b>Graph View da Litz</b><span>Passe o mouse ou toque num ponto · arraste para mover · roda do mouse ou pinça = zoom · duplo clique abre a tela</span></div>' +
      '<div class="gv"><canvas></canvas><div class="gf">' + Object.keys(GN).map(function (g) { return '<label><input type="checkbox" data-gg="' + g + '" checked><i style="background:' + GC[g] + '"></i>' + GN[g] + '</label>'; }).join('') + '</div>' +
      '<div class="gz"><button type="button" data-gzz="1">+</button><button type="button" data-gzz="-1">−</button><button type="button" data-gzz="0" title="Centralizar">⌖</button><button type="button" data-gzz="r" title="Reorganizar">↺</button></div><div class="gcard" hidden></div></div></div>';
    cv = r.querySelector('canvas'); cx = cv.getContext('2d'); tam(); if (W < 700) cam.k = .6;
    r.querySelectorAll('[data-gg]').forEach(function (c) { c.onchange = function () { filtro[c.dataset.gg] = !c.checked; calor = 1; }; });
    r.querySelectorAll('[data-gzz]').forEach(function (b) { b.onclick = function () { var z = b.dataset.gzz; if (z === '0') { cam = { x: 0, y: 0, k: W < 700 ? .6 : 1 }; } else if (z === 'r') { N.forEach(function (n) { n.fix = 0; n.x = (Math.random() - .5) * 300; n.y = (Math.random() - .5) * 300; }); try { localStorage.removeItem('grafo-pos'); } catch (e) {} calor = 1; } else cam.k = Math.max(.3, Math.min(3, cam.k * (z === '1' ? 1.25 : .8))); }; });
    var pts = {}, dn = null, pin0 = null;
    var xy = function (e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); var p = xy(e); pts[e.pointerId] = p;
      if (Object.keys(pts).length === 2) { var k = Object.keys(pts); pin0 = { d: Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]), k: cam.k }; dn = null; return; }
      var n = acha(p[0], p[1]); dn = { n: n, p: p, c: { x: cam.x, y: cam.y }, mv: 0 }; if (n) { drag = n; calor = Math.max(calor, .6); } });
    cv.addEventListener('pointermove', function (e) { var p = xy(e); if (pts[e.pointerId]) pts[e.pointerId] = p;
      if (pin0 && Object.keys(pts).length === 2) { var k = Object.keys(pts), d = Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]); cam.k = Math.max(.3, Math.min(3, pin0.k * d / pin0.d)); return; }
      if (dn) { dn.mv += Math.abs(e.movementX) + Math.abs(e.movementY); if (dn.n) { var w = tela(p[0], p[1]); dn.n.x = w[0]; dn.n.y = w[1]; } else { cam.x = dn.c.x + p[0] - dn.p[0]; cam.y = dn.c.y + p[1] - dn.p[1]; cv.style.cursor = 'grabbing'; } return; }
      if (e.pointerType === 'mouse') { hov = acha(p[0], p[1]); cv.style.cursor = hov ? 'pointer' : 'grab'; } });
    var fim = function (e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pin0 = null;
      if (dn) { if (dn.mv < 6) { sel = dn.n; cartao(sel); } else if (dn.n) { dn.n.fix = 1; salva(); } } dn = null; drag = null; cv.style.cursor = 'grab'; };
    cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
    cv.addEventListener('pointerleave', function () { hov = null; });
    cv.addEventListener('dblclick', function (e) { var p = xy(e); abrir(acha(p[0], p[1])); });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); var p = xy(e), w = tela(p[0], p[1]), k = Math.max(.3, Math.min(3, cam.k * (e.deltaY < 0 ? 1.12 : .89))); cam.x = p[0] - W / 2 - w[0] * k; cam.y = p[1] - H / 2 - w[1] * k; cam.k = k; }, { passive: false });
    monta({}); carrega();
    if (!raf) raf = requestAnimationFrame(draw);
  }
  var carregando = 0;
  function carrega() {
    if (carregando || !window.NaveNuvem) return; carregando = 1; var h = new Date();
    Promise.all([api('POST', 'rpc/ges_painel', { p_ano: h.getFullYear(), p_mes: h.getMonth() + 1 }).catch(function () { return {}; }), api('POST', 'rpc/ges_fornecedores', {}).catch(function () { return {}; }), api('POST', 'rpc/ges_triagem', {}).catch(function () { return []; })]).then(function (r) {
      var D = { func: (r[0] || {}).func, labs: (r[1] || {}).labs, fornec: (r[1] || {}).fornec, tri: r[2] }, pos = {}; N.forEach(function (n) { pos[n.id] = [n.x, n.y]; });
      monta(D); N.forEach(function (n) { if (pos[n.id] && !n.fix) { n.x = pos[n.id][0]; n.y = pos[n.id][1]; } });
    }).then(function () { carregando = 0; });
  }
  // venda nova (SS) → pulso da menina até Vendas e de Vendas até a Litz
  function vendas() { if (!cv || !cv.isConnected || !window.NaveNuvem) return;
    api('POST', 'rpc/ges_dia', { p_data: iso(new Date()) }).then(function (d) { var L = (d && d.ss) || []; if (nV != null && L.length > nV) L.slice(nV).forEach(function (v, i) { setTimeout(function () { var id = window.GESFX && window.GESFX.pessoa ? window.GESFX.pessoa(v.func).id : ''; pulsa(by[id] ? id : 'clientes', 'vendas'); setTimeout(function () { pulsa('vendas', 'litz'); }, 900); }, i * 1500); }); nV = L.length; }).catch(function () {}); }
  window.addEventListener('resize', function () { if (cv && cv.isConnected) tam(); });
  setInterval(function () { var r = document.getElementById('sedeGrafo'); if (r && r.offsetWidth && (!r.__ok || !r.querySelector('canvas'))) montaDom(r); }, 400);
  setInterval(vendas, 60000); setTimeout(vendas, 2500);
  setInterval(function () { if (cv && cv.isConnected) carrega(); }, 300000);
})();
