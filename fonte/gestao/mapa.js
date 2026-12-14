/* NAVE Gestão · Mapa (14/12/2026): o mesmo prédio do Vini, visto como neurônios ligados.
   As mesmas salas, com os mesmos nomes; as ligações seguem o caminho real do trabalho:
   Entrada → Vendas → Caixa → Laboratório → Expedição. Diretoria em cima olhando tudo; Clientes, Atacado,
   Estoque e Fornecedores embaixo, ligados onde trabalham. Toque numa sala para abrir a tela dela. */
(function () {
  'use strict';
  var COR = { dir: '#D9A21B', ger: '#7C3AED', loja: '#2563EB', op: '#E0364B', cli: '#0EA5E9', sup: '#64748B' };
  var SALAS = [
    { id: 'dir', n: 'Diretoria', ic: '👑', g: 'dir', u: .5, v: .1, href: '#fx-painel' },
    { id: 'metas', n: 'Sala de metas', ic: '🏁', g: 'dir', u: .22, v: .14, href: '#fx-corrida' },
    { id: 'fin', n: 'Financeiro', ic: '💰', g: 'dir', u: .78, v: .14, href: 'Financeiro.dc.html' },
    { id: 'aud', n: 'Auditoria', ic: '🛡️', g: 'ger', u: .33, v: .33, href: '#fx-mexeu' },
    { id: 'bib', n: 'Biblioteca · IA', ic: '✨', g: 'ger', u: .67, v: .33, href: '#fx-ia' },
    { id: 'ent', n: 'Entrada', ic: '🚪', g: 'loja', u: .07, v: .57, href: '#fx-horas' },
    { id: 'ven', n: 'Vendas', ic: '👓', g: 'loja', u: .28, v: .57, href: 'Main.dc.html', big: 1 },
    { id: 'cx', n: 'Caixa', ic: '💳', g: 'loja', u: .5, v: .57, href: '#fx-fluxo', big: 1 },
    { id: 'lab', n: 'Laboratório', ic: '🔬', g: 'op', u: .72, v: .57, href: '#fx-os', big: 1 },
    { id: 'exp', n: 'Expedição', ic: '📦', g: 'op', u: .93, v: .57, href: '#fx-os' },
    { id: 'cli', n: 'Clientes', ic: '👥', g: 'cli', u: .18, v: .86, href: 'Clientes.dc.html' },
    { id: 'ata', n: 'Atacado', ic: '🏢', g: 'cli', u: .39, v: .86, href: '#fx-atac' },
    { id: 'est', n: 'Estoque', ic: '🗄️', g: 'sup', u: .61, v: .86, href: 'Produtos.dc.html' },
    { id: 'for', n: 'Fornecedores', ic: '🚚', g: 'sup', u: .82, v: .86, href: 'Fornecedores.dc.html' }
  ];
  var por = {}; SALAS.forEach(function (s) { por[s.id] = s; s.c = COR[s.g]; s.ph = Math.random() * 6.28; });
  var LIG = [['ent', 'ven', 'f'], ['ven', 'cx', 'f'], ['cx', 'lab', 'f'], ['lab', 'exp', 'f'],
    ['dir', 'metas', 'd'], ['dir', 'fin', 'd'], ['dir', 'aud', 'd'], ['dir', 'bib', 'd'], ['dir', 'cx', 'd'],
    ['metas', 'ven', 'o'], ['fin', 'cx', 'o'], ['aud', 'ven', 'o'], ['aud', 'cx', 'o'], ['aud', 'lab', 'o'], ['bib', 'ven', 'o'],
    ['cli', 'ven', 'b'], ['ata', 'ven', 'b'], ['ata', 'cx', 'b'], ['est', 'ven', 'b'], ['for', 'lab', 'b'], ['for', 'est', 'b']];
  var EQC = { JU: '#2563EB', GL: '#DB2777', SA: '#D97706', NI: '#7C3AED', GA: '#059669', SI: '#0EA5E9' };
  var R = function (x) { var v = +x || 0; return v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(v); };
  function status(s) {
    var G = window.GES || {}, h = G.hoje, d = G.sede || {};
    var pct = d.mes_ant_liq ? (d.mes_liq / d.mes_ant_liq - 1) * 100 : null;
    switch (s.id) {
      case 'dir': return d.mes_liq != null ? 'mês ' + R(d.mes_liq) : '';
      case 'metas': return h && h.people && h.people.length ? 'corrida de hoje' : 'corrida';
      case 'fin': return 'em breve';
      case 'aud': return 'quem mexeu';
      case 'bib': return 'IA da equipe';
      case 'ent': return h ? h.clientesAgora + ' na loja' : '';
      case 'ven': return h ? (h.people || []).filter(function (p) { return p.st === 'atend'; }).length + ' atendendo' : '';
      case 'cx': return h ? R(h.vendido) + ' hoje' : '';
      case 'lab': return h ? h.atras + ' atrasada' + (h.atras === 1 ? '' : 's') : '';
      case 'exp': return (d.ss_a_entregar_n || 0) + ' a entregar';
      case 'cli': return (d.receitas_vencendo || 0) + ' receitas';
      case 'ata': return 'boleto e preços';
      case 'est': return 'em breve';
      case 'for': return 'em breve';
    }
    return '';
  }
  var alerta = function (s) { var h = (window.GES || {}).hoje; return s.id === 'lab' && h && h.atras > 0; };
  var cv, cx, W, H, DPR, sc = 1, pts = [], hov = null, pessoas = {}, ultV = null, t0 = performance.now(), raf = 0, tip;
  function pos(s) { return [24 + s.u * (W - 48), 30 + s.v * (H - 70)]; }
  function tam() { var r = cv.parentNode.getBoundingClientRect(); W = r.width; H = Math.max(420, Math.min(580, W * .46)); if (W < 700) H = 560; DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + 'px'; sc = W < 700 ? .72 : 1; }
  function pulso(a, b, c) { pts.push({ a: por[a], b: por[b], t: 0, c: c }); }
  function quad(a, b, k) { var p = pos(a), q = pos(b), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1], cu = k === 'f' ? 0 : .12; return [p, q, mx - dy * cu, my + dx * cu]; }
  function bez(Q, u) { var p = Q[0], q = Q[1]; return [(1 - u) * (1 - u) * p[0] + 2 * (1 - u) * u * Q[2] + u * u * q[0], (1 - u) * (1 - u) * p[1] + 2 * (1 - u) * u * Q[3] + u * u * q[1]]; }
  function draw(now) {
    if (!cv.isConnected) { raf = 0; return; }
    var t = (now - t0) / 1000; cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    // faixas dos níveis
    [['DIRETORIA', .02, .2, COR.dir], ['GERÊNCIA', .25, .41, COR.ger], ['LOJA · O CAMINHO DA VENDA', .45, .7, COR.loja], ['CLIENTES E ABASTECIMENTO', .76, .98, COR.sup]].forEach(function (f) {
      var y0 = 30 + f[1] * (H - 70) - 6, y1 = 30 + f[2] * (H - 70); cx.fillStyle = f[3] + '0D'; rr(8, y0, W - 16, y1 - y0, 18); cx.fill();
      cx.fillStyle = f[3]; cx.globalAlpha = .7; cx.font = '800 ' + 10.5 * sc + 'px -apple-system,system-ui'; cx.textAlign = 'right'; cx.fillText(f[0], W - 22, y0 + 16); cx.globalAlpha = 1; });
    var foco = hov;
    LIG.forEach(function (l) { var a = por[l[0]], b = por[l[1]], Q = quad(a, b, l[2]), on = !foco || foco === a || foco === b;
      cx.globalAlpha = on ? 1 : .15; cx.beginPath(); cx.moveTo(Q[0][0], Q[0][1]); cx.quadraticCurveTo(Q[2], Q[3], Q[1][0], Q[1][1]);
      if (l[2] === 'f') { var gr = cx.createLinearGradient(Q[0][0], 0, Q[1][0], 0); gr.addColorStop(0, a.c); gr.addColorStop(1, b.c); cx.strokeStyle = gr; cx.lineWidth = 6 * sc; cx.globalAlpha *= .5; cx.setLineDash([]); }
      else if (l[2] === 'o') { cx.strokeStyle = a.c; cx.lineWidth = 1.4; cx.setLineDash([3, 6]); cx.globalAlpha *= .45; }
      else { cx.strokeStyle = l[2] === 'd' ? a.c : a.c; cx.lineWidth = 1.8 * sc; cx.setLineDash([]); cx.globalAlpha *= .35; }
      cx.stroke(); cx.setLineDash([]);
      if (l[2] === 'f') for (var j = 0; j < 3; j++) { var u = (t * .16 + j / 3) % 1, P = bez(Q, u); cx.globalAlpha = on ? .85 : .1; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(P[0], P[1], 3.2 * sc, 0, 7); cx.fill(); cx.fillStyle = a.c; cx.beginPath(); cx.arc(P[0], P[1], 2 * sc, 0, 7); cx.fill(); }
      cx.globalAlpha = 1; });
    for (var i = pts.length - 1; i >= 0; i--) { var p = pts[i]; p.t += .012; if (p.t >= 1) { pts.splice(i, 1); p.b.bump = 1; continue; }
      var Q = quad(p.a, p.b, 'f'), P = bez(Q, p.t), g = cx.createRadialGradient(P[0], P[1], 0, P[0], P[1], 18 * sc); g.addColorStop(0, p.c); g.addColorStop(1, p.c + '00'); cx.fillStyle = g; cx.beginPath(); cx.arc(P[0], P[1], 18 * sc, 0, 7); cx.fill(); }
    SALAS.forEach(function (s) { var p = pos(s), on = !foco || foco === s || LIG.some(function (l) { return (l[0] === s.id && por[l[1]] === foco) || (l[1] === s.id && por[l[0]] === foco); });
      s.bump = (s.bump || 0) * .93; var r = (s.big ? 36 : 28) * sc * (1 + Math.sin(t * 1.6 + s.ph) * .025 + s.bump * .12); s.r = r; s.x = p[0]; s.y = p[1];
      cx.globalAlpha = on ? 1 : .25;
      if (alerta(s)) { var q = (t * 1.1) % 1; cx.strokeStyle = 'rgba(224,54,75,' + (1 - q) * .6 + ')'; cx.lineWidth = 3; cx.beginPath(); cx.arc(p[0], p[1], r + 4 + q * 20, 0, 7); cx.stroke(); }
      var g = cx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 2); g.addColorStop(0, s.c + '30'); g.addColorStop(1, s.c + '00'); cx.fillStyle = g; cx.beginPath(); cx.arc(p[0], p[1], r * 2, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.shadowColor = s.c + '55'; cx.shadowBlur = hov === s ? 26 : 14; cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = hov === s ? 4 : 3; cx.strokeStyle = s.c; cx.stroke();
      cx.textAlign = 'center'; cx.font = (s.big ? 24 : 19) * sc + 'px system-ui'; cx.fillStyle = '#000'; cx.fillText(s.ic, p[0], p[1] + 7 * sc);
      cx.fillStyle = '#0E1628'; cx.font = '750 ' + 13.5 * sc + 'px -apple-system,system-ui'; cx.fillText(s.n, p[0], p[1] + r + 17 * sc);
      var st = status(s); if (st) { cx.fillStyle = alerta(s) ? '#B42336' : s.c; cx.font = '700 ' + 12 * sc + 'px -apple-system,system-ui'; cx.fillText(st, p[0], p[1] + r + 32 * sc); }
      cx.globalAlpha = 1; });
    // as meninas: na Entrada (livres/na vez), em Vendas (atendendo), pausa embaixo da Entrada
    var h = (window.GES || {}).hoje, L = (h && h.people) || [], grupos = {};
    L.forEach(function (pp) { var onde = pp.st === 'atend' ? 'ven' : pp.st === 'pausa' ? 'pausa' : 'ent'; (grupos[onde] = grupos[onde] || []).push(pp); });
    Object.keys(grupos).forEach(function (k) { grupos[k].forEach(function (pp, ix) {
      var base = k === 'pausa' ? [pos(por.ent)[0], pos(por.ent)[1] + 92 * sc] : pos(por[k]), n = grupos[k].length, ang = -Math.PI / 2 + (ix - (n - 1) / 2) * .5, rad = (k === 'ven' ? 56 : 46) * sc;
      var tx = base[0] + Math.cos(ang) * rad * (k === 'pausa' ? 0 : 1) + (k === 'pausa' ? (ix - (n - 1) / 2) * 24 * sc : 0), ty = base[1] + Math.sin(ang) * rad * (k === 'pausa' ? 0 : 1);
      var o = pessoas[pp.i] = pessoas[pp.i] || { x: tx, y: ty }; o.x += (tx - o.x) * .05; o.y += (ty - o.y) * .05; var bob = Math.sin(t * 5 + ix) * 1.2;
      cx.fillStyle = EQC[pp.i] || '#64748B'; cx.shadowColor = 'rgba(0,0,0,.2)'; cx.shadowBlur = 6; cx.beginPath(); cx.arc(o.x, o.y + bob, 11 * sc, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke();
      cx.fillStyle = '#fff'; cx.font = '800 ' + 8.5 * sc + 'px -apple-system,system-ui'; cx.textAlign = 'center'; cx.fillText(pp.i, o.x, o.y + bob + 3 * sc);
      if (k === 'pausa' && ix === 0) { cx.fillStyle = '#93650B'; cx.font = '700 ' + 10 * sc + 'px system-ui'; cx.fillText('em pausa', base[0], base[1] + 24 * sc); } }); });
    // venda nova → pulso Vendas → Caixa
    if (h) { if (ultV != null && h.nVendas > ultV) { pulso('ven', 'cx', '#14965B'); setTimeout(function () { pulso('cx', 'dir', '#D9A21B'); }, 1300); } ultV = h.nVendas; }
    raf = requestAnimationFrame(draw);
  }
  function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  function acha(e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return SALAS.find(function (s) { return Math.hypot(s.x - x, s.y - y) < (s.r || 30) + 8; }) || null; }
  function monta(raiz) {
    raiz.__ok = 1; raiz.innerHTML = '<section style="background:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.9);border-radius:28px;padding:16px;box-shadow:0 10px 30px rgba(30,50,110,.10);backdrop-filter:blur(22px);position:relative">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:0 6px 6px"><div><div style="font:12px \'JetBrains Mono\',monospace;letter-spacing:2px;color:#2563EB">SEDE · MAPA AO VIVO</div><div style="font-size:20px;font-weight:800">As mesmas salas, ligadas pelo caminho da venda</div></div>' +
      '<span style="font-size:13px;color:#4A5670;font-weight:600">Toque numa sala para abrir · cada pulso é uma venda</span></div><canvas style="width:100%;display:block;touch-action:pan-y"></canvas><div class="mpTip" style="position:absolute;display:none;pointer-events:none;background:#fff;border-radius:12px;padding:8px 12px;box-shadow:0 8px 24px rgba(20,30,60,.16);font-size:13px;font-weight:650"></div></section>';
    cv = raiz.querySelector('canvas'); cx = cv.getContext('2d'); tip = raiz.querySelector('.mpTip'); tam();
    cv.onpointermove = function (e) { hov = acha(e); cv.style.cursor = hov ? 'pointer' : 'default'; if (hov) { tip.style.display = 'block'; tip.textContent = hov.ic + ' ' + hov.n + ' · abrir a tela'; var r = cv.getBoundingClientRect(); tip.style.left = (e.clientX - r.left + 30) + 'px'; tip.style.top = (e.clientY - r.top + 50) + 'px'; } else tip.style.display = 'none'; };
    cv.onpointerleave = function () { hov = null; tip.style.display = 'none'; };
    cv.onclick = function (e) { var s = acha(e); if (!s) return; if (s.href.indexOf('#fx-') === 0) { if (window.GESFX) window.GESFX.abre(s.href.slice(4)); } else location.hash = '#/' + s.href.replace('.dc.html', ''); };
    if (!raf) raf = requestAnimationFrame(draw);
  }
  window.addEventListener('resize', function () { if (cv && cv.isConnected) tam(); });
  setInterval(function () { var r = document.getElementById('sedeMapa'); if (r && (!r.__ok || !r.querySelector('canvas'))) monta(r); }, 400);
  window.GESMAPA = { pulso: pulso };
})();
