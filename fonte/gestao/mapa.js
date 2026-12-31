/* NAVE Gestão · Mapa mental "Cérebro" (14/12/2026) — o protótipo aprovado (ideia do globo ao vivo da Shopify),
   agora com dados reais do banco. Núcleo = Litz (anéis: meta do mês e hoje vs. mesmo dia da semana passada).
   Em volta, em círculo, o caminho do cliente: Chega → Atende → Vende → Produz → Entrega e volta.
   Por dentro, as áreas da gestão. Cada pulso é algo acontecendo na loja (venda nova, cliente assumido, pausa).
   Toque num neurônio = painel com os números + botão para abrir a tela. Arrastar = organiza (fica salvo neste aparelho). */
(function () {
  'use strict';
  var COR = { azul: '#2563EB', verde: '#14965B', ciano: '#0EA5E9', verm: '#E0364B', ouro: '#D9A21B', roxo: '#7C3AED' };
  var EQC = { JU: '#2563EB', GL: '#DB2777', SA: '#D97706', NI: '#7C3AED', GA: '#059669', SI: '#0EA5E9' };
  var IDS = { juliana: 'JU', glaucia: 'GL', sandi: 'SA', nicole: 'NI', gabriele: 'GA', simone: 'SI' };
  var api = function (m, c, b) { return window.NaveNuvem.api(m, c, b); };
  var Rf = function (v) { return 'R$ ' + Math.round(+v || 0).toLocaleString('pt-BR'); };
  var Rk = function (v) { v = +v || 0; return v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: v >= 1e5 ? 0 : 1 }) + ' mil' : Rf(v); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pes = function (f) { var p = window.GESFX && window.GESFX.pessoa ? window.GESFX.pessoa(f || '') : { id: f, nome: f || '—', cor: '#64748B' }; p.ini = IDS[p.id] || String(p.nome || '··').slice(0, 2).toUpperCase(); return p; };

  /* ---------- estrutura ---------- */
  var ST = [
    { id: 'chega', t: 'Chega', ic: '🚪', c: COR.ciano, lv: 'ETAPA 1 · O CLIENTE CHEGA', go: 'vivo', gt: 'Ao vivo' },
    { id: 'atende', t: 'Atende', ic: '🗣️', c: COR.azul, lv: 'ETAPA 2 · ATENDIMENTO', go: 'vivo', gt: 'Ao vivo' },
    { id: 'vende', t: 'Vende', ic: '💳', c: COR.verde, lv: 'ETAPA 3 · VENDA', go: 'fluxo', gt: 'Fluxo de vendas' },
    { id: 'produz', t: 'Produz', ic: '🔬', c: COR.verm, lv: 'ETAPA 4 · LABORATÓRIO', go: 'os', gt: 'Ordem de serviço' },
    { id: 'entrega', t: 'Entrega e volta', ic: '🤝', c: COR.ouro, lv: 'ETAPA 5 · PÓS-VENDA', go: 'clientes', gt: 'Clientes' }];
  var IN = [
    { id: 'painel', t: 'Painel', ic: '📊', c: COR.ouro, lv: 'DIRETORIA', go: 'painel', gt: 'Painel' },
    { id: 'metas', t: 'Corrida e metas', ic: '🏁', c: COR.ouro, lv: 'DIRETORIA', go: 'corrida', gt: 'Corrida de vendas' },
    { id: 'fin', t: 'Financeiro', ic: '💰', c: COR.ouro, lv: 'DIRETORIA', go: 'financeiro', gt: 'Financeiro' },
    { id: 'com', t: 'Comissões', ic: '💵', c: COR.ouro, lv: 'DIRETORIA', go: 'comissoes', gt: 'Gestão de comissões' },
    { id: 'rel', t: 'Relatórios', ic: '📑', c: COR.roxo, lv: 'GERÊNCIA', go: 'relatorios', gt: 'Relatórios' },
    { id: 'ia', t: 'IA da equipe', ic: '✨', c: COR.roxo, lv: 'GERÊNCIA', go: 'ia', gt: 'IA da equipe' },
    { id: 'est', t: 'Estoque', ic: '🗄️', c: COR.roxo, lv: 'GERÊNCIA', go: 'estoque', gt: 'Estoque' }];
  var N = [], E = [], LF = {};
  function no(o, k) { o.k = k; o.x = 0; o.y = 0; o.vx = 0; o.vy = 0; o.ph = Math.random() * 6.28; o.v = o.v || '…'; o.u = o.u || ''; o.L = o.L || []; N.push(o); return o; }
  var core = no({ id: 'core', t: 'Litz', c: COR.azul, lv: 'NÚCLEO · A LOJA HOJE', go: 'painel', gt: 'Painel' }, 'core');
  ST.forEach(function (s) { no(s, 'st'); }); IN.forEach(function (s) { no(s, 'in'); });
  ST.forEach(function (s) { LF[s.id] = [0, 1, 2].map(function (i) { var f = no({ id: s.id + '_' + i, t: '', v: '', c: s.c, pai: s, lv: s.lv }, 'lf'); E.push([s, f, 'lf']); return f; }); });
  ST.forEach(function (s, i) { E.push([core, s, 'cs']); E.push([s, ST[(i + 1) % 5], 'loop']); });
  IN.forEach(function (s) { E.push([core, s, 'ci']); });
  var by = function (id) { return N.find(function (n) { return n.id === id; }); };
  [['metas', 'vende'], ['painel', 'vende'], ['rel', 'produz'], ['ia', 'atende'], ['est', 'produz'], ['rel', 'entrega'], ['com', 'vende']].forEach(function (p) { E.push([by(p[0]), by(p[1]), 'g']); });

  /* ---------- dados reais ---------- */
  var D = { ok: false, ss: [], nV: null, tl: null, meta: 0, mesV: 0, dia: 0, sp: 0 }, META = 0, DIA = 0, feedL = [], alertas = [], quente = {};
  function setLeaves(id, arr) { arr.forEach(function (l, i) { var f = LF[id][i]; f.t = l[0]; f.v = l[1]; f.f = !!l[2]; f.al = !!l[3]; }); }
  function aplica() {
    var G = window.GES || {}, h = G.hoje || {}, sd = G.sede || {}, P = h.people || [];
    var livres = P.filter(function (p) { return p.st === 'livre'; }).length, atend = P.filter(function (p) { return p.st === 'atend'; }).length, pausa = P.filter(function (p) { return p.st === 'pausa'; }).length;
    var tot = D.ss.reduce(function (a, v) { return a + (+v.valor || 0); }, 0) + (+h.vendido || 0), n = D.ss.length + (+h.nVendas || 0);
    var ch = by('chega'); ch.v = String(livres); ch.u = 'livres no balcão'; ch.L = [['Na vez agora', h.vez || '—'], ['Atendimentos hoje', String(h.atendimentos || 0)], ['WhatsApp', 'em breve']];
    setLeaves('chega', [['Na vez', h.vez || '—'], ['Atendimentos', String(h.atendimentos || 0)], ['WhatsApp', 'em breve', 1]]);
    var at = by('atende'); at.v = String(atend); at.u = 'atendendo agora'; at.L = [['Atendendo agora', String(atend)], ['Em pausa', String(pausa)], ['Equipe hoje', String(P.length)]];
    setLeaves('atende', [['Em pausa', String(pausa)], ['Equipe hoje', String(P.length)], ['Dúvidas na IA', 'abrir']]);
    var sp = +D.sp || 0, pct = sp ? Math.round((tot / sp - 1) * 100) : null;
    var vd = by('vende'); vd.v = String(n); vd.u = n === 1 ? 'venda hoje' : 'vendas hoje'; vd.L = [['Vendido hoje', Rf(tot)], ['Ticket médio', Rf(n ? tot / n : 0)], ['Mesmo dia da semana passada', Rf(sp)]];
    setLeaves('vende', [['Hoje', Rk(tot)], ['Ticket', Rk(n ? tot / n : 0)], ['vs. semana passada', pct == null ? '—' : (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '%']]);
    var atr = +h.atras || 0, pr = +h.prontas || 0, ae = +sd.ss_a_entregar_n || 0;
    var pz = by('produz'); pz.v = String(atr); pz.u = atr === 1 ? 'OS atrasada' : 'OS atrasadas'; pz.al = atr > 0; pz.L = [['Atrasadas no laboratório', String(atr), 0, atr > 0], ['Prontas na loja (app)', String(pr)], ['A entregar (SS Ótica)', String(ae)]];
    setLeaves('produz', [['Atrasadas', String(atr), 0, atr > 0], ['Prontas', String(pr)], ['A entregar', String(ae)]]);
    var rv = +sd.receitas_vencendo || 0, en = by('entrega'); en.v = String(ae); en.u = 'a entregar'; en.L = [['Óculos a entregar', String(ae)], ['Receitas vencendo', String(rv)], ['Clientes para chamar', 'ver lista']];
    setLeaves('entrega', [['Receitas vencendo', String(rv)], ['A entregar', String(ae)], ['Chamar no WhatsApp', 'lista']]);
    var mes = +sd.mes_liq || D.mesV || 0; META = D.meta ? Math.min(1, mes / D.meta) : 0; DIA = sp ? Math.min(1, tot / sp) : (tot ? 1 : 0);
    core.v = Rk(tot); core.u = 'vendido hoje'; core.L = [['Vendido hoje', Rf(tot)], ['Mês até agora', Rf(mes)], ['Meta da equipe', D.meta ? Math.round(META * 100) + '% de ' + Rk(D.meta) : '—'], ['Hoje vs. mesmo dia da semana passada', sp ? Math.round(tot / sp * 100) + '%' : '—']];
    var pn = by('painel'); pn.v = Rk(mes); pn.L = [['Mês até agora', Rf(mes)], ['Mês anterior (inteiro)', Rf(sd.mes_ant_liq)], ['Hoje', Rf(tot)]];
    var mt = by('metas'); mt.v = D.meta ? Math.round(META * 100) + '%' : '—'; mt.L = [['Meta da equipe', D.meta ? Rf(D.meta) : '—'], ['Vendido no mês', Rf(mes)], ['Falta', Rf(Math.max(0, D.meta - mes))]];
    by('fin').v = 'em breve'; by('fin').f = 1; by('fin').L = [['Contas a pagar', 'em breve'], ['Boletos', 'em breve']];
    by('com').v = 'do mês'; by('com').L = [['Comissão', 'vendas × %'], ['Regra', 'definir']];
    by('rel').v = (h.timeline || []).length + ' ações hoje'; by('rel').L = [['Ações registradas hoje (quem mexeu)', String((h.timeline || []).length)], ['Vendas, horários, equipe', 'abrir']];
    by('ia').v = 'conversar'; by('ia').L = [['Dúvidas e ensinar', 'abrir']];
    by('est').v = 'parados'; by('est').L = [['Parados e repor', 'abrir']];
    alertas = [];
    if (atr) alertas.push(['produz', 'OS atrasada no laboratório', atr, 'r']);
    if (pr) alertas.push(['produz', 'Óculos prontos esperando', pr, 'y']);
    if (ae) alertas.push(['entrega', 'OS a entregar (SS Ótica)', ae, 'y']);
    if (rv) alertas.push(['entrega', 'Receitas vencendo', rv, 'y']);
    /* sem dado conferido: traço em vez de zero (23/12/2026) */
    if (!D.ok || !G.hoje || !G.sede) { [core].concat(['chega', 'atende', 'vende', 'produz', 'entrega', 'painel', 'metas', 'rel'].map(by)).forEach(function (x) { x.v = '—'; x.al = false; x.L = (x.L || []).map(function (y) { return [y[0], '—']; }); (LF[x.id] || []).forEach(function (f) { f.v = '—'; f.al = false; }); }); META = DIA = 0; alertas = []; }
    // feed: vendas do SS + o que a equipe fez no app
    var F = D.ss.map(function (v) { var p = pes(v.func); return { h: String(v.hora || '').slice(0, 5), p: p, t: 'vendeu ' + Rf(v.valor) }; })
      .concat((h.timeline || []).map(function (x) { var nm = String(x.t || '').split(' ')[0], p = pes(nm); return { h: x.h, p: p, t: String(x.t || '').slice(nm.length + 1) }; }));
    feedL = F.sort(function (a, b) { return a.h < b.h ? 1 : -1; }).slice(0, 5);
    // eventos novos → pulsos
    if (D.ok) {
      if (D.nV != null && D.ss.length > D.nV) D.ss.slice(D.nV).forEach(function (v, i) { setTimeout(function () { var p = pes(v.func); quente[p.ini] = Date.now(); pulso(by('atende'), by('vende'), COR.verde); setTimeout(function () { pulso(by('vende'), core, COR.verde, .02); toast('💚 ' + p.nome + ' vendeu ' + Rf(v.valor)); }, 900); }, i * 1800); });
      var tl = (h.timeline || [])[0], tk = tl ? tl.h + tl.t : '';
      if (D.tl != null && tk && tk !== D.tl) { if (/assumiu/.test(tl.t)) pulso(by('chega'), by('atende'), COR.ciano); else if (/pausa/.test(tl.t)) pulso(by('atende'), by('chega'), COR.ouro); else pulso(by('rel'), core, COR.roxo); }
      D.nV = D.ss.length; D.tl = tk;
    }
    pinta();
  }
  var carregando = 0;
  function carrega() {
    if (carregando || !window.NaveNuvem) return; carregando = 1;
    var h = new Date();
    Promise.all([api('POST', 'rpc/ges_dia', { p_data: iso(h) }), api('GET', 'nave_config?select=valor&chave=eq.metas').catch(function () { return []; })]).then(function (r) {
      var d = r[0] || {}; D.ss = d.ss || []; D.sp = +d.sem_passada || 0;
      var MT = (r[1] && r[1][0] && r[1][0].valor) || {}, mk = h.getFullYear() + '-' + pad(h.getMonth() + 1), kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {};
      D.meta = ['juliana', 'glaucia', 'sandi', 'nicole', 'gabriele'].reduce(function (a, id) { return a + +(mm[id] != null ? mm[id] : mm.padrao != null ? mm.padrao : 120000); }, 0);
      if (!D.ok) { D.ok = true; D.nV = D.ss.length; var tl = ((window.GES || {}).hoje || {}).timeline || []; D.tl = tl[0] ? tl[0].h + tl[0].t : ''; }
      D.em = Date.now(); aplica();
    }).catch(function () { if (Date.now() - (D.em || 0) > 120000) { D.ok = false; D.ss = []; } aplica(); }).then(function () { carregando = 0; });
  }

  /* ---------- desenho ---------- */
  var root, cv, cx, W, H, DPR, S = 1, CX, CY, R, M = false, raf = 0, foco = null, drag = null, t0 = performance.now(), PU = [], pes2 = {};
  var logo = new Image(); if (window.__LOGO_LITZ) logo.src = window.__LOGO_LITZ;
  function pulso(a, b, c, v) { if (a && b) PU.push({ a: a, b: b, t: 0, c: c, v: v || .012 }); }
  function alvo() {
    var a0 = -Math.PI / 2; core.tx = CX; core.ty = CY;
    ST.forEach(function (s, i) { var a = a0 - i * 2 * Math.PI / 5; s.a = a; s.tx = CX + Math.cos(a) * R; s.ty = CY + Math.sin(a) * R * .86; });
    IN.forEach(function (s, i) { var a = a0 + Math.PI / 7 + i * 2 * Math.PI / IN.length; s.tx = CX + Math.cos(a) * R * .56; s.ty = CY + Math.sin(a) * R * .5; });
    N.filter(function (n) { return n.k === 'lf'; }).forEach(function (n) { var s = n.pai, ix = +n.id.split('_')[1], a = s.a + (ix - 1) * .36; n.tx = CX + Math.cos(a) * R * 1.6; n.ty = CY + Math.sin(a) * R * 1.34; });
    N.forEach(function (n) { if (n.ox != null) { n.tx = CX + n.ox * R; n.ty = CY + n.oy * R; } });
  }
  function tam() {
    var r = root.querySelector('.cb').getBoundingClientRect(); W = r.width; M = W < 820; H = M ? Math.round(W * 1.02) : Math.max(720, Math.min(820, W * .68));
    DPR = Math.min(2, window.devicePixelRatio || 1); cv.width = W * DPR; cv.height = H * DPR; cv.style.height = H + 'px'; root.querySelector('.cb').style.height = H + 'px';
    S = M ? .62 : Math.min(1, W / 1250 + .1); CX = W / 2; CY = H * .5; R = Math.min(W * (M ? .3 : .23), H * (M ? .27 : .31));
    alvo(); N.forEach(function (n) { if (!n.x) { n.x = n.tx + (Math.random() - .5) * 80; n.y = n.ty + (Math.random() - .5) * 80; } });
  }
  function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  function posPessoa(e, k, n) { if (e === 'pausa') return [CX + (k - (n - 1) / 2) * 26 * S, CY + R * .95]; var s = by(e), sg = Math.sin(s.a) < .3 ? 1 : -1, tg = s.a + Math.PI / 2, off = (k - (n - 1) / 2) * 26 * S; return [s.x + sg * Math.cos(s.a) * 62 * S + Math.cos(tg) * off, s.y + sg * Math.sin(s.a) * 62 * S + Math.sin(tg) * off]; }
  function draw(now) {
    if (!cv || !cv.isConnected) { raf = 0; return; }
    if (!root.offsetWidth) { raf = requestAnimationFrame(draw); return; } if (Math.abs(root.querySelector('.cb').offsetWidth - W) > 2) tam();
    var t = (now - t0) / 1000; cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    N.forEach(function (n) { if (n === drag) return; var bx = Math.cos(t * .6 + n.ph) * 4, by2 = Math.sin(t * .5 + n.ph) * 4; n.vx += (n.tx + bx - n.x) * .04; n.vy += (n.ty + by2 - n.y) * .04; n.vx *= .82; n.vy *= .82; n.x += n.vx; n.y += n.vy; });
    var viz = null; if (foco) { viz = new Set([foco]); E.forEach(function (e) { if (e[0] === foco || e[1] === foco) { viz.add(e[0]); viz.add(e[1]); } }); }
    E.forEach(function (e) { var a = e[0], b = e[1], k = e[2], on = !viz || (viz.has(a) && viz.has(b)); if (M && k === 'lf' && !(viz && viz.has(b))) return; cx.globalAlpha = on ? 1 : .12;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, cu = k === 'loop' ? 0 : .12, qx = mx - dy * cu, qy = my + dx * cu;
      cx.beginPath(); cx.moveTo(a.x, a.y); cx.quadraticCurveTo(qx, qy, b.x, b.y);
      if (k === 'loop') { var gr = cx.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(0, a.c); gr.addColorStop(1, b.c); cx.strokeStyle = gr; cx.lineWidth = 5 * S; cx.globalAlpha *= .55; }
      else if (k === 'g') { cx.strokeStyle = COR.roxo; cx.setLineDash([3, 6]); cx.lineWidth = 1.3; cx.globalAlpha *= .35; }
      else { cx.strokeStyle = k === 'lf' ? a.c : b.c; cx.lineWidth = (k === 'cs' ? 2.2 : 1.4) * S; cx.globalAlpha *= k === 'cs' ? .35 : .28; }
      cx.stroke(); cx.setLineDash([]);
      if (k === 'loop') for (var j = 0; j < 3; j++) { var u = (t * .18 + j / 3) % 1, x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * qx + u * u * b.x, y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * qy + u * u * b.y; cx.globalAlpha = on ? .8 : .1; cx.fillStyle = a.c; cx.beginPath(); cx.arc(x, y, 2.6 * S, 0, 7); cx.fill(); }
      cx.globalAlpha = 1; });
    for (var i = PU.length - 1; i >= 0; i--) { var p = PU[i]; p.t += p.v; if (p.t >= 1) { PU.splice(i, 1); p.b.bump = 1; continue; }
      var x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t, g = cx.createRadialGradient(x, y, 0, x, y, 16 * S); g.addColorStop(0, p.c); g.addColorStop(1, p.c + '00'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 16 * S, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, 3 * S, 0, 7); cx.fill(); }
    N.forEach(function (n) { var on = !viz || viz.has(n); if (M && n.k === 'lf' && !(viz && viz.has(n))) return; cx.globalAlpha = on ? 1 : .18; n.bump = (n.bump || 0) * .94;
      if (n.k === 'core') { var r = (62 + n.bump * 8) * S;
        var g2 = cx.createRadialGradient(n.x, n.y, r * .2, n.x, n.y, r * 2.1); g2.addColorStop(0, 'rgba(37,99,235,.18)'); g2.addColorStop(1, 'rgba(37,99,235,0)'); cx.fillStyle = g2; cx.beginPath(); cx.arc(n.x, n.y, r * 2.1, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.95)'; cx.shadowColor = 'rgba(30,50,110,.18)'; cx.shadowBlur = 24; cx.beginPath(); cx.arc(n.x, n.y, r, 0, 7); cx.fill(); cx.shadowBlur = 0;
        cx.lineCap = 'round'; cx.lineWidth = 8 * S; cx.strokeStyle = 'rgba(37,99,235,.12)'; cx.beginPath(); cx.arc(n.x, n.y, r - 9 * S, 0, 7); cx.stroke();
        if (META > 0) { cx.strokeStyle = COR.azul; cx.beginPath(); cx.arc(n.x, n.y, r - 9 * S, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * META); cx.stroke(); }
        cx.lineWidth = 5 * S; cx.strokeStyle = 'rgba(217,162,27,.15)'; cx.beginPath(); cx.arc(n.x, n.y, r - 20 * S, 0, 7); cx.stroke();
        if (DIA > 0) { cx.strokeStyle = COR.ouro; cx.beginPath(); cx.arc(n.x, n.y, r - 20 * S, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * DIA); cx.stroke(); }
        if (logo.complete && logo.width) { var lw = 50 * S, lh = lw * logo.height / logo.width; cx.drawImage(logo, n.x - lw / 2, n.y - lh / 2 - 8 * S, lw, lh); }
        cx.fillStyle = '#0E1628'; cx.font = '800 ' + 12 * S + 'px -apple-system,system-ui'; cx.textAlign = 'center'; cx.fillText(n.v, n.x, n.y + 20 * S);
        cx.fillStyle = '#8A95AB'; cx.font = '700 ' + 9 * S + 'px -apple-system,system-ui'; cx.fillText('hoje', n.x, n.y + 31 * S);
      } else if (n.k === 'st') { var r2 = 40 * S * (1 + Math.sin(t * 2 + n.ph) * .03 + n.bump * .12);
        if (n.al) { var q = (t * 1.2) % 1; cx.strokeStyle = 'rgba(224,54,75,' + (1 - q) * .6 + ')'; cx.lineWidth = 3; cx.beginPath(); cx.arc(n.x, n.y, r2 + 4 + q * 22, 0, 7); cx.stroke(); }
        var g3 = cx.createRadialGradient(n.x, n.y, 0, n.x, n.y, r2 * 1.9); g3.addColorStop(0, n.c + '33'); g3.addColorStop(1, n.c + '00'); cx.fillStyle = g3; cx.beginPath(); cx.arc(n.x, n.y, r2 * 1.9, 0, 7); cx.fill();
        cx.fillStyle = '#fff'; cx.shadowColor = n.c + '55'; cx.shadowBlur = 18; cx.beginPath(); cx.arc(n.x, n.y, r2, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 3; cx.strokeStyle = n.c; cx.stroke();
        cx.textAlign = 'center'; cx.font = 20 * S + 'px system-ui'; cx.fillStyle = '#000'; cx.fillText(n.ic, n.x, n.y - 6 * S); cx.fillStyle = '#0E1628'; cx.font = '800 ' + 16 * S + 'px -apple-system,system-ui'; cx.fillText(n.v, n.x, n.y + 15 * S);
        cx.font = '750 ' + 14 * S + 'px -apple-system,system-ui'; cx.fillText(n.t, n.x, n.y + 40 * S + 18 * S); cx.fillStyle = n.al ? '#B42336' : '#8A95AB'; cx.font = '650 ' + 11.5 * S + 'px -apple-system,system-ui'; cx.fillText(n.u, n.x, n.y + 40 * S + 33 * S);
      } else if (n.k === 'in') { var r3 = 21 * S * (1 + n.bump * .15); cx.fillStyle = n.f ? 'rgba(255,255,255,.6)' : '#fff'; cx.shadowColor = 'rgba(30,50,110,.14)'; cx.shadowBlur = 10; cx.beginPath(); cx.arc(n.x, n.y, r3, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 2; cx.strokeStyle = n.c + (n.f ? '55' : ''); cx.stroke();
        cx.textAlign = 'center'; cx.font = 15 * S + 'px system-ui'; cx.fillStyle = '#000'; cx.fillText(n.ic, n.x, n.y + 5 * S);
        if (!(M && !(viz && viz.has(n) && foco !== core))) { cx.fillStyle = n.f ? '#8A95AB' : '#0E1628'; cx.font = '700 ' + 12 * S + 'px -apple-system,system-ui'; cx.fillText(n.t, n.x, n.y + r3 + 14 * S); cx.fillStyle = '#8A95AB'; cx.font = '650 ' + 11 * S + 'px -apple-system,system-ui'; cx.fillText(n.v, n.x, n.y + r3 + 27 * S); }
      } else if (n.t) {
        cx.font = '650 ' + 12.5 * S + 'px -apple-system,system-ui'; var tx = n.t + '  ' + n.v, w = cx.measureText(tx).width + 22 * S, hh = 26 * S;
        cx.fillStyle = n.f ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.9)'; cx.shadowColor = 'rgba(30,50,110,.10)'; cx.shadowBlur = 8; rr(n.x - w / 2, n.y - hh / 2, w, hh, hh / 2); cx.fill(); cx.shadowBlur = 0;
        cx.lineWidth = n.al ? 2 : 1; cx.strokeStyle = n.al ? 'rgba(224,54,75,' + (.5 + .5 * Math.sin(t * 4)) + ')' : 'rgba(14,22,40,.07)'; cx.stroke();
        cx.textAlign = 'center'; cx.fillStyle = n.f ? '#8A95AB' : '#0E1628'; cx.fillText(n.t, n.x - cx.measureText('  ' + n.v).width / 2, n.y + 4.5 * S); cx.fillStyle = n.al ? '#B42336' : n.c; cx.font = '800 ' + 12.5 * S + 'px -apple-system,system-ui'; cx.fillText(n.v, n.x + cx.measureText(n.t + '  ').width / 2 + 2, n.y + 4.5 * S); n.w = w; }
      cx.globalAlpha = 1; });
    // as meninas andando até a etapa em que estão (quem acabou de vender vai até "Vende" por alguns segundos)
    var P = ((window.GES || {}).hoje || {}).people || [], grp = {};
    P.forEach(function (pp) { var e = quente[pp.i] && Date.now() - quente[pp.i] < 9000 ? 'vende' : pp.st === 'atend' ? 'atende' : pp.st === 'pausa' ? 'pausa' : 'chega'; (grp[e] = grp[e] || []).push(pp); });
    Object.keys(grp).forEach(function (e) { grp[e].forEach(function (pp, k) { var tg = posPessoa(e, k, grp[e].length), o = pes2[pp.i] = pes2[pp.i] || { x: core.x, y: core.y }; o.x += (tg[0] - o.x) * .04; o.y += (tg[1] - o.y) * .04; var bob = Math.sin(t * 6 + k) * 1.5, on = !viz || viz.has(e === 'pausa' ? core : by(e)); cx.globalAlpha = on ? 1 : .2;
      cx.fillStyle = EQC[pp.i] || '#64748B'; cx.shadowColor = 'rgba(0,0,0,.2)'; cx.shadowBlur = 6; cx.beginPath(); cx.arc(o.x, o.y + bob, 11 * S, 0, 7); cx.fill(); cx.shadowBlur = 0; cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.stroke();
      cx.fillStyle = '#fff'; cx.font = '800 ' + 8.5 * S + 'px -apple-system,system-ui'; cx.textAlign = 'center'; cx.fillText(pp.i, o.x, o.y + bob + 3 * S);
      if (e === 'pausa' && k === 0) { cx.fillStyle = '#93650B'; cx.font = '700 ' + 10 * S + 'px system-ui'; cx.fillText('em pausa', CX, tg[1] + 26 * S); } cx.globalAlpha = 1; }); });
    raf = requestAnimationFrame(draw);
  }

  /* ---------- painéis em volta (vidro) ---------- */
  function pinta() {
    if (!root || !root.isConnected) return;
    var G = window.GES || {}, sd = G.sede || {}, tot = D.ss.reduce(function (a, v) { return a + (+v.valor || 0); }, 0) + (+(G.hoje || {}).vendido || 0), sp = D.ok ? +D.sp || 0 : 0, pct = sp ? Math.round((tot / sp - 1) * 100) : null, mes = +sd.mes_liq || 0, tem = D.ok && !!G.hoje && !!G.sede;
    root.querySelector('.kp').innerHTML = '<div class="g k"><small>Vendido hoje</small><b>' + (tem ? Rf(tot) : '—') + '</b><em class="' + (pct == null || !tem ? '' : pct >= 0 ? 'up' : 'dn') + '">' + (!tem ? 'sem conferir' : pct == null ? 'hoje' : (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% vs. semana passada') + '</em></div>' +
      '<div class="g k"><small>Mês</small><b>' + (G.sede ? Rk(mes) : '—') + '</b><em>até agora</em></div>' +
      '<div class="g k"><small>Meta da equipe</small><b>' + (tem && D.meta ? Math.round(META * 100) + '%' : '—') + '</b><em>' + (tem && D.meta ? Rk(mes) + ' de ' + Rk(D.meta) : '') + '</em></div>';
    root.querySelector('.al').innerHTML = '<h3>PRECISA DE VOCÊ</h3>' + (alertas.length ? alertas.slice(0, 3).map(function (a) { return '<div class="ai" data-foco="' + a[0] + '"><i class="' + (a[3] === 'y' ? 'y' : '') + '"></i>' + esc(a[1]) + '<b>' + a[2] + '</b></div>'; }).join('') : '<div class="ai">' + (tem ? '<i class="ok"></i>Tudo em dia por aqui' : '<i class="y"></i>Não consegui conferir agora') + '</div>');
    root.querySelectorAll('.al [data-foco]').forEach(function (b) { b.onclick = function () { abre(by(b.dataset.foco)); }; });
    root.querySelector('.tk').innerHTML = '<h3>ACONTECENDO AGORA</h3>' + (feedL.length ? feedL.map(function (f) { return '<div class="ev"><time>' + esc(f.h) + '</time><span class="d" style="background:' + (EQC[f.p.ini] || f.p.cor || '#64748B') + '">' + esc(f.p.ini) + '</span><span>' + esc(f.t) + '</span></div>'; }).join('') : '<div class="ev" style="color:#8A95AB">' + (tem ? 'Nada ainda hoje.' : 'Sem conferir agora.') + '</div>');
    if (foco) abre(foco, 1);
  }
  function irPara(go) {
    if (go === 'vivo') { location.hash = '#/Main'; return; }
    if (go === 'ia') { if (window.GESIA) window.GESIA.abrir(); return; }
    if (go.indexOf('k:') === 0) { location.hash = '#/' + go.slice(2); return; }
    if (window.GESFX) window.GESFX.abre(go);
  }
  function abre(n, so) {
    var pn = root.querySelector('.pn');
    if (!n) { foco = null; pn.classList.remove('on'); return; }
    foco = n; var m = n.pai || n;
    pn.querySelector('.pc').innerHTML = '<div class="lv">' + esc(m.lv) + '</div><h2>' + (m.ic || '') + ' ' + esc(m.t) + '</h2><div class="big" style="color:' + m.c + '">' + esc(m.v) + '</div><div style="color:#4A5670;font-size:13px">' + esc(m.u || '') + '</div><ul>' +
      (m.L || []).map(function (l) { return '<li><span>' + esc(l[0]) + '</span><b style="' + (l[3] ? 'color:#B42336' : '') + '">' + esc(l[1]) + '</b></li>'; }).join('') + '</ul><button type="button" class="go">Abrir ' + esc(m.gt) + ' →</button>';
    pn.querySelector('.go').onclick = function () { irPara(m.go); };
    if (!so) pn.classList.add('on');
  }
  function toast(t) { var e = root && root.querySelector('.toast'); if (!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(e.__t); e.__t = setTimeout(function () { e.classList.remove('on'); }, 2800); }
  function salva() { var o = {}; N.forEach(function (n) { if (n.ox != null) o[n.id] = [n.ox, n.oy]; }); try { localStorage.setItem('cerebro-pos2', JSON.stringify(o)); } catch (e) {} root.querySelector('.rest').hidden = !Object.keys(o).length; }
  function carregaPos() { var o = {}; try { o = JSON.parse(localStorage.getItem('cerebro-pos2') || '{}'); } catch (e) {} N.forEach(function (n) { if (o[n.id]) { n.ox = o[n.id][0]; n.oy = o[n.id][1]; } }); root.querySelector('.rest').hidden = !Object.keys(o).length; }
  function acha(x, y) { var m = null, d = 1e9; N.forEach(function (n) { if (n.k === 'lf' && (!n.t || (M && !(foco && (foco === n.pai || foco === n))))) return; var r = n.k === 'core' ? 62 : n.k === 'st' ? 44 : n.k === 'in' ? 26 : (n.w || 80) / 2, dd = Math.hypot(n.x - x, (n.y - y) * (n.k === 'lf' ? 2.4 : 1)); if (dd < r * S + 6 && dd < d) { d = dd; m = n; } }); return m; }
  var CSS = '#sedeMapa .cbw{display:grid;gap:12px;color:#0E1628}' +
    '#sedeMapa .cb{position:relative;border-radius:28px;overflow:hidden;background:radial-gradient(700px 500px at 50% 55%,#FFFFFF 0,transparent 60%),radial-gradient(600px 400px at 8% -8%,#DCE8FF 0,transparent 60%),radial-gradient(500px 380px at 100% 0,#F4E7FF 0,transparent 60%),radial-gradient(600px 420px at 60% 110%,#E2F4F1 0,transparent 60%),#EEF2FA;box-shadow:0 10px 30px rgba(30,50,110,.10);border:1px solid rgba(255,255,255,.9)}' +
    '#sedeMapa canvas{position:absolute;inset:0;width:100%;touch-action:none}' +
    '#sedeMapa .g{background:rgba(255,255,255,.72);border:1px solid rgba(255,255,255,.95);box-shadow:0 1px 1px rgba(20,30,60,.04),0 10px 28px rgba(30,50,110,.10);backdrop-filter:saturate(1.8) blur(22px);-webkit-backdrop-filter:saturate(1.8) blur(22px)}' +
    '#sedeMapa .hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:0 4px}#sedeMapa .hd b{font-size:18px;font-weight:800}' +
    '#sedeMapa .live{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#14965B;background:#E3F6EC;border-radius:99px;padding:3px 10px}#sedeMapa .live i{width:7px;height:7px;border-radius:50%;background:#14965B;animation:cbpl 1.6s infinite}' +
    '@keyframes cbpl{0%{box-shadow:0 0 0 0 rgba(20,150,91,.5)}70%{box-shadow:0 0 0 7px rgba(20,150,91,0)}100%{box-shadow:0 0 0 0 rgba(20,150,91,0)}}' +
    '#sedeMapa .hint{color:#8A95AB;font-size:12.5px;font-weight:650}#sedeMapa .rest{margin-left:auto;border-radius:12px;padding:7px 12px;font:700 13px system-ui;color:#4A5670;cursor:pointer}' +
    '#sedeMapa .kp{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}#sedeMapa .k{padding:12px 16px;border-radius:18px}#sedeMapa .k small{color:#4A5670;font-weight:650;font-size:12.5px}#sedeMapa .k b{display:block;font-size:24px;letter-spacing:-.6px;font-variant-numeric:tabular-nums}#sedeMapa .k em{font-style:normal;font-size:12.5px;font-weight:700;color:#8A95AB}#sedeMapa .up{color:#14965B!important}#sedeMapa .dn{color:#E0364B!important}' +
    '#sedeMapa .bx{display:grid;grid-template-columns:1fr 1fr;gap:12px}#sedeMapa .al,#sedeMapa .tk{border-radius:20px;padding:14px}#sedeMapa h3{margin:0 0 6px;font-size:12.5px;letter-spacing:1.2px;color:#8A95AB;font-weight:800}' +
    '#sedeMapa .ai{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:13px;background:rgba(255,255,255,.8);border:1px solid rgba(14,22,40,.06);margin-top:6px;cursor:pointer;font-size:14px}#sedeMapa .ai i{width:10px;height:10px;border-radius:50%;background:#E0364B;flex:none;animation:cbpr 1.4s infinite}#sedeMapa .ai i.y{background:#D9A21B;animation:none}#sedeMapa .ai i.ok{background:#14965B;animation:none}#sedeMapa .ai b{margin-left:auto}' +
    '@keyframes cbpr{0%{box-shadow:0 0 0 0 rgba(224,54,75,.55)}70%{box-shadow:0 0 0 8px rgba(224,54,75,0)}100%{box-shadow:0 0 0 0 rgba(224,54,75,0)}}' +
    '#sedeMapa .ev{display:flex;gap:8px;align-items:center;font-size:14px;padding:6px 0;border-top:1px solid rgba(14,22,40,.06);animation:cbin .5s ease}#sedeMapa .ev:first-of-type{border-top:0}#sedeMapa .ev time{color:#8A95AB;font-weight:650;font-size:12px;width:38px;flex:none}#sedeMapa .ev .d{width:22px;height:22px;border-radius:50%;color:#fff;font-size:9px;font-weight:800;display:grid;place-items:center;flex:none}' +
    '@keyframes cbin{from{opacity:0;transform:translateY(-6px)}to{opacity:1}}' +
    '#sedeMapa .pn{position:absolute;right:16px;top:16px;z-index:4;width:310px;border-radius:24px;padding:18px;transform:translateX(130%);transition:transform .35s cubic-bezier(.2,.8,.2,1)}#sedeMapa .pn.on{transform:none}' +
    '#sedeMapa .pn .x{position:absolute;right:12px;top:12px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(14,22,40,.06);cursor:pointer;font-size:16px}#sedeMapa .pn .lv{font-size:11px;letter-spacing:1.5px;font-weight:800;color:#8A95AB}#sedeMapa .pn h2{margin:2px 0 6px;font-size:21px;letter-spacing:-.4px}#sedeMapa .pn .big{font-size:32px;font-weight:800;letter-spacing:-1px}' +
    '#sedeMapa .pn ul{list-style:none;margin:10px 0;padding:0;display:grid;gap:6px}#sedeMapa .pn li{display:flex;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.8);font-size:14px}#sedeMapa .pn li b{font-variant-numeric:tabular-nums;text-align:right}' +
    '#sedeMapa .pn .go{display:block;width:100%;border:0;margin-top:12px;padding:12px;border-radius:14px;background:#2563EB;color:#fff;font:750 15px system-ui;cursor:pointer}' +
    '#sedeMapa .toast{position:absolute;left:50%;top:16px;transform:translateX(-50%) translateY(-20px);opacity:0;z-index:5;padding:10px 16px;border-radius:999px;font-weight:750;font-size:14px;transition:.4s;pointer-events:none}#sedeMapa .toast.on{opacity:1;transform:translateX(-50%)}' +
    '@media(max-width:820px){#sedeMapa .kp{gap:6px}#sedeMapa .k{padding:9px 10px}#sedeMapa .k b{font-size:16px}#sedeMapa .k em{display:none}#sedeMapa .bx{grid-template-columns:1fr}#sedeMapa .hint{display:none}#sedeMapa .hd{padding-left:48px}#sedeMapa .pn{left:8px;right:8px;top:auto;bottom:8px;width:auto;transform:translateY(130%)}#sedeMapa .pn.on{transform:none}}';
  function monta(raiz) {
    root = raiz; raiz.__ok = 1;
    if (!document.getElementById('cbCss')) { var st = document.createElement('style'); st.id = 'cbCss'; st.textContent = CSS; document.head.appendChild(st); }
    raiz.innerHTML = '<div class="cbw"><div class="hd"><b>Cérebro da Litz</b><span class="live"><i></i>ao vivo</span><span class="hint">Toque num neurônio para ver os números · arraste para organizar · cada pulso é algo acontecendo na loja</span><button type="button" class="g rest" hidden>↺ Restaurar posições</button></div>' +
      '<div class="kp"></div><div class="cb"><canvas></canvas><div class="g pn"><button type="button" class="x">×</button><div class="pc"></div></div><div class="g toast"></div></div>' +
      '<div class="bx"><div class="g al"></div><div class="g tk"></div></div></div>';
    cv = raiz.querySelector('canvas'); cx = cv.getContext('2d');
    raiz.querySelector('.pn .x').onclick = function () { abre(null); };
    raiz.querySelector('.rest').onclick = function () { N.forEach(function (n) { delete n.ox; delete n.oy; }); try { localStorage.removeItem('cerebro-pos2'); } catch (e) {} alvo(); raiz.querySelector('.rest').hidden = true; };
    carregaPos(); tam(); aplica(); carrega();
    var dn = null, xy = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', function (e) { var p = xy(e), n = acha(p[0], p[1]); dn = { n: n, mv: 0 }; if (n) { drag = n; cv.setPointerCapture(e.pointerId); } });
    cv.addEventListener('pointermove', function (e) { var p = xy(e); if (dn && dn.n) { dn.mv += Math.abs(e.movementX) + Math.abs(e.movementY); dn.n.x = p[0]; dn.n.y = p[1]; } else if (!dn) { cv.style.cursor = acha(p[0], p[1]) ? 'pointer' : 'default'; } });
    cv.addEventListener('pointerup', function () { if (dn) { if (dn.mv < 8) abre(dn.n); else if (dn.n) { var n = dn.n; n.ox = (n.x - CX) / R; n.oy = (n.y - CY) / R; n.tx = n.x; n.ty = n.y; salva(); } drag = null; } dn = null; });
    if (!raf) raf = requestAnimationFrame(draw);
  }
  window.addEventListener('resize', function () { if (cv && cv.isConnected) tam(); });
  setInterval(function () { var r = document.getElementById('sedeMapa'); if (r && (!r.__ok || !r.querySelector('canvas'))) monta(r); }, 400);
  setInterval(function () { if (cv && cv.isConnected) carrega(); }, 60000);
  setInterval(function () { if (cv && cv.isConnected) aplica(); }, 5000);
  window.GESMAPA = { pulso: function (a, b, c) { pulso(by(a), by(b), c || COR.verde); } };
})();
