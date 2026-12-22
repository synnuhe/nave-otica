/* NAVE · Cupom fiscal (NFC-e) — tela única usada no app (iPad) e na Gestão (computador). 19/12/2026
   Emite pela função "nfe" do servidor (Focus NFe), mostra o resultado, imprime o cupom na Bematech 80 mm
   (fila de impressão da loja) e manda o link do cupom por WhatsApp. O token da Focus nunca passa por aqui.
   Precisa de: window.NaveNuvem (login/token) e window.NAVEQR (gerador de QR). */
(function () {
  'use strict';
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var so = function (t) { return String(t || '').replace(/\D/g, ''); };
  var brl = function (v) { return (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var PAG = { '01': 'Dinheiro', '03': 'Cartão de Crédito', '04': 'Cartão de Débito', '05': 'Crédito Loja', '15': 'Boleto Bancário', '17': 'PIX', '18': 'Transferência', '20': 'PIX', '99': 'Outros' };
  function cpfValido(c) { c = so(c); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    for (var n = 9; n <= 10; n++) { var s = 0; for (var i = 0; i < n; i++) s += +c[i] * (n + 1 - i); if ((s * 10) % 11 % 10 !== +c[n]) return false; } return true; }
  var fmtCpf = function (c) { c = so(c); return c.length === 11 ? c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : c; };
  var dtBR = function (s) { if (!s) return ''; var d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(',', ''); };

  /* ---------- servidor ---------- */
  async function chama(corpo) {
    var N = window.NaveNuvem, tk = await N.token(), api = N.chaveApi();
    var r = await fetch(api.url + '/functions/v1/nfe', { method: 'POST', headers: Object.assign({ Authorization: 'Bearer ' + tk, apikey: api.chave, 'Content-Type': 'application/json' }, NaveNuvem.cabecalhos ? NaveNuvem.cabecalhos() : {}), body: JSON.stringify(corpo) });
    var j = await r.json().catch(function () { return { erro: 'resposta' }; }); j._http = r.status; return j;
  }
  /* fila: se algum cupom ficou sem resposta (internet/Sefaz fora), o servidor tenta de novo sem duplicar */
  var ultimaFila = 0;
  function fila(forca) { if (!forca && Date.now() - ultimaFila < 4 * 60000) return Promise.resolve(null); ultimaFila = Date.now();
    try { if (!window.NaveNuvem || !NaveNuvem.status().logado || !navigator.onLine) return Promise.resolve(null); } catch (e) { return Promise.resolve(null); }
    return chama({ acao: 'pendentes' }).catch(function () { return null; }); }

  /* ---------- cupom impresso (DANFE NFC-e), térmica 80 mm: 72 mm úteis ---------- */
  function canvas(nota, pxmm) {
    pxmm = pxmm || 8; var W = 72, cv = document.createElement('canvas'); cv.width = Math.round(W * pxmm); cv.height = Math.round(1400 * pxmm);
    var c = cv.getContext('2d'), mm = function (x) { return x * pxmm; }; c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
    var F = function (pt, w) { c.font = (w || 400) + ' ' + mm(pt * 0.3528) + 'px -apple-system,"Helvetica Neue",Arial,sans-serif'; };
    var T = function (t, x, y, al) { c.fillStyle = '#000'; c.textAlign = al || 'left'; c.fillText(t, mm(x), mm(y)); c.textAlign = 'left'; };
    var quebra = function (t, max) { var ws = String(t || '').split(' '), L = [], l = ''; ws.forEach(function (w) { var n = l ? l + ' ' + w : w; if (c.measureText(n).width > mm(max) && l) { L.push(l); l = w; } else l = n; }); if (l) L.push(l); return L; };
    var linha = function (y) { c.fillStyle = '#000'; for (var x = 0; x < W; x += 1.6) c.fillRect(mm(x), mm(y), mm(0.9), mm(0.25)); };
    var P = nota.payload || {}, J = nota.resposta || {}, D = J.danfe || {}, hom = nota.ambiente !== 'producao', y = 4;
    var cnpj = so(P.cnpj_emitente).replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    F(9, 800); quebra(D.emit_nome || 'LITZ ARMAÇÕES', W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 3.8; });
    if (D.emit_fant && D.emit_fant !== D.emit_nome) { F(7.5, 600); T(D.emit_fant, W / 2, y, 'center'); y += 3.4; }
    F(7); T('CNPJ: ' + cnpj + (D.emit_ie ? '   IE: ' + D.emit_ie : ''), W / 2, y, 'center'); y += 3.2;
    if (D.emit_fone) { T('Fone: ' + String(D.emit_fone).replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3'), W / 2, y, 'center'); y += 3.1; }
    if (D.emit_end) { quebra(D.emit_end + (D.emit_bairro ? ' - ' + D.emit_bairro : '') + (D.emit_mun ? ' - ' + D.emit_mun + '/' + (D.emit_uf || '') : ''), W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 3.1; }); }
    y += 1; linha(y); y += 4;
    F(7.2, 800); quebra('DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA', W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 3.3; });
    if (hom) { y += 1; F(7.5, 900); quebra('EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL', W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 3.4; }); }
    if (D.tp_emis === '9' || J.contingencia_offline) { y += 1; F(8, 900); T('EMITIDA EM CONTINGÊNCIA', W / 2, y, 'center'); y += 3.6; }
    y += 1; linha(y); y += 3.8;
    F(6.6, 700); T('#  CÓDIGO  DESCRIÇÃO', 0, y); T('QTD UN  VL UNIT  VL TOTAL', W, y, 'right'); y += 3.4;
    (P.items || []).forEach(function (it) {
      F(6.8); quebra(String(it.numero_item).padStart(3, '0') + ' ' + (String(it.codigo_produto).length <= 16 && !/^NAVE-/.test(it.codigo_produto) ? it.codigo_produto + ' ' : '') + it.descricao, W).forEach(function (l) { T(l, 0, y); y += 3; });
      var q = String(it.quantidade_comercial).replace('.', ','), lin = q + ' ' + (it.unidade_comercial || 'UN') + ' x ' + brl(it.valor_unitario_comercial);
      T(lin, 4, y); F(6.8, 700); T(brl(it.valor_bruto), W, y, 'right'); y += 3.2;
      if (it.valor_desconto) { F(6.6); T('desconto', 4, y); T('-' + brl(it.valor_desconto), W, y, 'right'); y += 3; }
    });
    y += .5; linha(y); y += 4;
    var bruto = (P.items || []).reduce(function (t, x) { return t + (+x.valor_bruto || 0); }, 0), desc = (P.items || []).reduce(function (t, x) { return t + (+x.valor_desconto || 0); }, 0);
    var L2 = function (a, b, neg) { F(7.5, neg ? 800 : 400); T(a, 0, y); T(b, W, y, 'right'); y += 3.6; };
    L2('Qtde. total de itens', String((P.items || []).length)); L2('Valor total R$', brl(bruto)); if (desc > 0.004) L2('Desconto R$', brl(desc));
    F(9, 900); T('Valor a Pagar R$', 0, y + .4); T(brl(bruto - desc), W, y + .4, 'right'); y += 5;
    F(6.8, 700); T('FORMA DE PAGAMENTO', 0, y); T('VALOR PAGO R$', W, y, 'right'); y += 3.4;
    (P.formas_pagamento || []).forEach(function (f) { F(7.2); T(PAG[f.forma_pagamento] || f.forma_pagamento, 0, y); T(brl(f.valor_pagamento), W, y, 'right'); y += 3.3; });
    F(7.2); T('Troco R$', 0, y); T('0,00', W, y, 'right'); y += 3.6;
    linha(y); y += 4;
    F(7, 700); T('Consulte pela Chave de Acesso em', W / 2, y, 'center'); y += 3.2;
    F(6.8); quebra(D.url_chave || J.url_consulta_nf || 'www.fazenda.pr.gov.br/nfce/consulta', W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 3; });
    F(7.2, 700); var ch = String(nota.chave || J.chave_nfe || '').replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
    quebra(ch, W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 3.3; }); y += 1;
    linha(y); y += 4;
    F(7.5, 800); var cpf = P.cpf_destinatario; T(cpf ? 'CONSUMIDOR - CPF: ' + fmtCpf(cpf) : 'CONSUMIDOR NÃO IDENTIFICADO', W / 2, y, 'center'); y += 3.4;
    if (cpf && P.nome_destinatario) { F(7); T(String(P.nome_destinatario).slice(0, 48), W / 2, y, 'center'); y += 3.3; }
    y += .5; linha(y); y += 4;
    F(7.5, 800); T('NFC-e nº ' + String(nota.numero || J.numero || '').padStart(9, '0').replace(/(\d{3})(?=\d)/g, '$1.') + '  Série ' + String(nota.serie || J.serie || '').padStart(3, '0'), W / 2, y, 'center'); y += 3.4;
    F(7); T('Emissão: ' + dtBR(D.dh_emi || nota.criado_em), W / 2, y, 'center'); y += 3.2;
    if (D.n_prot) { T('Protocolo de Autorização: ' + D.n_prot, W / 2, y, 'center'); y += 3.2; }
    if (D.dh_recbto) { T('Data de Autorização: ' + dtBR(D.dh_recbto), W / 2, y, 'center'); y += 3.2; }
    var qtxt = D.qr || J.qrcode_url;
    if (qtxt && window.NAVEQR) { y += 2; var q = 36, svg = window.NAVEQR(qtxt, 120), vb = (svg.match(/viewBox="0 0 (\d+)/) || [])[1], pd = (svg.match(/ d="([^"]+)"/) || [])[1];
      if (vb && pd) { c.save(); c.translate(mm(W / 2 - q / 2), mm(y)); c.scale(mm(q) / vb, mm(q) / vb); c.fillStyle = '#000'; c.fill(new Path2D(pd)); c.restore(); } y += q + 2; }
    var inf = D.inf_cpl || P.informacoes_adicionais_contribuinte; /* o texto do XML autorizado já traz os tributos aproximados (IBPT), quando a Focus calcula */
    if (+D.v_tot_trib > 0 && !/tribut/i.test(inf || '')) { y += 1; F(6.6, 700); T('Valor aprox. dos tributos R$ ' + brl(D.v_tot_trib) + ' (Lei 12.741/2012)', W / 2, y, 'center'); y += 3; }
    if (inf) { y += 1; F(6.4); quebra(inf, W).forEach(function (l) { T(l, W / 2, y, 'center'); y += 2.8; }); }
    y += 5;
    var out = document.createElement('canvas'); out.width = cv.width; out.height = Math.round(mm(y)); var oc = out.getContext('2d'); oc.drawImage(cv, 0, 0);
    var d = oc.getImageData(0, 0, out.width, out.height), px = d.data; for (var i = 0; i < px.length; i += 4) { var v = (px[i] + px[i + 1] + px[i + 2]) / 3 < 160 ? 0 : 255; px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255; } oc.putImageData(d, 0, 0);
    return out;
  }
  async function imprimirBematech(nota, por) {
    var cv = canvas(nota, 8);
    return await window.NaveNuvem.imprimirTermica({ os: nota.os, tipo: 'cupom-fiscal', por: por || null, imagem: cv.toDataURL('image/png'), altura_mm: Math.round(cv.height / 8) });
  }
  function imprimirAqui(nota) {
    var url = canvas(nota, 8).toDataURL('image/png'), fr = document.getElementById('cfFrame'); if (fr) fr.remove();
    fr = document.createElement('iframe'); fr.id = 'cfFrame'; fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(fr);
    fr.onload = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) {} };
    fr.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>@page{margin:0}html,body{margin:0;background:#fff}img{display:block;width:72mm;margin:0 4mm}</style></head><body><img src="' + url + '"></body></html>';
  }
  var linkCupom = function (nota) { var J = nota.resposta || {}; return (J.danfe && J.danfe.qr) || J.qrcode_url || J.url_consulta_nf || ''; };
  function zap(nota, tel, nome) { var t = so(tel); if (t.length === 10 || t.length === 11) t = '55' + t;
    var msg = 'Olá' + (nome ? ', ' + String(nome).split(' ')[0] : '') + '! Aqui está o seu cupom fiscal da Litz Armações (OS ' + nota.os + '): ' + linkCupom(nota);
    window.open('https://wa.me/' + t + '?text=' + encodeURIComponent(msg), '_blank'); }

  /* ---------- tela ---------- */
  var CSS = '#cfM{position:fixed;inset:0;z-index:100000;background:rgba(10,16,32,.45);display:flex;align-items:center;justify-content:center;padding:16px;font:15px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#0E1628}' +
    '#cfM .cx{background:#fff;border-radius:24px;width:min(460px,100%);max-height:92vh;overflow:auto;padding:22px;box-shadow:0 20px 60px rgba(10,20,50,.35)}#cfM h2{margin:0 0 4px;font-size:21px;letter-spacing:-.4px}#cfM .sub{color:#5B6478;margin:0 0 14px;font-size:14px}' +
    '#cfM label{display:block;font-weight:700;font-size:13px;color:#4A5670;margin:10px 0 4px}#cfM input[type=text]{width:100%;box-sizing:border-box;min-height:48px;border-radius:14px;border:1px solid #D5DBE7;padding:0 14px;font-family:inherit;font-size:18px;font-weight:600;letter-spacing:.5px}' +
    '#cfM .ck{display:flex;gap:10px;align-items:flex-start;font-weight:600;font-size:14px;margin:12px 0 0;color:#0E1628}#cfM .ck input{width:22px;height:22px;margin:0;flex:none}' +
    '#cfM .bt{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;border-radius:16px;border:1px solid #D5DBE7;background:#fff;color:#0E1628;font-family:inherit;font-size:16px;font-weight:750;cursor:pointer;margin-top:10px;text-decoration:none}' +
    '#cfM .bt.p{background:#2563EB;border-color:#2563EB;color:#fff}#cfM .bt.v{background:#14965B;border-color:#14965B;color:#fff}#cfM .bt.r{color:#C8233A;border-color:#F3C1C8}#cfM .bt[disabled]{opacity:.55}' +
    '#cfM .ok{background:#E3F6EC;color:#0F6B43;border-radius:16px;padding:14px 16px;font-weight:700}#cfM .er{background:#FDE7EA;color:#9F1D2E;border-radius:16px;padding:12px 16px;font-size:14px}#cfM .er ul,#cfM .av ul{margin:6px 0 0 18px;padding:0}' +
    '#cfM .av{background:#FFF4D6;color:#7A5400;border-radius:16px;padding:12px 16px;font-size:14px;margin-top:10px}#cfM .hm{display:inline-block;background:#FFF4D6;color:#93650B;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:800;margin-left:6px}' +
    '#cfM .tot{display:flex;justify-content:space-between;align-items:baseline;background:#F4F6FB;border-radius:14px;padding:10px 14px;margin:4px 0 6px;font-weight:700}#cfM .tot b{font-size:22px}#cfM .spin{display:inline-block;width:18px;height:18px;border:3px solid #CFE0FF;border-top-color:#2563EB;border-radius:50%;animation:cfg 1s linear infinite;vertical-align:-3px;margin-right:8px}@keyframes cfg{to{transform:rotate(360deg)}}';
  var O = null;
  function modal(html) { var m = document.getElementById('cfM'); if (!m) { if (!document.getElementById('cfCss')) { var st = document.createElement('style'); st.id = 'cfCss'; st.textContent = CSS; document.head.appendChild(st); }
      m = document.createElement('div'); m.id = 'cfM'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m) fechar(); }); }
    m.innerHTML = '<div class="cx">' + html + '</div>'; return m; }
  function fechar() { var m = document.getElementById('cfM'); if (m) m.remove(); if (O && O.aoMudar) try { O.aoMudar(); } catch (e) {} }
  var carregando = function (t) { modal('<h2>Cupom fiscal</h2><p class="sub">OS ' + esc(O.os) + '</p><p><span class="spin"></span>' + esc(t) + '</p>'); };
  var bFechar = '<button class="bt" data-cf="fechar">Fechar</button>';
  function liga(m) { [].forEach.call(m.querySelectorAll('[data-cf]'), function (b) { b.onclick = function (e) { e.preventDefault(); acao(b.dataset.cf, b); }; }); }
  async function acao(a, b) {
    if (a === 'fechar') return fechar();
    if (a === 'emitir') return emitir();
    if (a === 'tentar') { carregando('Tentando de novo…'); await fila(true); return inicio(); }
    if (a === 'bema') { b.disabled = true; b.textContent = 'Enviando para a Bematech…';
      try { var job = await imprimirBematech(O.nota, O.quem); acompanha(job, b); } catch (e) { b.disabled = false; b.textContent = '🖨 Sem internet: tentar de novo'; } return; }
    if (a === 'aqui') return imprimirAqui(O.nota);
    if (a === 'zap') return zap(O.nota, O.tel, O.nome);
    if (a === 'link') return window.open(linkCupom(O.nota), '_blank');
    if (a === 'cancelar') return telaCancelar();
    if (a === 'confCancel') return confCancelar();
    if (a === 'voltar') return inicio();
  }
  function acompanha(job, b) { var t0 = Date.now(), ve = async function () { var st = null; try { st = await NaveNuvem.situacaoImpressao(job.id); } catch (e) {}
      if (st && st.status === 'impresso') { b.textContent = '✓ Impresso na Bematech'; return; }
      if (st && st.status === 'erro') { b.disabled = false; b.textContent = '🖨 A impressora deu erro: tentar de novo'; return; }
      if (Date.now() - t0 < 25000) { setTimeout(ve, 1500); return; } b.textContent = '🖨 Na fila da Bematech (sai quando o computador da loja estiver ligado)'; };
    setTimeout(ve, 1200); }
  /* avisa quem abriu a tela da situação real da nota (o app usa para mostrar na OS), inclusive cancelada ou emitida em outro aparelho */
  function conta(n) { if (O && O.aoNota) try { O.aoNota(n || null); } catch (e) {} }
  var avisoMudou = function (d) { return d ? '<div class="av"><b>A venda foi alterada depois deste cupom.</b> Cupom: R$ ' + brl(d.nota) + ' · venda agora: R$ ' + brl(d.venda) + '. O cupom não muda sozinho. Chame a gerência.</div>' : ''; };
  function vistaNota(n, extra) {
    var hom = n.ambiente !== 'producao', ehPc = !(/iP(hone|ad|od)|Android/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    var aut = new Date(((n.resposta || {}).danfe || {}).dh_recbto || n.criado_em).getTime(), pode30 = Date.now() - aut < 30 * 60e3; /* PR: 30 min da autorização */
    modal('<h2>Cupom fiscal emitido' + (hom ? '<span class="hm">TESTE</span>' : '') + '</h2><p class="sub">OS ' + esc(n.os) + (O.nome ? ' · ' + esc(O.nome) : '') + '</p>' +
      '<div class="ok">✓ NFC-e nº ' + esc(n.numero || '') + ' · série ' + esc(n.serie || '') + '<br><span style="font-weight:600">R$ ' + brl(n.valor) + (n.cpf_cnpj ? ' · CPF ' + esc(fmtCpf(n.cpf_cnpj)) : ' · sem CPF') + '</span></div>' + (extra || '') +
      '<button class="bt p" data-cf="bema">🖨 Imprimir na Bematech</button>' + (ehPc ? '<button class="bt" data-cf="aqui">Imprimir neste computador</button>' : '') +
      (O.tel ? '<button class="bt v" data-cf="zap">💬 Mandar o cupom no WhatsApp do cliente</button>' : '') + (linkCupom(n) ? '<button class="bt" data-cf="link">🔗 Abrir o cupom</button>' : '') +
      (O.podeCancelar && pode30 ? '<button class="bt r" data-cf="cancelar">Cancelar este cupom</button>' : '') + bFechar);
    liga(document.getElementById('cfM'));
  }
  function form(prev, msgErro) {
    var temPix = (O.pags || []).some(function (p) { return /pix/i.test(p.meio || ''); });
    modal('<h2>Emitir cupom fiscal</h2><p class="sub">OS ' + esc(O.os) + (O.nome ? ' · ' + esc(O.nome) : '') + '</p>' +
      (O.total != null ? '<div class="tot"><span>Valor do cupom</span><b>R$ ' + brl(O.total) + '</b></div>' : '') +
      (msgErro ? '<div class="er">' + msgErro + '</div>' : '') +
      '<label for="cfCpf">CPF na nota?</label><input type="text" id="cfCpf" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" value="' + esc(fmtCpf(O.cpf || '')) + '">' +
      '<label class="ck"><input type="checkbox" id="cfSem"' + (O.semCpf ? ' checked' : '') + '> Cliente não quer CPF na nota</label>' +
      '<p class="sub">Pergunte antes: depois de emitido, não dá para colocar o CPF neste cupom.</p>' +
      (temPix ? '<label class="ck"><input type="checkbox" id="cfPix"> O PIX foi pela chave (CNPJ), venda online</label>' : '') +
      (prev && prev.avisos && prev.avisos.length ? '<div class="av"><b>Olhar:</b><ul>' + prev.avisos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<button class="bt p" data-cf="emitir">Emitir cupom</button>' + bFechar);
    var m = document.getElementById('cfM'), cp = document.getElementById('cfCpf'), sem = document.getElementById('cfSem');
    cp.oninput = function () { var v = so(cp.value).slice(0, 11); cp.value = v.length > 9 ? v.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, '$1.$2.$3-$4') : v.length > 6 ? v.replace(/(\d{3})(\d{3})(\d{0,3})/, '$1.$2.$3') : v.length > 3 ? v.replace(/(\d{3})(\d{0,3})/, '$1.$2') : v; if (v) sem.checked = false; };
    sem.onchange = function () { if (sem.checked) cp.value = ''; };
    liga(m);
  }
  async function emitir() {
    var cp = so((document.getElementById('cfCpf') || {}).value), sem = (document.getElementById('cfSem') || {}).checked, pix = !!(document.getElementById('cfPix') || {}).checked;
    if (!sem && !cp) { return form(O.prev, 'Digite o CPF ou marque “Cliente não quer CPF na nota”.'); }
    if (sem && +O.total >= 10000) { return form(O.prev, 'Venda de R$ 10 mil ou mais: o CPF do cliente é obrigatório no cupom.'); }
    if (!sem && !cpfValido(cp)) { return form(O.prev, 'Esse CPF não é válido. Confira os números.'); }
    O.cpf = sem ? '' : cp; O.semCpf = !!sem;
    carregando('Conferindo se a venda já está salva…');
    if (O.antes) { try { var okS = await O.antes(); if (okS === false) return form(O.prev, 'Esta venda ainda não foi salva na nuvem (sem internet?). Confira a internet e tente de novo.'); } catch (e) {} }
    carregando('Enviando para a Sefaz… (até 30 segundos)');
    var j; try { j = await chama({ acao: 'emitir', os: O.os, cpf: O.cpf, pix_chave: pix, quem: O.quem || '' }); } catch (e) { return semResposta(); }
    tratar(j);
  }
  /* a internet caiu depois do envio: o cupom PODE ter saído. Nunca dizer que nada foi emitido; perguntar ao servidor antes. */
  async function semResposta() {
    carregando('A internet falhou. Vendo se o cupom saiu…');
    for (var i = 0; i < 3; i++) { await new Promise(function (r) { setTimeout(r, 1500); });
      try { var s = await chama({ acao: 'status', os: O.os }); if (s && !s.erro) { if (!s.nota || s.nota.status === 'cancelado') return form(O.prev, 'A internet falhou e o cupom não chegou a ser enviado. Pode tentar de novo.'); return tratar({ status: s.nota.status, nota: s.nota }); } } catch (e) {} }
    modal('<h2>Não sei ainda se o cupom saiu</h2><p class="sub">OS ' + esc(O.os) + '</p><div class="av"><b>A internet caiu durante a emissão.</b> O cupom pode ter saído. Quando a internet voltar, toque em Conferir: o sistema mostra o que aconteceu e não faz outro cupom.</div><button class="bt p" data-cf="voltar">Conferir agora</button>' + bFechar);
    liga(document.getElementById('cfM'));
  }
  function tratar(j) {
    if (j.nota) { O.nota = j.nota; conta(j.nota); }
    var st = j.status || (j.nota && j.nota.status);
    if (st === 'autorizado' && !j.ja_existia && O.aoEmitir) try { O.aoEmitir(j.nota); } catch (e) {}
    if (st === 'autorizado') return vistaNota(j.nota, j.ja_existia ? '<div class="av">Este cupom já tinha sido emitido antes. Não foi feito outro.</div>' : '');
    if (st === 'erro_envio' || st === 'enviando' || st === 'processando_autorizacao') return modal('<h2>Cupom na fila</h2><p class="sub">OS ' + esc(O.os) + '</p><div class="av"><b>A Sefaz ou a Focus não responderam agora.</b> O cupom ficou guardado e o sistema tenta de novo sozinho, sem duplicar. Pode entregar os óculos; quando sair, imprima ou mande o link pelo WhatsApp (OS › Cupom fiscal).</div>' +
      '<button class="bt p" data-cf="tentar">Tentar agora</button>' + bFechar), liga(document.getElementById('cfM'));
    if (j.erro === 'problemas') return modal('<h2>Não dá para emitir ainda</h2><p class="sub">OS ' + esc(O.os) + '</p><div class="er"><b>Corrija na OS:</b><ul>' + (j.problemas || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' + bFechar), liga(document.getElementById('cfM'));
    if (j.erro === 'desligado' || j.erro === 'sem_token') return modal('<h2>Cupom fiscal</h2><div class="av">' + esc(j.msg || 'A emissão ainda não foi ligada.') + '</div>' + bFechar), liga(document.getElementById('cfM'));
    if (st === 'erro_autorizacao' || st === 'erro' || st === 'denegado') return form(O.prev, '<b>A Sefaz recusou o cupom.</b><br>' + esc((j.nota && j.nota.mensagem) || j.msg || 'Sem detalhe.') + '<br><small>Nada foi cobrado do cliente. Chame a gerência se não souber corrigir.</small>');
    return form(O.prev, esc(j.msg || 'Não deu certo agora (' + (j.erro || j._http) + '). Tente de novo.'));
  }
  function telaCancelar() {
    modal('<h2>Cancelar o cupom</h2><p class="sub">NFC-e nº ' + esc(O.nota.numero) + ' · OS ' + esc(O.os) + ' · só até 30 minutos depois de emitido</p>' +
      '<label for="cfMot">Motivo (mínimo 15 letras)</label><input type="text" id="cfMot" placeholder="Ex.: cliente desistiu da compra na hora">' +
      '<label>Quem autoriza</label><div style="display:flex;gap:8px"><label class="ck" style="margin:0"><input type="radio" name="cfPor" value="pai" checked> Synnuhê</label><label class="ck" style="margin:0"><input type="radio" name="cfPor" value="mae"> Rubia</label></div>' +
      '<label for="cfPin">PIN da gerência</label><input type="text" id="cfPin" inputmode="numeric" autocomplete="off" maxlength="4" style="-webkit-text-security:disc">' +
      '<div id="cfEr"></div><button class="bt r" data-cf="confCancel">Cancelar o cupom na Sefaz</button><button class="bt" data-cf="voltar">Voltar</button>');
    liga(document.getElementById('cfM'));
  }
  async function confCancelar() {
    var mot = document.getElementById('cfMot').value.trim(), pin = so(document.getElementById('cfPin').value), por = (document.querySelector('#cfM input[name=cfPor]:checked') || {}).value, er = document.getElementById('cfEr');
    if (mot.length < 15) { er.innerHTML = '<div class="er">Escreva o motivo com pelo menos 15 letras.</div>'; return; }
    if (pin.length !== 4) { er.innerHTML = '<div class="er">Digite o PIN de 4 números.</div>'; return; }
    carregando('Cancelando na Sefaz…');
    var j; try { j = await chama({ acao: 'cancelar', os: O.os, motivo: mot, por: por, pin: pin, quem: O.quem || por }); } catch (e) { j = { msg: 'Sem internet.' }; }
    if (j.status === 'cancelado') { O.nota = j.nota; conta(j.nota); return modal('<h2>Cupom cancelado</h2><div class="ok">✓ O cupom nº ' + esc(O.nota.numero) + ' foi cancelado na Sefaz.</div><p class="sub" style="margin-top:10px">Se for refazer a venda, corrija a OS e emita um cupom novo.</p>' + bFechar), liga(document.getElementById('cfM')); }
    telaCancelar(); document.getElementById('cfEr').innerHTML = '<div class="er">' + esc(j.msg || 'Não foi cancelado.') + '</div>';
  }
  async function inicio() {
    carregando('Abrindo…');
    var j; try { j = await chama({ acao: 'status', os: O.os }); } catch (e) { return modal('<h2>Cupom fiscal</h2><div class="er">Sem internet agora. Confira a conexão e tente de novo.</div>' + bFechar), liga(document.getElementById('cfM')); }
    if (j.erro) return tratar(j);
    var n = j.nota; O.nota = n; conta(n);
    if (n && n.status === 'autorizado') return vistaNota(n, avisoMudou(j.venda_mudou));
    if (n && n.status === 'cancelado' && !O.emitirDeNovo) { O.emitirDeNovo = true; }
    if (n && ['erro_envio', 'enviando', 'processando_autorizacao'].indexOf(n.status) >= 0) return tratar({ status: n.status, nota: n });
    if (!j.ativo) return modal('<h2>Cupom fiscal</h2><p class="sub">OS ' + esc(O.os) + '</p><div class="av">A emissão de cupom ainda não foi ligada pela gerência. Por enquanto o cupom continua saindo pelo sistema antigo.</div>' + bFechar), liga(document.getElementById('cfM'));
    var prev = null; try { prev = await chama({ acao: 'previa', os: O.os }); } catch (e) {}
    O.prev = prev;
    if (prev && prev.problemas && prev.problemas.length) return tratar({ erro: 'problemas', problemas: prev.problemas });
    if (prev && prev.erro) return tratar(prev);
    form(prev, n && /erro/.test(n.status) ? '<b>A última tentativa foi recusada:</b> ' + esc(n.mensagem || '') : '');
  }
  /* abrir({os, nome, cpf, tel, total, pags, quem, antes, aoMudar, podeCancelar}) */
  function abrir(op) { O = op || {}; if (!O.os) return; inicio(); }

  window.NaveCupom = { abrir: abrir, fechar: fechar, chama: chama, fila: fila, canvas: canvas, imprimirBematech: imprimirBematech, cpfValido: cpfValido };
})();
