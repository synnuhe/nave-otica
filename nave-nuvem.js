/* NAVE NUVEM — liga o NAVE ÓTICA ao banco Supabase "nave-otica".
   - Funciona sem internet: tudo vai para uma fila no aparelho e sobe quando a internet volta.
   - Nada é apagado: o banco guarda histórico de cada mudança.
   - Login da loja: uma vez por aparelho (e-mail + senha da loja). A senha não fica salva, só a sessão.
   Uso no app:
     NaveNuvem.iniciar({ aoMudar(tipo, chave, dados) {...} })
     NaveNuvem.salvarOS(os, dados, quem)        // grava/atualiza uma OS
     NaveNuvem.salvarEstado(chave, dados, quem) // fila, configurações, prazos...
     NaveNuvem.evento(acao, os, detalhes, quem) // auditoria (quem fez o quê)
     await NaveNuvem.proximaOS('JU')            // número único de OS, mesmo offline (reserva)
     NaveNuvem.status()                          // {online, pendentes, ultimaSinc, logado}
*/
(function () {
  'use strict';
  var URL_SB = 'https://ypysfxtfwxjsnwfktivj.supabase.co';
  var CHAVE = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11';
  var K_SESSAO = 'nave-nuvem-sessao', K_FILA = 'nave-nuvem-fila', K_SINC = 'nave-nuvem-sinc',
      K_RESERVA = 'nave-nuvem-reserva', K_APARELHO = 'nave-nuvem-aparelho';
  var RESERVA_MIN = 1, INTERVALO = 5000;

  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var aparelho = ler(K_APARELHO, null);
  if (!aparelho) { aparelho = 'ap-' + Math.random().toString(36).slice(2, 8); gravar(K_APARELHO, aparelho); }

  var S = { sessao: ler(K_SESSAO, null), fila: ler(K_FILA, []), sinc: ler(K_SINC, { registros: null, estado: null }),
            reserva: ler(K_RESERVA, {}), enviando: false, online: navigator.onLine !== false, aoMudar: null, ouvintes: [] };

  function avisar() { var st = status(); S.ouvintes.forEach(function (f) { try { f(st); } catch (e) {} }); }
  function status() { return { pronto: !!S.pronto, online: S.online, pendentes: S.fila.length, ultimaSinc: S.sinc.registros, logado: !!S.sessao, aparelho: aparelho }; }

  /* ---------- Autenticação ---------- */
  async function auth(caminho, corpo) {
    var r = await fetch(URL_SB + '/auth/v1/' + caminho, { method: 'POST',
      headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    var j = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(j.error_description || j.msg || ('erro ' + r.status));
    return j;
  }
  function guardarSessao(j) {
    S.sessao = { access: j.access_token, refresh: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000, email: j.user && j.user.email };
    gravar(K_SESSAO, S.sessao);
  }
  async function entrar(email, senha) { guardarSessao(await auth('token?grant_type=password', { email: email, password: senha })); avisar(); sincronizar(); }
  async function token() {
    if (!S.sessao) throw new Error('sem login');
    if (Date.now() > S.sessao.expira - 60000) {
      try { guardarSessao(await auth('token?grant_type=refresh_token', { refresh_token: S.sessao.refresh })); }
      catch (e) { if (/invalid|expired|not found/i.test(e.message)) { S.sessao = null; localStorage.removeItem(K_SESSAO); mostrarLogin(); } throw e; }
    }
    return S.sessao.access;
  }
  function sair() { S.sessao = null; localStorage.removeItem(K_SESSAO); avisar(); mostrarLogin(); }

  /* ---------- REST ---------- */
  async function rest(metodo, caminho, corpo, extra) {
    var h = { apikey: CHAVE, Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' };
    for (var k in (extra || {})) h[k] = extra[k];
    var r = await fetch(URL_SB + '/rest/v1/' + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
    if (r.status === 401) { S.sessao && (S.sessao.expira = 0); throw new Error('401'); }
    if (!r.ok) { var t = await r.text(); var e = new Error('erro ' + r.status + ' ' + t); e.status = r.status; throw e; }
    var txt = await r.text(); return txt ? JSON.parse(txt) : null;
  }

  /* ---------- Fila de envio (offline primeiro) ---------- */
  function enfileirar(item) {
    // Para OS e estado, só a última versão importa: substitui a pendente da mesma chave.
    if (item.t !== 'evento') S.fila = S.fila.filter(function (x) { return !(x.t === item.t && x.k === item.k); });
    S.fila.push(item); gravar(K_FILA, S.fila); avisar(); enviar();
  }
  function salvarOS(os, dados, quem) { enfileirar({ t: 'os', k: os, d: dados, q: quem || null, em: Date.now() }); }
  function salvarEstado(chave, dados, quem) { enfileirar({ t: 'estado', k: chave, d: dados, q: quem || null, em: Date.now() }); }
  function evento(acao, os, detalhes, quem) { enfileirar({ t: 'evento', k: acao, os: os || null, d: detalhes || null, q: quem || null, em: Date.now() }); }

  async function enviar() {
    if (S.enviando || !S.sessao || !S.fila.length) return;
    S.enviando = true;
    try {
      while (S.fila.length) {
        var it = S.fila[0];
        if (it.t === 'os') await rest('POST', 'registros?on_conflict=os', { os: it.k, dados: it.d, atualizado_por: it.q, aparelho: aparelho }, { Prefer: 'resolution=merge-duplicates,return=minimal' });
        else if (it.t === 'estado') await rest('POST', 'estado?on_conflict=chave', { chave: it.k, dados: it.d, atualizado_por: it.q }, { Prefer: 'resolution=merge-duplicates,return=minimal' });
        else await rest('POST', 'eventos', { acao: it.k, os: it.os, detalhes: it.d, quem: it.q, aparelho: aparelho, em: new Date(it.em).toISOString() }, { Prefer: 'return=minimal' });
        S.fila.shift(); gravar(K_FILA, S.fila);
      }
      S.online = true;
    } catch (e) {
      S.online = !(e instanceof TypeError); // TypeError = sem rede
      if (e.status && e.status >= 400 && e.status < 500 && e.status !== 401) { // dado recusado: guarda à parte, não trava a fila
        var rec = ler('nave-nuvem-recusados', []); rec.push({ item: S.fila.shift(), erro: String(e.message).slice(0, 300) });
        gravar('nave-nuvem-recusados', rec); gravar(K_FILA, S.fila);
      }
    } finally { S.enviando = false; avisar(); }
  }

  /* ---------- Receber mudanças dos outros aparelhos ---------- */
  async function puxar(tabela, chaveCol) {
    var desde = S.sinc[tabela];
    var q = tabela + '?select=*&order=atualizado_em.asc&limit=500' + (desde ? '&atualizado_em=gt.' + encodeURIComponent(desde) : '');
    var linhas = await rest('GET', q);
    linhas.forEach(function (l) {
      var pendente = S.fila.some(function (x) { return x.k === l[chaveCol] && x.t === (tabela === 'registros' ? 'os' : 'estado'); });
      if (!pendente && S.aoMudar) { try { S.aoMudar(tabela === 'registros' ? 'os' : 'estado', l[chaveCol], l.dados, l); } catch (e) { console.error(e); } }
      S.sinc[tabela] = l.atualizado_em;
    });
    gravar(K_SINC, S.sinc);
    return linhas.length;
  }
  async function sincronizar() {
    if (!S.sessao) return;
    try { await enviar(); var n = await puxar('registros', 'os'); await puxar('estado', 'chave'); if (n === 500) setTimeout(sincronizar, 50);
      await completarReservas(); S.online = true; if (!S.pronto) { S.pronto = true; avisar(); } }
    catch (e) { S.online = !(e instanceof TypeError); }
    avisar();
  }

  /* ---------- Números de OS únicos (com reserva para quando cair a internet) ---------- */
  async function pedirNumero(prefixo) { return await rest('POST', 'rpc/proxima_os', { p_prefixo: prefixo }); }
  async function completarReservas() {
    for (var p in S.reserva) { while (S.reserva[p].length < RESERVA_MIN) { S.reserva[p].push(await pedirNumero(p)); gravar(K_RESERVA, S.reserva); } }
  }
  function reservar(prefixos) { prefixos.forEach(function (p) { S.reserva[p] = S.reserva[p] || []; }); gravar(K_RESERVA, S.reserva); if (S.sessao) completarReservas().catch(function () {}); }
  // Versão imediata (sem esperar a internet): usa um número já reservado no banco; null se não houver.
  function proximaOSReservada(prefixo) {
    var l = S.reserva[prefixo] || (S.reserva[prefixo] = []);
    var n = l.length ? l.shift() : null; gravar(K_RESERVA, S.reserva);
    if (S.sessao) completarReservas().catch(function () {});
    return n;
  }
  async function proximaOS(prefixo) {
    S.reserva[prefixo] = S.reserva[prefixo] || [];
    var n;
    if (S.reserva[prefixo].length) n = S.reserva[prefixo].shift();
    else n = await pedirNumero(prefixo); // sem reserva e sem internet: lança erro (o app avisa)
    gravar(K_RESERVA, S.reserva);
    completarReservas().catch(function () {});
    return n;
  }

  /* ---------- Tela de login da loja (uma vez por aparelho) ---------- */
  function mostrarLogin() {
    if (document.getElementById('nave-login')) return;
    var d = document.createElement('div'); d.id = 'nave-login';
    d.innerHTML = '<style>#nave-login{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 30%,#0a1a3a,#000 70%);font-family:Inter,-apple-system,sans-serif}' +
      '#nave-login form{width:min(340px,86vw);padding:28px;border-radius:22px;background:rgba(20,40,90,.35);border:1px solid rgba(80,160,255,.5);box-shadow:0 0 40px rgba(40,140,255,.35),inset 0 0 30px rgba(40,140,255,.12);backdrop-filter:blur(14px);color:#dff}' +
      '#nave-login h1{margin:0 0 4px;font:700 30px "Space Grotesk",sans-serif;letter-spacing:6px;text-align:center;color:#8fd0ff;text-shadow:0 0 18px #2b8cff}' +
      '#nave-login p{margin:0 0 18px;text-align:center;font-size:13px;opacity:.75}' +
      '#nave-login input{width:100%;box-sizing:border-box;margin:6px 0;padding:13px 14px;border-radius:12px;border:1px solid rgba(90,170,255,.55);background:rgba(0,10,30,.6);color:#fff;font-size:16px}' +
      '#nave-login button{width:100%;margin-top:12px;padding:14px;border:0;border-radius:12px;background:linear-gradient(90deg,#1c6dff,#29c4ff);color:#fff;font-weight:700;font-size:16px;box-shadow:0 0 20px rgba(40,160,255,.6)}' +
      '#nave-login .erro{color:#ff8a8a;min-height:18px;font-size:13px;text-align:center;margin-top:8px}</style>' +
      '<form><h1>NAVE</h1><p>Login da loja · só na primeira vez neste aparelho</p>' +
      '<input type=email name=e placeholder="E-mail da loja" autocomplete=username required>' +
      '<input type=password name=s placeholder="Senha da loja" autocomplete=current-password required>' +
      '<button>Entrar</button><div class=erro></div></form>';
    document.body.appendChild(d);
    d.querySelector('form').onsubmit = async function (ev) {
      ev.preventDefault(); var f = ev.target, b = f.querySelector('button'), er = f.querySelector('.erro');
      b.disabled = true; b.textContent = 'Entrando…'; er.textContent = '';
      try { await entrar(f.e.value.trim(), f.s.value); d.remove(); }
      catch (e) { er.textContent = /fetch|network/i.test(e.message) ? 'Sem internet. O primeiro login precisa de internet.' : 'E-mail ou senha incorretos.'; b.disabled = false; b.textContent = 'Entrar'; }
    };
  }

  /* ---------- Selo de status (nuvem) ---------- */
  function selo() {
    var s = document.createElement('div'); s.id = 'nave-nuvem-selo';
    s.style.cssText = 'position:fixed;right:10px;top:calc(8px + env(safe-area-inset-top,0px));z-index:9999;padding:4px 10px;border-radius:999px;font:600 11px Inter,sans-serif;pointer-events:none;backdrop-filter:blur(8px)';
    document.body.appendChild(s);
    S.ouvintes.push(function (st) {
      var ok = st.online && !st.pendentes;
      s.textContent = !st.logado ? '' : ok ? '☁ salvo' : st.online ? '☁ enviando ' + st.pendentes : '⚠ sem internet · ' + st.pendentes + ' na fila';
      s.style.display = st.logado ? '' : 'none';
      s.style.background = ok ? 'rgba(20,90,60,.55)' : st.online ? 'rgba(20,60,120,.6)' : 'rgba(120,60,0,.7)';
      s.style.color = '#fff';
    });
  }

  function iniciar(op) {
    op = op || {}; S.aoMudar = op.aoMudar || null;
    var vai = function () {
      selo(); avisar();
      if (!S.sessao) mostrarLogin(); else sincronizar();
      setInterval(function () { if (document.visibilityState !== 'hidden') sincronizar(); }, op.intervalo || INTERVALO);
      addEventListener('online', function () { S.online = true; sincronizar(); });
      addEventListener('offline', function () { S.online = false; avisar(); });
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sincronizar(); });
    };
    document.body ? vai() : addEventListener('DOMContentLoaded', vai);

  // Atualização automática: ao voltar para a tela (e a cada 2 min) vê se saiu versão nova e recarrega — sem interromper ligação/IA/digitação.
  (function () {
    if (!window.NAVE_VERSAO || location.protocol !== 'https:') return;
    var ocupado = function () {
      try { if (typeof VZ !== 'undefined' && VZ.modo) return true; } catch (e) {}
      try { if (typeof IA !== 'undefined' && IA.fila) return true; } catch (e) {} // IA respondendo: espera
      try { if (window.naveOcupado && window.naveOcupado()) return true; } catch (e) {} /* no meio de venda/OS/folha: só atualiza depois */
      var a = document.activeElement; return !!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.value);
    };
    var vendo = false;
    var ve = function () {
      if (vendo || document.hidden) return; vendo = true;
      fetch('versao.txt?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (v) {
        v = (v || '').trim(); vendo = false;
        if (!v || v === window.NAVE_VERSAO) return;
        if (ocupado()) { setTimeout(ve, 20000); return; }
        try { if (sessionStorage.getItem('nave-recarregou') === v) return; sessionStorage.setItem('nave-recarregou', v); } catch (e) {}
        location.reload();
      }).catch(function () { vendo = false; });
    };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) ve(); });
    window.addEventListener('pageshow', ve); window.addEventListener('focus', ve);
    setInterval(ve, 120000); setTimeout(ve, 3000);
  })();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/claude|anthropic/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  /* ---------- Impressora térmica da loja: fila no banco, o computador da loja imprime ---------- */
  async function imprimirTermica(dados) { return imprimirNaLoja('termica', dados); }
  async function imprimirNaLoja(impressora, dados) {
    var linha = await rest('POST', 'impressoes', { impressora: impressora, tipo: dados.tipo || 'via-cliente', os: dados.os || null, por: dados.por || null,
      aparelho: aparelho, imagem: dados.imagem, altura_mm: dados.altura_mm || null }, { Prefer: 'return=representation' });
    return linha && linha[0];
  }
  async function situacaoImpressao(id) { var l = await rest('GET', 'impressoes?select=id,status,impresso_em,erro&id=eq.' + id); return l && l[0]; }
  async function ultimaEstacao(impressora) { var l = await rest('GET', 'estacoes_impressao?select=visto_em,computador&impressora=eq.' + (impressora || 'termica')); return l && l[0]; }
  function chaveApi() { return { url: URL_SB, chave: CHAVE }; }

  window.NaveNuvem = { iniciar: iniciar, salvarOS: salvarOS, salvarEstado: salvarEstado, evento: evento, proximaOS: proximaOS, proximaOSReservada: proximaOSReservada, reservar: reservar,
    sincronizar: sincronizar, repuxar: function () { S.sinc = { registros: null, estado: null }; gravar(K_SINC, S.sinc); sincronizar(); }, status: status, aoStatus: function (f) { S.ouvintes.push(f); f(status()); }, sair: sair, entrar: entrar, api: rest, imprimirTermica: imprimirTermica, imprimirNaLoja: imprimirNaLoja, situacaoImpressao: situacaoImpressao, ultimaEstacao: ultimaEstacao, chaveApi: chaveApi, token: token, _S: S };
})();
