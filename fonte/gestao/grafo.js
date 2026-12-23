/* NAVE Gestão · Rede neural (14/12/2026, v2) — a empresa como um cérebro humano de verdade, em 3D.
   Nuvem de partículas no formato do cérebro (dois hemisférios com giros, cerebelo e tronco), girando devagar.
   Cada lobo é uma parte da empresa, pela função que ele tem no cérebro:
     Frontal (decidir, planejar)        → Diretoria: Painel, Financeiro, Metas, Comissões
     Parietal (tato, contato)           → Vendas e atendimento: Ao vivo, Fluxo, Corrida
     Temporal (memória, fala)           → Clientes: Clientes, WhatsApp, IA da equipe, Atacado
     Occipital (visão)                  → Enxergar a loja: Relatórios, Quem mexeu, Horários
     Cerebelo (coordenar o movimento)   → Operação: OS, Laboratórios, Estoque, Produtos, Fornecedores
     Tronco (funções vitais, a base)    → Equipe e cadastros: Equipe, Cadastros, Patrimônio, PIN
   Sinais de luz correm pelas sinapses o tempo todo; venda nova do SS = descarga no lobo parietal que viaja até o frontal.
   Arrastar gira o cérebro, roda/pinça = zoom, tocar num lobo (no cérebro ou na lista) = números + abrir as telas. */
(function () {
  'use strict';
  var api = function (m, c, b) { return window.NaveNuvem.api(m, c, b); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var Rf = function (v) { return 'R$ ' + Math.round(+v || 0).toLocaleString('pt-BR'); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var LOBOS = [
    { id: 'fr', n: 'Lobo frontal', f: 'Decidir e planejar', a: 'Diretoria', c: '#A78BFA', T: [['painel', 'Painel'], ['financeiro', 'Financeiro'], ['metas', 'Metas do mês'], ['comissoes', 'Comissões']] },
    { id: 'pa', n: 'Lobo parietal', f: 'Contato e tato', a: 'Vendas e atendimento', c: '#22D3EE', T: [['vivo', 'Ao vivo'], ['fluxo', 'Fluxo de vendas'], ['corrida', 'Corrida de vendas']] },
    { id: 'te', n: 'Lobo temporal', f: 'Memória e fala', a: 'Clientes', c: '#F472B6', T: [['clientes', 'Clientes'], ['wa', 'WhatsApp'], ['ia', 'IA da equipe'], ['atac', 'Atacado']] },
    { id: 'oc', n: 'Lobo occipital', f: 'Visão', a: 'Enxergar a loja', c: '#60A5FA', T: [['relatorios', 'Relatórios'], ['mexeu', 'Quem mexeu'], ['horas', 'Horários']] },
    { id: 'ce', n: 'Cerebelo', f: 'Coordenar o movimento', a: 'Operação', c: '#FB7185', T: [['os', 'Ordem de serviço'], ['fornecedores', 'Laboratórios e fornecedores'], ['estoque', 'Estoque'], ['produtos', 'Produtos']] },
    { id: 'tr', n: 'Tronco cerebral', f: 'Funções vitais', a: 'Equipe e cadastros', c: '#FBBF24', T: [['acessos', 'Equipe e permissões'], ['cadastros', 'Cadastros'], ['patrimonio', 'Patrimônio'], ['pin', 'Trocar meu PIN']] }];
  var LB = {}; LOBOS.forEach(function (l) { LB[l.id] = l; });
  /* ---------- geometria: nuvem de pontos do cérebro ---------- */
  var P = [], NEU = [], SY = [], VZ = [];
  function lobo(x, y, z) { if (z > .36) return 'fr'; if (z < -.58 && y > -.3) return 'oc'; if (y < -.06 && z > -.55) return 'te'; return 'pa'; }
  function gera() {
    var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })(20261214);
    var i, u, v, r, x, y, z, s, d;
    for (i = 0; i < 5600; i++) { // córtex (superfície com giros)
      s = i % 2 ? 1 : -1; u = rnd() * Math.PI * 2; v = Math.acos(1 - 2 * rnd()); var dent = rnd() < .82;
      r = (1 + .055 * Math.sin(9 * u + 3 * Math.sin(5 * v)) * Math.sin(11 * v + 2 * Math.cos(4 * u))) * (dent ? 1 : .55 + rnd() * .4);
      x = Math.sin(v) * Math.cos(u) * .44 * r; y = Math.cos(v) * .62 * r; z = Math.sin(v) * Math.sin(u) * 1.0 * r;
      if (y < -.22) y = -.22 + (y + .22) * .45; // base achatada
      if (z > .3 && y < -.1) y = -.1 + (y + .1) * .6;
      if (y < -.05 && Math.abs(z) < .5) y -= .12 * (1 - Math.abs(z) / .5) * (Math.abs(x) > .25 ? 1 : .3); // lobo temporal mais baixo
      x += s * .47; if (x * s < .035) continue;
      P.push({ x: x, y: y + .12, z: z, l: lobo(x, y, z), sup: dent, k: rnd(), mc: rnd() < .3 });
    }
    for (i = 0; i < 1100; i++) { // cerebelo (folhas finas horizontais)
      u = rnd() * Math.PI * 2; v = Math.acos(1 - 2 * rnd()); r = 1 + .06 * Math.sin(42 * Math.cos(v));
      x = Math.sin(v) * Math.cos(u) * .62 * r; y = Math.cos(v) * .25 * r; z = Math.sin(v) * Math.sin(u) * .33 * r;
      if (rnd() < .2) { x *= .6; y *= .6; z *= .6; } P.push({ x: x, y: y - .46, z: z - .66, l: 'ce', sup: true, k: rnd() });
    }
    for (i = 0; i < 260; i++) { u = rnd() * Math.PI * 2; d = rnd(); r = .13 - d * .03; P.push({ x: Math.cos(u) * r, y: -.32 - d * .72, z: Math.sin(u) * r * .9 - .3 - d * .12, l: 'tr', sup: true, k: rnd() }); }
    // neurônios e sinapses (ligações curtas entre vizinhos)
    NEU = P.filter(function (p, j) { return j % 14 === 0; });
    NEU.forEach(function (a, ia) { var L = []; NEU.forEach(function (b, ib) { if (ia === ib) return; var dd = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z); if (dd < .045) L.push([dd, ib]); });
      L.sort(function (p, q) { return p[0] - q[0]; }).slice(0, 3).forEach(function (q) { if (ia < q[1]) SY.push([ia, q[1]]); }); });
    VZ = NEU.map(function () { return []; }); SY.forEach(function (e, k) { VZ[e[0]].push(k); VZ[e[1]].push(k); });
    LOBOS.forEach(function (l) { var L = P.filter(function (p) { return p.l === l.id && p.sup; }), x0 = 0, y0 = 0, z0 = 0; L.forEach(function (p) { x0 += p.x; y0 += p.y; z0 += p.z; }); l.x = x0 / L.length; l.y = y0 / L.length; l.z = z0 / L.length; if (l.id !== 'ce' && l.id !== 'tr') l.x = .62; l.neu = NEU.map(function (p, k) { return p.l === l.id ? k : -1; }).filter(function (k) { return k >= 0; }); });
  }
  gera();
  /* ---------- projeção 3D ---------- */
  var root, cv, cx, W, H, DPR, raf = 0, t0 = performance.now(), yaw = 0, pit = .12, rotU = 0, zoom = 1, auto = true, hov = null, sel = null, SIG = [], ult = 0, D = { ss: [] }, nV = null, tl = null;
  function pj(p, t) { var a = -Math.PI / 2 + yaw + (auto ? Math.sin(t * .18) * .55 : 0) + rotU, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pit), sp = Math.sin(pit);
    var x = p.x * ca - p.z * sa, z = p.x * sa + p.z * ca, y = p.y * cp - z * sp; z = p.y * sp + z * cp; var f = 3.4 / (3.4 - z), S = Math.min(W * .52, H * .78) * (W < 700 ? .74 : .62) * zoom; return [W / 2 + x * f * S, H * .47 - y * f * S, z, f]; }
  var SPR = {};
  function spr(c) { if (SPR[c]) return SPR[c]; var S = 96, o = document.createElement('canvas'); o.width = o.height = S; var g = o.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, c); gr.addColorStop(.2, c + 'AA'); gr.addColorStop(.5, c + '22'); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.fillRect(0, 0, S, S); return (SPR[c] = o); }
  function dispara(l, n, forte) { var L = LB[l].neu; for (var i = 0; i < n; i++) { var a = L[Math.floor(Math.random() * L.length)], ks = VZ[a]; if (!ks || !ks.length) continue; var k = ks[Math.floor(Math.random() * ks.length)]; SIG.push({ k: k, de: a, u: 0, v: .03 + Math.random() * .03, c: LB[l].c, vida: forte ? 9 : 4, f: forte }); } }
  function onda(de, ate, c) { SIG.push({ onda: 1, a: LB[de], b: LB[ate], u: 0, c: c || '#34D399' }); }
  function draw(now) {
    if (!cv || !cv.isConnected) { raf = 0; return; }
    if (!root.offsetWidth) { raf = requestAnimationFrame(draw); return; }
    if (Math.abs(root.querySelector('.nv').offsetWidth - W) > 2) tam();
    var t = (now - t0) / 1000, foco = hov || sel;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, W, H); cx.globalCompositeOperation = 'lighter';
    if (t - ult > .12) { ult = t; dispara(LOBOS[Math.floor(Math.random() * LOBOS.length)].id, 1); } // atividade espontânea
    for (var i = 0; i < P.length; i++) { var p = P[i], q = pj(p, t), l = LB[p.l], dz = (q[2] + 1.1) / 2.2, on = !foco || foco === l;
      var br = .55 + .45 * Math.sin(t * 1.6 + p.k * 30 + p.y * 4); cx.globalAlpha = (on ? (.22 + .7 * dz) * (.65 + .35 * br) : .1) * (p.sup ? 1 : .45); cx.fillStyle = foco ? (on ? l.c : '#4A5C94') : (p.mc ? l.c : '#6FB6FF'); var z = (p.sup ? 1.9 : 1.2) * q[3] * (on && foco ? 1.35 : 1); cx.fillRect(q[0] - z / 2, q[1] - z / 2, z, z); }
    var NP = NEU.map(function (n) { return pj(n, t); });
    cx.lineWidth = .6; SY.forEach(function (e) { var a = NP[e[0]], b = NP[e[1]], l = LB[NEU[e[0]].l], on = !foco || foco === l; cx.globalAlpha = on ? .07 + .12 * ((a[2] + 1.1) / 2.2) : .012; cx.strokeStyle = l.c; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); });
    for (i = SIG.length - 1; i >= 0; i--) { var s = SIG[i];
      if (s.onda) { s.u += .012; if (s.u >= 1) { SIG.splice(i, 1); dispara(s.b.id, 14, 1); s.b.bump = 1; continue; } var A = pj(s.a, t), B = pj(s.b, t), mx = (A[0] + B[0]) / 2, my = Math.min(A[1], B[1]) - 60, u = s.u, X = (1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * mx + u * u * B[0], Y = (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * my + u * u * B[1];
        for (var r2 = 0; r2 < 8; r2++) { var uu = Math.max(0, u - r2 * .015), X2 = (1 - uu) * (1 - uu) * A[0] + 2 * (1 - uu) * uu * mx + uu * uu * B[0], Y2 = (1 - uu) * (1 - uu) * A[1] + 2 * (1 - uu) * uu * my + uu * uu * B[1]; cx.globalAlpha = 1 - r2 / 8; var zz = 42 - r2 * 4; cx.drawImage(spr(s.c), X2 - zz / 2, Y2 - zz / 2, zz, zz); }
        cx.globalAlpha = 1; cx.drawImage(spr('#FFFFFF'), X - 9, Y - 9, 18, 18); continue; }
      s.u += s.v; var e = SY[s.k], ini = s.de, fim = e[0] === ini ? e[1] : e[0];
      if (s.u >= 1) { s.vida--; var nk = VZ[fim]; if (s.vida <= 0 || !nk.length) { SIG.splice(i, 1); continue; } s.k = nk[Math.floor(Math.random() * nk.length)]; s.de = fim; s.u = 0; e = SY[s.k]; ini = fim; fim = e[0] === ini ? e[1] : e[0]; }
      var a2 = NP[ini], b2 = NP[fim], on2 = !foco || foco.id === NEU[ini].l;
      for (var tr = 0; tr < 5; tr++) { var w = Math.max(0, s.u - tr * .09), X3 = a2[0] + (b2[0] - a2[0]) * w, Y3 = a2[1] + (b2[1] - a2[1]) * w; cx.globalAlpha = (on2 ? 1 : .2) * (1 - tr / 5) * (s.f ? 1 : .8); var z3 = (s.f ? 16 : 10) - tr * 1.6; cx.drawImage(spr(s.c), X3 - z3 / 2, Y3 - z3 / 2, z3, z3); }
      cx.globalAlpha = on2 ? .9 : .2; cx.fillStyle = '#fff'; cx.fillRect(a2[0] + (b2[0] - a2[0]) * s.u - .8, a2[1] + (b2[1] - a2[1]) * s.u - .8, 1.6, 1.6); }
    LOBOS.forEach(function (l) { var q = pj(l, t); l.sx = q[0]; l.sy = q[1]; l.bump = (l.bump || 0) * .95; var on = !foco || foco === l, pul = 1 + .15 * Math.sin(t * 2.4 + l.x * 7) + l.bump * .8, R = 26 * pul * q[3];
      cx.globalAlpha = on ? .9 : .15; cx.drawImage(spr(l.c), q[0] - R * 2, q[1] - R * 2, R * 4, R * 4); cx.globalAlpha = on ? 1 : .2; cx.drawImage(spr('#FFFFFF'), q[0] - 7, q[1] - 7, 14, 14);
      if (foco === l) { var qq = (t * 1.1) % 1; cx.globalAlpha = (1 - qq) * .9; cx.strokeStyle = l.c; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(q[0], q[1], 14 + qq * 40, 0, 7); cx.stroke(); } });
    cx.globalCompositeOperation = 'source-over'; cx.textAlign = 'center';
    LOBOS.forEach(function (l) { var on = !foco || foco === l; cx.globalAlpha = on ? 1 : .3; cx.font = '800 ' + (W < 700 ? 10 : 12) + 'px -apple-system,"SF Pro Display",system-ui,sans-serif'; if ('letterSpacing' in cx) cx.letterSpacing = '2px';
      cx.shadowColor = 'rgba(0,0,0,.95)'; cx.shadowBlur = 8; cx.fillStyle = '#FFFFFF'; cx.fillText(l.a.toUpperCase(), l.sx, l.sy - 26); cx.font = '600 ' + (W < 700 ? 9 : 10.5) + 'px -apple-system,system-ui,sans-serif'; if ('letterSpacing' in cx) cx.letterSpacing = '1px'; cx.fillStyle = l.c; if (W >= 700 || foco === l) cx.fillText(l.n.toUpperCase(), l.sx, l.sy - 12); cx.shadowBlur = 0; });
    if ('letterSpacing' in cx) cx.letterSpacing = '0px'; cx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  }
  /* ---------- números de cada lobo (dados reais) ---------- */
  function nums(l) { var L = numsDe(l), G = window.GES || {}; return D.ok && G.hoje && G.sede ? L : L.map(function (x) { return [x[0], '—']; }); } /* sem dado conferido: traço, não zero */
  function numsDe(l) { var G = window.GES || {}, h = G.hoje || {}, sd = G.sede || {}, P2 = h.people || [], tot = D.ss.reduce(function (a, v) { return a + (+v.valor || 0); }, 0) + (+h.vendido || 0), n = D.ss.length + (+h.nVendas || 0);
    switch (l.id) {
      case 'fr': return [['Vendido no mês', Rf(sd.mes_liq)], ['Mês anterior (inteiro)', Rf(sd.mes_ant_liq)]];
      case 'pa': return [['Vendido hoje', Rf(tot)], ['Vendas hoje', String(n)], ['Atendendo agora', String(P2.filter(function (p) { return p.st === 'atend'; }).length)], ['Na vez', h.vez || '—']];
      case 'te': return [['Receitas vencendo (chamar)', String(sd.receitas_vencendo || 0)], ['Atendimentos hoje', String(h.atendimentos || 0)]];
      case 'oc': return [['Ações registradas hoje', String((h.timeline || []).length)]];
      case 'ce': return [['OS atrasadas', String(h.atras || 0)], ['Prontas na loja', String(h.prontas || 0)], ['A entregar (SS)', String(sd.ss_a_entregar_n || 0)]];
      case 'tr': return [['Equipe hoje', String(P2.length)], ['Em pausa', String(P2.filter(function (p) { return p.st === 'pausa'; }).length)]];
    } return []; }
  function cartao(l) { var c = root.querySelector('.ncard'); sel = l; root.querySelectorAll('[data-lb]').forEach(function (b) { b.classList.toggle('on', !!l && b.dataset.lb === l.id); }); if (!l) { c.hidden = true; return; }
    c.hidden = false; c.style.setProperty('--lc', l.c);
    c.innerHTML = '<button type="button" class="nx">×</button><div class="nl">' + esc(l.n.toUpperCase()) + ' · ' + esc(l.f.toLowerCase()) + '</div><b>' + esc(l.a) + '</b><ul>' + nums(l).map(function (x) { return '<li><span>' + esc(x[0]) + '</span><em>' + esc(x[1]) + '</em></li>'; }).join('') + '</ul><div class="nb">' +
      l.T.map(function (x) { return '<button type="button" data-ab="' + x[0] + '">' + esc(x[1]) + ' →</button>'; }).join('') + '</div>';
    c.querySelector('.nx').onclick = function () { cartao(null); };
    c.querySelectorAll('[data-ab]').forEach(function (b) { b.onclick = function () { var g = b.dataset.ab; if (g === 'vivo') location.hash = '#/Main'; else if (g === 'ia') { if (window.GESIA) window.GESIA.abrir(); } else if (window.GESFX) window.GESFX.abre(g); }; }); }
  function tam() { var el = root.querySelector('.nv'), r = el.getBoundingClientRect(); W = r.width; H = W < 700 ? Math.round(W * .95) : Math.max(560, Math.min(720, W * .56)); DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + 'px'; el.style.height = H + 'px'; }
  var CSS = '#sedeGrafo .nw{display:grid;grid-template-columns:260px minmax(0,1fr);gap:12px;align-items:start}@media(max-width:900px){#sedeGrafo .nw{grid-template-columns:1fr}#sedeGrafo .nlist{order:2}}' +
    '#sedeGrafo .nv{position:relative;border-radius:26px;overflow:hidden;background:radial-gradient(70% 70% at 50% 46%,#0E1638 0,#070B1E 55%,#03040B 100%);border:1px solid rgba(120,140,255,.18);box-shadow:0 24px 60px rgba(8,12,40,.45),inset 0 0 140px rgba(70,60,200,.18)}' +
    '#sedeGrafo .nv:after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,255,255,.018) 0 1px,transparent 1px 3px)}' +
    '#sedeGrafo canvas{position:absolute;inset:0;width:100%;touch-action:none;cursor:grab}' +
    '#sedeGrafo .nhd{position:absolute;left:18px;top:14px;z-index:2;color:#C7D2FE;font:600 11px "JetBrains Mono",ui-monospace,monospace;letter-spacing:2px;pointer-events:none}#sedeGrafo .nhd b{display:block;color:#fff;font:800 17px -apple-system,system-ui;letter-spacing:.2px;margin-top:3px}#sedeGrafo .nhd i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#34D399;box-shadow:0 0 10px #34D399;margin-right:6px;animation:nvp 1.4s infinite}' +
    '@keyframes nvp{50%{opacity:.3}}' +
    '#sedeGrafo .nlist{display:grid;gap:8px}#sedeGrafo .nlist button{all:unset;cursor:pointer;display:grid;grid-template-columns:12px 1fr;gap:4px 10px;align-items:center;padding:11px 13px;border-radius:16px;background:rgba(255,255,255,.66);border:1px solid rgba(14,22,40,.07);box-shadow:0 6px 18px rgba(30,50,110,.07);font:14px -apple-system,system-ui;color:#0E1628}' +
    '#sedeGrafo .nlist button.on{background:#0B1230;color:#fff;border-color:rgba(120,140,255,.35)}#sedeGrafo .nlist i{width:10px;height:10px;border-radius:50%;grid-row:span 2}#sedeGrafo .nlist b{font-weight:800}#sedeGrafo .nlist small{grid-column:2;color:#8A95AB;font-size:12px}#sedeGrafo .nlist button.on small{color:#A5B4FC}' +
    '#sedeGrafo .ncard{position:absolute;right:16px;top:16px;z-index:3;width:300px;padding:16px;border-radius:18px;background:rgba(6,10,28,.86);border:1px solid var(--lc);box-shadow:0 0 34px rgba(120,140,255,.3);color:#E8ECFF;font:14px -apple-system,system-ui;backdrop-filter:blur(12px)}' +
    '#sedeGrafo .ncard .nl{font:700 10.5px "JetBrains Mono",ui-monospace,monospace;letter-spacing:1.6px;color:var(--lc)}#sedeGrafo .ncard>b{display:block;font-size:21px;font-weight:800;margin:4px 0 8px}#sedeGrafo .ncard ul{list-style:none;margin:0;padding:0;display:grid;gap:5px}' +
    '#sedeGrafo .ncard li{display:flex;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.05)}#sedeGrafo .ncard li em{font-style:normal;font-weight:800;color:#fff}' +
    '#sedeGrafo .nb{display:grid;gap:6px;margin-top:10px}#sedeGrafo .nb button{min-height:36px;border-radius:10px;border:1px solid var(--lc);background:transparent;color:#fff;font:700 13.5px system-ui;cursor:pointer;text-align:left;padding:0 12px}#sedeGrafo .nb button:hover{background:rgba(255,255,255,.08)}' +
    '#sedeGrafo .nx{position:absolute;right:10px;top:10px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#fff;font-size:16px;cursor:pointer}' +
    '#sedeGrafo .nz{position:absolute;right:16px;bottom:16px;z-index:2;display:flex;gap:6px}#sedeGrafo .nz button{width:34px;height:34px;border-radius:10px;border:1px solid rgba(120,140,255,.25);background:rgba(6,10,28,.7);color:#C7D2FE;font:700 15px system-ui;cursor:pointer}' +
    '@media(max-width:700px){#sedeGrafo .ncard{left:10px;right:10px;top:auto;bottom:10px;width:auto}}';
  function montaDom(r) {
    root = r; r.__ok = 1;
    if (!document.getElementById('nvCss')) { var st = document.createElement('style'); st.id = 'nvCss'; st.textContent = CSS; document.head.appendChild(st); }
    r.innerHTML = '<div class="nw"><div class="nlist">' + LOBOS.map(function (l) { return '<button type="button" data-lb="' + l.id + '"><i style="background:' + l.c + ';box-shadow:0 0 10px ' + l.c + '"></i><b>' + l.a + '</b><small>' + l.n + ' · ' + l.f.toLowerCase() + '</small></button>'; }).join('') + '</div>' +
      '<div class="nv"><canvas></canvas><div class="nhd"><i></i>ATIVIDADE AO VIVO<b>O cérebro da Litz</b></div><div class="ncard" hidden></div><div class="nz"><button type="button" data-nz="1">+</button><button type="button" data-nz="-1">−</button><button type="button" data-nz="0" title="Voltar a girar sozinho">⟳</button></div></div></div>';
    cv = r.querySelector('canvas'); cx = cv.getContext('2d'); tam();
    r.querySelectorAll('[data-lb]').forEach(function (b) { b.onclick = function () { var l = LB[b.dataset.lb]; cartao(sel === l ? null : l); if (sel) dispara(l.id, 10, 1); }; });
    r.querySelectorAll('[data-nz]').forEach(function (b) { b.onclick = function () { var z = b.dataset.nz; if (z === '0') { auto = true; rotU = 0; yaw = 0; pit = .12; zoom = 1; } else zoom = Math.max(.6, Math.min(2.4, zoom * (z === '1' ? 1.2 : .83))); }; });
    var dn = null, pts = {}, pin = null, xy = function (e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    var achaL = function (p) { var m = null, d = 46; LOBOS.forEach(function (l) { var dd = Math.hypot(l.sx - p[0], l.sy - p[1]); if (dd < d) { d = dd; m = l; } }); return m; };
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = xy(e); var k = Object.keys(pts); if (k.length === 2) { pin = { d: Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]), z: zoom }; dn = null; return; } dn = { p: xy(e), mv: 0, r: rotU, pt: pit }; });
    cv.addEventListener('pointermove', function (e) { var p = xy(e); if (pts[e.pointerId]) pts[e.pointerId] = p; var k = Object.keys(pts);
      if (pin && k.length === 2) { zoom = Math.max(.6, Math.min(2.4, pin.z * Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]) / pin.d)); return; }
      if (dn) { dn.mv += Math.abs(e.movementX) + Math.abs(e.movementY); if (dn.mv > 6) { auto = false; rotU = dn.r + (p[0] - dn.p[0]) * .008; pit = Math.max(-.6, Math.min(.8, dn.pt + (p[1] - dn.p[1]) * .005)); cv.style.cursor = 'grabbing'; } return; }
      if (e.pointerType === 'mouse') { hov = achaL(p); cv.style.cursor = hov ? 'pointer' : 'grab'; } });
    var fim = function (e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pin = null; if (dn && dn.mv <= 6) { var l = achaL(dn.p); cartao(l); if (l) dispara(l.id, 10, 1); } dn = null; cv.style.cursor = 'grab'; };
    cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim); cv.addEventListener('pointerleave', function () { hov = null; });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom = Math.max(.6, Math.min(2.4, zoom * (e.deltaY < 0 ? 1.08 : .93))); }, { passive: false });
    if (!raf) raf = requestAnimationFrame(draw); vendas();
  }
  // venda nova do SS → descarga no parietal (vendas) que viaja até o frontal (diretoria); ação da equipe → faísca no temporal/occipital
  function vendas() { if (!cv || !cv.isConnected || !window.NaveNuvem) return;
    api('POST', 'rpc/ges_dia', { p_data: iso(new Date()) }).then(function (d) { var L = (d && d.ss) || []; D.ss = L; D.ok = true; if (nV != null && L.length > nV) L.slice(nV).forEach(function (v, i) { setTimeout(function () { dispara('pa', 18, 1); LB.pa.bump = 1; onda('pa', 'fr', '#34D399'); }, i * 1800); }); nV = L.length; if (sel) cartao(sel); }).catch(function () {});
    var h = (window.GES || {}).hoje || {}, x = (h.timeline || [])[0], k = x ? x.h + x.t : ''; if (tl != null && k && k !== tl) { dispara(/assumiu|cliente/.test(x.t) ? 'te' : 'oc', 8, 1); } tl = k; }
  window.addEventListener('resize', function () { if (cv && cv.isConnected) tam(); });
  setInterval(function () { var r = document.getElementById('sedeGrafo'); if (r && r.offsetWidth && (!r.__ok || !r.querySelector('canvas'))) montaDom(r); }, 400);
  setInterval(vendas, 30000);
  window.GESNEURO = { venda: function () { dispara('pa', 18, 1); LB.pa.bump = 1; onda('pa', 'fr', '#34D399'); } };
})();
