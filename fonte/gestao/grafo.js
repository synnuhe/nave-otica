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
  var GC = { area: '#8B5CF6', eq: '#22D3EE', ger: '#FBBF24', lab: '#FB7185', forn: '#34D399', cli: '#F472B6', core: '#FFFFFF' };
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
  var auto = true, root, cv, cx, W, H, DPR, cam = { x: 0, y: 0, k: 1 }, hov = null, sel = null, drag = null, raf = 0, calor = 1, t0 = performance.now(), nV = null, filtro = {};
  function tela(x, y) { return [(x - W / 2 - cam.x) / cam.k, (y - H / 2 - cam.y) / cam.k]; }
  function raio(n) { return 3.5 + Math.sqrt(n.w) * 3.6; }
  function fisica() {
    var vis = N.filter(function (n) { return !filtro[n.g]; });
    for (var i = 0; i < vis.length; i++) { var a = vis[i];
      for (var j = i + 1; j < vis.length; j++) { var b = vis[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + .01, f = ((a.g === 'area' || a.g === 'core') && (b.g === 'area' || b.g === 'core') ? 4200 : 2000) / d2; if (d2 > 250000) continue; var d = Math.sqrt(d2); dx /= d; dy /= d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; } }
    E.forEach(function (e) { var a = e[0], b = e[1]; if (filtro[a.g] || filtro[b.g]) return; var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, L = 70 + (raio(a) + raio(b)) * 1.8, f = (d - L) * .012; dx /= d; dy /= d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; });
    vis.forEach(function (n) { n.vx -= n.x * .0016; n.vy -= n.y * .0016; if (n === drag || n.fix) { n.vx = 0; n.vy = 0; return; } n.vx *= .82; n.vy *= .82; var s = Math.min(8, Math.hypot(n.vx, n.vy)) * calor; var m = Math.hypot(n.vx, n.vy) || 1; n.x += n.vx / m * s; n.y += n.vy / m * s; });
    calor = Math.max(.35, calor * .995);
  }
  function viz(n) { var s = new Set([n]); E.forEach(function (e) { if (e[0] === n) s.add(e[1]); if (e[1] === n) s.add(e[0]); }); return s; }
  /* ---- visual de rede neural: brilho somado (lighter), axônios curvos, sinais correndo, sinapses disparando ---- */
  var SPR = {};
  function sprite(c) { if (SPR[c]) return SPR[c]; var S = 128, o = document.createElement('canvas'); o.width = o.height = S; var g = o.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, c); gr.addColorStop(.18, c + 'CC'); gr.addColorStop(.42, c + '33'); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.fillRect(0, 0, S, S); return (SPR[c] = o); }
  var POE = []; for (var q = 0; q < 140; q++) POE.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), s: Math.random() * 6.28 });
  var SIN = [], ultFogo = 0;
  function curva(a, b) { var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y; return [mx - dy * .18, my + dx * .18]; }
  function ponto(a, b, c, u) { return [(1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c[0] + u * u * b.x, (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c[1] + u * u * b.y]; }
  function draw(now) {
    if (!cv || !cv.isConnected) { raf = 0; return; }
    if (!root.offsetWidth) { raf = requestAnimationFrame(draw); return; }
    if (Math.abs(root.querySelector('.gv').offsetWidth - W) > 2) tam();
    fisica(); var t = (now - t0) / 1000;
    if (auto) { var vs = N.filter(function (n) { return !filtro[n.g]; }); if (vs.length) { var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; vs.forEach(function (n) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); });
      var k = Math.max(.25, Math.min(1.3, Math.min(W / (x1 - x0 + 140), H / (y1 - y0 + 120)))); cam.k += (k - cam.k) * .08; cam.x += (-(x0 + x1) / 2 * cam.k - cam.x) * .08; cam.y += (-(y0 + y1) / 2 * cam.k - cam.y) * .08; } }
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, W, H);
    // poeira de fundo (profundidade)
    cx.globalCompositeOperation = 'lighter';
    POE.forEach(function (p) { var x = (p.x * W * .6 + cam.x * p.z * .3 + W / 2 + Math.sin(t * .1 + p.s) * 12), y = (p.y * H * .6 + cam.y * p.z * .3 + H / 2 + Math.cos(t * .08 + p.s) * 12); cx.globalAlpha = .12 + .25 * p.z * (.6 + .4 * Math.sin(t + p.s)); cx.fillStyle = '#7DD3FC'; cx.fillRect(x, y, 1 + p.z, 1 + p.z); });
    cx.globalAlpha = 1;
    cx.translate(W / 2 + cam.x, H / 2 + cam.y); cx.scale(cam.k, cam.k);
    var f = hov || sel, V = f ? viz(f) : null, vis = function (n) { return !filtro[n.g]; };
    // sinapses disparando sozinhas (atividade de fundo) + sinais correndo pelos axônios
    if (t - ultFogo > .35 && E.length) { ultFogo = t; for (var k = 0; k < 2; k++) { var e0 = E[Math.floor(Math.random() * E.length)]; if (vis(e0[0]) && vis(e0[1])) SIN.push({ e: e0, u: 0, v: .006 + Math.random() * .01, inv: Math.random() < .5, c: GC[e0[0].g === 'core' ? e0[1].g : e0[0].g] }); } }
    // axônios
    E.forEach(function (e) { var a = e[0], b = e[1]; if (!vis(a) || !vis(b)) return; var on = V && (a === f || b === f), c = curva(a, b);
      var gr = cx.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(0, GC[a.g] === '#FFFFFF' ? '#A5B4FC' : GC[a.g]); gr.addColorStop(1, GC[b.g] === '#FFFFFF' ? '#A5B4FC' : GC[b.g]);
      cx.strokeStyle = gr; cx.globalAlpha = on ? .95 : V ? .04 : .24 + .08 * Math.sin(t * 1.3 + a.x * .01); cx.lineWidth = (on ? 2.4 : 1.3) / cam.k;
      cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(c[0], c[1], b.x, b.y); cx.stroke();
      if (on) { for (var j = 0; j < 4; j++) { var u = (t * .5 + j / 4) % 1, P = ponto(a, b, c, u); cx.globalAlpha = .9; cx.drawImage(sprite(GC[b.g] === '#FFFFFF' ? '#C4B5FD' : GC[b.g]), P[0] - 9 / cam.k, P[1] - 9 / cam.k, 18 / cam.k, 18 / cam.k); } } });
    cx.globalAlpha = 1;
    for (var i = SIN.length - 1; i >= 0; i--) { var sg = SIN[i]; sg.u += sg.v; if (sg.u >= 1) { (sg.inv ? sg.e[0] : sg.e[1]).bump = Math.max((sg.inv ? sg.e[0] : sg.e[1]).bump || 0, .5); SIN.splice(i, 1); continue; }
      var a2 = sg.inv ? sg.e[1] : sg.e[0], b2 = sg.inv ? sg.e[0] : sg.e[1], c2 = curva(sg.e[0], sg.e[1]), uu = sg.inv ? 1 - sg.u : sg.u;
      for (var tr = 0; tr < 6; tr++) { var P2 = ponto(sg.e[0], sg.e[1], c2, Math.max(0, Math.min(1, uu - (sg.inv ? -1 : 1) * tr * .018))); cx.globalAlpha = (V ? .25 : .85) * (1 - tr / 6); var z = (14 - tr * 1.6) / cam.k; cx.drawImage(sprite(sg.c), P2[0] - z / 2, P2[1] - z / 2, z, z); } }
    // pulsos de eventos reais (venda): grandes e brilhantes
    for (i = PU.length - 1; i >= 0; i--) { var p = PU[i]; p.t += .016; if (p.t >= 1) { PU.splice(i, 1); p.b.bump = 1.4; continue; }
      var cc = curva(p.a, p.b), Pp = ponto(p.a, p.b, cc, p.t); cx.globalAlpha = 1; cx.drawImage(sprite(p.c), Pp[0] - 30 / cam.k, Pp[1] - 30 / cam.k, 60 / cam.k, 60 / cam.k); cx.drawImage(sprite('#FFFFFF'), Pp[0] - 8 / cam.k, Pp[1] - 8 / cam.k, 16 / cam.k, 16 / cam.k); }
    // neurônios
    N.forEach(function (n) { if (!vis(n)) return; var on = !V || V.has(n), r = raio(n), br = 1 + Math.sin(t * 2.2 + n.x * .05 + n.y * .03) * .08 + (n.bump || 0) * .6; n.bump = (n.bump || 0) * .93;
      var col = n.g === 'core' ? '#C4B5FD' : GC[n.g], hl = r * (n.g === 'core' ? 9 : 5.5) * br * (n === f ? 1.4 : 1);
      cx.globalAlpha = on ? Math.min(1, .75 + (n.bump || 0) * .4) : .08; cx.drawImage(sprite(col), n.x - hl, n.y - hl, hl * 2, hl * 2);
      if (n.g === 'core') { cx.globalAlpha = on ? .8 : .1; cx.lineWidth = 1.2 / cam.k; for (var rr2 = 0; rr2 < 3; rr2++) { cx.strokeStyle = ['#A78BFA', '#38BDF8', '#F472B6'][rr2]; cx.beginPath(); cx.ellipse(n.x, n.y, r * (2.2 + rr2 * .7), r * (.9 + rr2 * .35), t * (.4 + rr2 * .25) * (rr2 % 2 ? -1 : 1), 0, 6.283); cx.stroke(); } }
      cx.globalAlpha = on ? 1 : .15; cx.drawImage(sprite('#FFFFFF'), n.x - r * br, n.y - r * br, r * 2 * br, r * 2 * br);
      cx.globalAlpha = on ? .95 : .12; cx.fillStyle = '#FFFFFF'; cx.beginPath(); cx.arc(n.x, n.y, Math.max(1.2, r * .28), 0, 7); cx.fill();
      if (n === f) { var q2 = (t * 1.2) % 1; cx.globalAlpha = (1 - q2) * .8; cx.strokeStyle = col; cx.lineWidth = 1.5 / cam.k; cx.beginPath(); cx.arc(n.x, n.y, r * (1.5 + q2 * 3), 0, 7); cx.stroke(); }
      cx.globalAlpha = 1; });
    // nomes (por cima, sem somar brilho)
    cx.globalCompositeOperation = 'source-over'; var lbl = cam.k > 1.25;
    N.forEach(function (n) { if (!vis(n)) return; var on = !V || V.has(n); if (!((lbl || n.g === 'area' || n.g === 'core' || n.g === 'ger' || n.g === 'eq' || (V && V.has(n))) && on)) return; var r = raio(n), fz = 10.5 / Math.max(.8, cam.k);
      cx.font = (n.g === 'core' ? '800 ' + fz * 1.25 : n.g === 'area' ? '700 ' + fz : '600 ' + fz) + 'px -apple-system,"SF Pro Display",system-ui,sans-serif'; cx.textAlign = 'center';
      var tx = n.g === 'core' || n.g === 'area' ? n.t.toUpperCase() : n.t; if ('letterSpacing' in cx) cx.letterSpacing = n.g === 'area' || n.g === 'core' ? '1.5px' : '0px';
      cx.fillStyle = V && V.has(n) ? '#FFFFFF' : 'rgba(210,220,240,.78)'; cx.shadowColor = 'rgba(0,0,0,.9)'; cx.shadowBlur = 6; cx.fillText(tx, n.x, n.y + r + 15 / Math.max(.8, cam.k)); cx.shadowBlur = 0; });
    if ('letterSpacing' in cx) cx.letterSpacing = '0px';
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
  var CSS = '#sedeGrafo .gw{display:grid;gap:10px}#sedeGrafo .gv{position:relative;border-radius:24px;overflow:hidden;background:radial-gradient(900px 620px at 50% 48%,#121A3A 0,#0A0F24 45%,#05070F 100%);box-shadow:0 20px 50px rgba(10,20,60,.35),inset 0 0 120px rgba(80,60,200,.18);border:1px solid rgba(139,92,246,.25)}' +
    '#sedeGrafo canvas{position:absolute;inset:0;width:100%;touch-action:none;cursor:grab}#sedeGrafo .gh{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:0 4px}#sedeGrafo .gh b{font-size:18px;font-weight:800;color:#0E1628}#sedeGrafo .gh span{color:#8A95AB;font-size:12.5px;font-weight:650}' +
    '#sedeGrafo .gf{position:absolute;left:14px;top:14px;z-index:2;display:grid;gap:4px;background:rgba(10,14,34,.7);border:1px solid rgba(139,92,246,.25);border-radius:14px;padding:10px 12px;color:#C7D2FE;letter-spacing:.3px;font:600 12.5px -apple-system,system-ui;backdrop-filter:blur(10px)}' +
    '#sedeGrafo .gf label{display:flex;align-items:center;gap:8px;cursor:pointer}#sedeGrafo .gf i{width:10px;height:10px;border-radius:50%;display:inline-block;box-shadow:0 0 8px currentColor}#sedeGrafo .gf input{accent-color:#8B5CF6}#sedeGrafo .gf input{margin:0}' +
    '#sedeGrafo .gz{position:absolute;right:14px;top:14px;z-index:2;display:flex;gap:6px}#sedeGrafo .gz button{width:34px;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:rgba(10,14,34,.7);color:#C7D2FE;box-shadow:0 0 12px rgba(139,92,246,.25);font:700 16px system-ui;cursor:pointer}' +
    '#sedeGrafo .gcard{position:absolute;right:14px;bottom:14px;z-index:3;width:290px;background:rgba(10,14,34,.88);border:1px solid rgba(139,92,246,.35);box-shadow:0 0 30px rgba(139,92,246,.25);border-radius:16px;padding:14px;color:#F0F0F4;font:14px -apple-system,system-ui;backdrop-filter:blur(10px)}' +
    '#sedeGrafo .gab{margin-top:10px;width:100%;min-height:38px;border:0;border-radius:10px;background:linear-gradient(90deg,#7C3AED,#06B6D4);color:#fff;box-shadow:0 0 18px rgba(124,58,237,.5);font:700 14px system-ui;cursor:pointer}' +
    '@media(max-width:700px){#sedeGrafo .gf{font-size:10px;padding:6px 8px;display:flex;flex-wrap:wrap;gap:4px 10px;right:150px}#sedeGrafo .gcard{left:10px;right:10px;width:auto;bottom:10px}#sedeGrafo .gh span{display:none}}';
  function montaDom(r) {
    root = r; r.__ok = 1;
    if (!document.getElementById('gvCss')) { var st = document.createElement('style'); st.id = 'gvCss'; st.textContent = CSS; document.head.appendChild(st); }
    r.innerHTML = '<div class="gw"><div class="gh"><b>Rede neural da Litz</b><span>Passe o mouse ou toque num ponto · arraste para mover · roda do mouse ou pinça = zoom · duplo clique abre a tela</span></div>' +
      '<div class="gv"><canvas></canvas><div class="gf">' + Object.keys(GN).map(function (g) { return '<label><input type="checkbox" data-gg="' + g + '" checked><i style="background:' + GC[g] + ';color:' + GC[g] + '"></i>' + GN[g] + '</label>'; }).join('') + '</div>' +
      '<div class="gz"><button type="button" data-gzz="1">+</button><button type="button" data-gzz="-1">−</button><button type="button" data-gzz="0" title="Centralizar">⌖</button><button type="button" data-gzz="r" title="Reorganizar">↺</button></div><div class="gcard" hidden></div></div></div>';
    cv = r.querySelector('canvas'); cx = cv.getContext('2d'); tam();
    r.querySelectorAll('[data-gg]').forEach(function (c) { c.onchange = function () { filtro[c.dataset.gg] = !c.checked; calor = 1; }; });
    r.querySelectorAll('[data-gzz]').forEach(function (b) { b.onclick = function () { var z = b.dataset.gzz; if (z === '0') { auto = true; } else if (z === 'r') { N.forEach(function (n) { n.fix = 0; n.x = (Math.random() - .5) * 300; n.y = (Math.random() - .5) * 300; }); try { localStorage.removeItem('grafo-pos'); } catch (e) {} calor = 1; auto = true; } else auto = false, cam.k = Math.max(.3, Math.min(3, cam.k * (z === '1' ? 1.25 : .8))); }; });
    var pts = {}, dn = null, pin0 = null;
    var xy = function (e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', function (e) { auto = false; cv.setPointerCapture(e.pointerId); var p = xy(e); pts[e.pointerId] = p;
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
    cv.addEventListener('wheel', function (e) { e.preventDefault(); auto = false; var p = xy(e), w = tela(p[0], p[1]), k = Math.max(.3, Math.min(3, cam.k * (e.deltaY < 0 ? 1.12 : .89))); cam.x = p[0] - W / 2 - w[0] * k; cam.y = p[1] - H / 2 - w[1] * k; cam.k = k; }, { passive: false });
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
