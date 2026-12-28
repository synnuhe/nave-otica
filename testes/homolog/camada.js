/* NAVE TESTE: camada que só existe na cópia de homologação (28/12/2026). Entra antes de todo o código do app e NÃO faz parte do app oficial.
   1) trava: só fala com o banco de teste; 2) sem nota fiscal, IA, WhatsApp, ligação ou e-mail; 3) identificação em toda a tela e no papel; 4) internet ruim de mentira. */
(function () {
  'use strict';
  var C = window.NAVE_TESTE = __CFG__, BANCO = 'https://' + C.ref + '.supabase.co', F = window.fetch.bind(window), L = null, K = 'nave-teste-rede', painel = null, q = 0;
  var MODOS = { ok: 'Normal', lenta: 'Lenta', instavel: 'Instável', perde: 'Resposta se perde', pendura: 'Ligada, sem resposta', cai: 'Sem internet' };
  try { L = window.localStorage; } catch (e) {}
  function modo() { try { var x = JSON.parse(L.getItem(K) || 'null'); if (x && x.ate > Date.now() && MODOS[x.m]) return x.m; } catch (e) {} return 'ok'; } /* volta ao normal sozinha em 15 min */
  function poe(m) { var antes = modo(); try { L.setItem(K, JSON.stringify({ m: m, ate: Date.now() + 9e5 })); } catch (e) {} selo(); if ((m === 'cai') !== (antes === 'cai')) window.dispatchEvent(new Event(m === 'cai' ? 'offline' : 'online')); }
  try { var real = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine'); Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return modo() !== 'cai' && (!real || real.get.call(navigator)); } }); } catch (e) {}
  function json(o, st) { return new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json' } }); }
  function erro(n) { return n ? new DOMException('cancelado', 'AbortError') : new TypeError('Failed to fetch'); }
  function carimba(d) { /* o papel sai marcado: ninguém confunde com venda de verdade */
    return new Promise(function (ok) { var im = new Image(); im.onerror = function () { ok(d); }; im.onload = function () {
      var c = document.createElement('canvas'), h = Math.round(im.width * .16); c.width = im.width; c.height = im.height + (im.height > im.width * 1.3 && im.width > 1000 ? 0 : h * 2); var x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, c.height > im.height ? h : 0);
      [0, c.height - h].forEach(function (y) { x.fillStyle = '#000'; x.fillRect(0, y, c.width, h); x.fillStyle = '#fff'; x.font = 'bold ' + Math.round(h * .42) + 'px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TESTE · SEM VALOR', c.width / 2, y + h / 2); });
      ok(c.toDataURL('image/png')); }; im.src = d; }); }
  window.fetch = async function (u, o) {
    var url = String(u && u.url || u), alvo = new URL(url, location.href), sinal = (o && o.signal) || (u && u.signal);
    if (alvo.origin === location.origin || !/^https?:$/.test(alvo.protocol)) return F(u, o);
    if (alvo.origin !== BANCO) { avisa('Bloqueado no teste: ' + alvo.hostname); throw erro(); }
    if (/^\/functions\/v1\//.test(alvo.pathname)) { avisa(/nfe/.test(alvo.pathname) ? 'Nota fiscal bloqueada no ambiente de teste.' : 'IA desligada no ambiente de teste.'); return json({ erro: 'ambiente_de_teste', msg: 'Bloqueado: este é o ambiente de TESTE.' }, 423); }
    if (/\/rest\/v1\/impressoes$/.test(alvo.pathname) && o && o.method === 'POST' && typeof o.body === 'string') try {
      var b = JSON.parse(o.body), im = b.imagem; if (im) { b.imagem = im.charAt(0) === '[' ? JSON.stringify(await Promise.all(JSON.parse(im).map(carimba))) : await carimba(im); o = Object.assign({}, o, { body: JSON.stringify(b) }); } } catch (e) {}
    var m = modo(); if (m === 'instavel') m = ['ok', 'cai', 'lenta', 'ok', 'perde', 'ok', 'erro'][q++ % 7];
    if (sinal && sinal.aborted) throw erro(1);
    var fim = new Promise(function (_, nao) { if (sinal) sinal.addEventListener('abort', function () { nao(erro(1)); }); }); fim.catch(function () {});
    if (m === 'cai') { await new Promise(function (r) { setTimeout(r, 150); }); throw erro(); }
    if (m === 'pendura') return fim;
    if (m === 'erro') return json({ message: 'servidor ocupado (teste)' }, 503);
    if (m === 'lenta') await Promise.race([fim, new Promise(function (r) { setTimeout(r, 1200); })]);
    var r = await F(u, o); if (m === 'perde') throw erro(); return r; /* o banco recebeu, a resposta sumiu */
  };
  function fora(h) { try { var a = new URL(h, location.href); return a.origin === location.origin || /^(blob|data|about|javascript):$/.test(a.protocol) ? '' : a.href; } catch (e) { return 'x'; } }
  function segura(h) { var zap = /wa\.me|whatsapp/i.test(h), tx = ''; try { tx = new URL(h).searchParams.get('text') || ''; } catch (e) {}
    avisa((zap ? 'WhatsApp NÃO enviado (teste). O texto seria:\n\n' + tx : 'Link externo bloqueado no teste:\n' + h.slice(0, 120)), zap ? 9000 : 4500); }
  var abre = window.open; window.open = function (h) { if (h && fora(h)) { segura(h); return { closed: false, close: function () {}, focus: function () {}, blur: function () {}, postMessage: function () {} }; /* se devolver vazio, o app tenta abrir o link na própria página */ } return abre.apply(window, arguments); };
  var clica = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (fora(this.href || '#')) return segura(this.href); return clica.apply(this, arguments); };
  document.addEventListener('click', function (e) { var a = e.target && e.target.closest && e.target.closest('a[href]'); if (a && fora(a.href)) { e.preventDefault(); e.stopImmediatePropagation(); segura(a.href); } }, true);
  document.addEventListener('submit', function (e) { if (e.target && e.target.action && fora(e.target.action)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* última trava: a página não pode ir para fora nem por endereço direto (navegadores com Navigation API) */
  if (window.navigation) window.navigation.addEventListener('navigate', function (e) { var h = e.destination && e.destination.url; if (h && fora(h) && e.cancelable) { e.preventDefault(); segura(h); } });

  function avisa(t, ms) { if (!document.body) return; var d = document.createElement('div'); d.className = 'nvT-av'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 4500); }
  function selo() { var s = document.getElementById('nvT-selo'); if (s) { var m = modo(); s.textContent = 'TESTE' + (m === 'ok' ? '' : ' · ' + MODOS[m]); s.classList.toggle('on', m !== 'ok'); } }
  function conta() { try { var s = window.NaveNuvem.status(); return (s.pendentes || 0) + ' na fila, ' + (s.recusados || 0) + ' não salvas'; } catch (e) { return 'sem dados'; } }
  function abrePainel() {
    if (painel) { painel.remove(); painel = null; return; }
    painel = document.createElement('div'); painel.id = 'nvT-pn'; painel.innerHTML = '<b>AMBIENTE DE TESTE</b><p>Nada aqui chega à loja, ao cliente ou à Receita.</p><small>Versão ' + C.versao + ' · ' + C.origem + '</small><h4>Internet de mentira</h4><div class="g"></div><h4>Sessão</h4><button data-a="sessao">Vencer a minha sessão agora</button><h4>Situação</h4><p class="s"></p><button data-a="roteiro">Abrir o roteiro do teste</button><button data-a="copia">Copiar para o Claude</button><button data-a="fecha">Fechar</button>';
    Object.keys(MODOS).forEach(function (m) { var b = document.createElement('button'); b.textContent = MODOS[m]; b.dataset.m = m; if (m === modo()) b.className = 'on'; painel.querySelector('.g').appendChild(b); });
    painel.querySelector('.s').textContent = conta(); document.body.appendChild(painel);
    painel.addEventListener('click', async function (e) { var b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      if (b.dataset.m) { poe(b.dataset.m); abrePainel(); avisa('Internet do teste: ' + MODOS[b.dataset.m] + (b.dataset.m === 'ok' ? '' : ' (volta ao normal em 15 min)')); return; }
      if (b.dataset.a === 'roteiro') { location.href = location.pathname.replace(/(gestao\/(painel\/)?)?[^\/]*$/, '') + 'central.html'; return; }
      if (b.dataset.a === 'fecha') return abrePainel();
      if (b.dataset.a === 'copia') { var t = 'NAVE TESTE ' + C.versao + ' (' + C.origem + ') ' + location.pathname + ' · ' + new Date().toLocaleString('pt-BR') + ' · ' + conta() + ' · internet: ' + MODOS[modo()] + ' · ' + navigator.userAgent; try { await navigator.clipboard.writeText(t); avisa('Copiado. Cole na conversa.'); } catch (x) { avisa(t, 12000); } return; }
      if (b.dataset.a === 'sessao') { var N = window.NaveNuvem, h = N && N.cabecalhos ? N.cabecalhos() : {}; if (!h['x-nave-sessao']) return avisa('Entre com o PIN primeiro.');
        try { var k = N.chaveApi(), r = await F(k.url + '/rest/v1/rpc/pin_sair', { method: 'POST', headers: Object.assign({ apikey: k.chave, Authorization: 'Bearer ' + await N.token(), 'Content-Type': 'application/json' }, h), body: '{}' }); avisa(r.ok ? 'Sessão encerrada no servidor. O app ainda não sabe: veja como ele reage.' : 'Não consegui encerrar (' + r.status + ').'); } catch (x) { avisa('Não consegui encerrar agora.'); } } });
  }
  function monta() {
    if (document.getElementById('nvT-selo')) return;
    var st = document.createElement('style'); st.textContent = '#nvT-moldura{position:fixed;inset:0;border:5px solid #D50000;z-index:2147483600;pointer-events:none}' +
      '#nvT-agua{position:fixed;inset:0;z-index:2147483599;pointer-events:none;background:url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="260" height="180"><text x="20" y="110" transform="rotate(-24 130 90)" font-family="Arial" font-weight="900" font-size="46" fill="#D50000" fill-opacity=".09">TESTE</text></svg>') + '")}' +
      '#nvT-selo{position:fixed;left:0;top:50%;transform:translateY(-50%);writing-mode:vertical-rl;z-index:2147483601;background:#D50000;color:#fff;border:0;border-radius:0 10px 10px 0;padding:14px 7px;font:800 13px Arial;letter-spacing:1px;min-width:30px;cursor:pointer}#nvT-selo.on{background:#FFB300;color:#000}' +
      '#nvT-pn{position:fixed;left:12px;top:50%;transform:translateY(-50%);z-index:2147483602;width:min(320px,88vw);max-height:88vh;overflow:auto;background:#fff;color:#111;border:4px solid #D50000;border-radius:16px;padding:16px;font:15px/1.35 Arial}#nvT-pn p{margin:4px 0}#nvT-pn h4{margin:12px 0 6px;font-size:13px;color:#666}#nvT-pn small{color:#666}' +
      '#nvT-pn button{display:block;width:100%;min-height:42px;margin:5px 0;border:1px solid #bbb;border-radius:10px;background:#f4f4f4;color:#111;font:700 14px Arial}#nvT-pn button.on{background:#D50000;color:#fff}' +
      '.nvT-av{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483603;background:#D50000;color:#fff;padding:12px 16px;border-radius:12px;font:700 14px/1.35 Arial;max-width:86vw;white-space:pre-wrap}' +
      '@media print{#nvT-selo,#nvT-pn,.nvT-av{display:none}#nvT-moldura{border:0}#nvT-agua{position:static;height:auto;background:none}#nvT-agua:after{content:"TESTE · SEM VALOR";display:block;font:900 20px Arial;text-align:center;color:#000}}';
    document.head.appendChild(st);
    ['moldura', 'agua'].forEach(function (n) { var d = document.createElement('div'); d.id = 'nvT-' + n; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); });
    if (window.top === window) { var b = document.createElement('button'); b.type = 'button'; b.id = 'nvT-selo'; b.onclick = abrePainel; document.body.appendChild(b); selo(); setInterval(selo, 5000); }
    document.title = 'TESTE · ' + document.title;
    /* se alguma tela limpar a página, a identificação volta */
    new MutationObserver(function () { if (!document.getElementById('nvT-moldura') || (window.top === window && !document.getElementById('nvT-selo'))) { ['nvT-moldura', 'nvT-agua', 'nvT-selo'].forEach(function (i) { var e = document.getElementById(i); if (e) e.remove(); }); monta(); } }).observe(document.body, { childList: true });
  }
  document.body ? monta() : document.addEventListener('DOMContentLoaded', monta);
})();
