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
      K_RESERVA = 'nave-nuvem-reserva', K_APARELHO = 'nave-nuvem-aparelho', K_FILA_EM = 'nave-nuvem-fila-em', K_RECUSADOS = 'nave-nuvem-recusados';
  var RESERVA_MIN = 1, INTERVALO = 5000;

  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var aparelho = ler(K_APARELHO, null);
  if (!aparelho) { aparelho = 'ap-' + Math.random().toString(36).slice(2, 8); gravar(K_APARELHO, aparelho); }

  var S = { sessao: ler(K_SESSAO, null), fila: ler(K_FILA, []), sinc: ler(K_SINC, { registros: null, estado: null }),
            reserva: ler(K_RESERVA, {}), enviando: false, online: navigator.onLine !== false, aoMudar: null, ouvintes: [],
            filaEm: +(localStorage.getItem(K_FILA_EM) || 0), filaPronta: false, novos: [], erroFila: false, recusados: ler(K_RECUSADOS, []) };

  /* Fase 2 da auditoria (21/12/2026): sessão individual dada pelo SERVIDOR depois do PIN (pin_entrar). O token vai no
     cabeçalho x-nave-sessao; o banco decide o que cada pessoa pode fazer. Na Gestão fica só na aba (sessionStorage).
     Enquanto o banco não tiver a migração nova, nada disso é usado (o app funciona como antes). */
  var NA_GESTAO = /\/gestao(\/|$)/.test(location.pathname || ''), K_PIN = NA_GESTAO ? 'nave-sessao-pin-gestao' : 'nave-sessao-pin',
      K_V2 = 'nave-servidor-v2', K_VERSOES = 'nave-nuvem-versoes';
  var ARM_PIN = (function () { try { return NA_GESTAO ? sessionStorage : localStorage; } catch (e) { return null; } })();
  function lerPin() { try { var v = ARM_PIN && ARM_PIN.getItem(K_PIN); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function gravarPin() { try { if (!ARM_PIN) return; if (S.pinSess) ARM_PIN.setItem(K_PIN, JSON.stringify(S.pinSess)); else ARM_PIN.removeItem(K_PIN); } catch (e) {} }
  S.pinSess = lerPin(); S.v2 = localStorage.getItem(K_V2) === '1'; S.semCab = false;
  S.versoes = ler(K_VERSOES, null); S.versoesProntas = !!(S.versoes && S.versoes.__prontas); if (!S.versoes) S.versoes = {};
  S.temVersao = !!S.versoes.__temVersao;
  /* VEN-001 (21/12/2026): app fechado no meio da releitura → recomeça a releitura (antes ficava pela metade para sempre) */
  S.reler = S.temVersao && !S.versoesProntas;
  function gravarVersoes() { gravar(K_VERSOES, S.versoes); }
  function sessaoValida() { return !!(S.pinSess && S.pinSess.token && Date.parse(S.pinSess.expira_em) > Date.now()); }
  function cabecalhos() {
    if (!S.v2 || S.semCab) return {};
    var h = { 'x-nave-aparelho': aparelho }; if (sessaoValida()) h['x-nave-sessao'] = S.pinSess.token; return h;
  }

  /* 18/12/2026: a fila de envio e as vendas recusadas ficam no IndexedDB do aparelho (cabe muito mais que o localStorage).
     O localStorage guarda uma cópia só se couber; se nenhum dos dois conseguir gravar, o selo fica vermelho. */
  var IDB = null;
  function idbAbre() {
    if (!IDB) IDB = new Promise(function (ok, er) {
      try { var q = indexedDB.open('nave-nuvem', 1); q.onupgradeneeded = function () { q.result.createObjectStore('kv'); };
        q.onsuccess = function () { ok(q.result); }; q.onerror = function () { er(q.error); }; } catch (e) { er(e); } });
    return IDB;
  }
  function idbPut(k, v) { return idbAbre().then(function (db) { return new Promise(function (ok, er) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k);
    t.oncomplete = function () { ok(); }; t.onerror = function () { er(t.error); }; t.onabort = function () { er(t.error); }; }); }); }
  function idbGet(k) { return idbAbre().then(function (db) { return new Promise(function (ok, er) { var q = db.transaction('kv').objectStore('kv').get(k);
    q.onsuccess = function () { ok(q.result); }; q.onerror = function () { er(q.error); }; }); }); }
  function gravarFila() {
    S.filaEm = Date.now(); var pacote = { em: S.filaEm, fila: S.fila.slice() }, lsOk = true;
    try { localStorage.setItem(K_FILA, JSON.stringify(pacote.fila)); localStorage.setItem(K_FILA_EM, String(pacote.em)); }
    catch (e) { lsOk = false; try { localStorage.removeItem(K_FILA); localStorage.removeItem(K_FILA_EM); } catch (e2) {} } /* sem cópia aqui: ao abrir, vale a do IndexedDB */
    if (lsOk && S.erroFila) { S.erroFila = false; avisar(); }
    idbPut('fila', pacote).then(function () { if (S.erroFila) { S.erroFila = false; avisar(); } })
      .catch(function () { if (!lsOk) { S.erroFila = true; avisar(); } });
  }
  function gravarRecusados() {
    try { localStorage.setItem(K_RECUSADOS, JSON.stringify(S.recusados)); } catch (e) { try { localStorage.removeItem(K_RECUSADOS); } catch (e2) {} }
    idbPut('recusados', S.recusados.slice()).catch(function () {});
  }
  /* ao abrir: a fila mais nova (IndexedDB ou localStorage) vale; o que entrou na fila antes de terminar de ler é somado por cima */
  idbAbre().then(function () { return Promise.all([idbGet('fila'), idbGet('recusados')]); }).then(function (r) {
    var p = r[0], rec = r[1];
    if (p && Array.isArray(p.fila) && (p.em > S.filaEm || localStorage.getItem(K_FILA) == null)) {
      var novos = S.novos; S.fila = p.fila;
      novos.forEach(function (it) { if (it.t !== 'evento') S.fila = S.fila.filter(function (x) { return !(x.t === it.t && x.k === it.k); }); S.fila.push(it); });
    }
    if (Array.isArray(rec)) { var vistos = {}; S.recusados.concat(rec).forEach(function (x) { var c = x && x.item ? x.item.t + '|' + x.item.k + '|' + x.item.em : JSON.stringify(x); vistos[c] = x; });
      S.recusados = Object.keys(vistos).map(function (c) { return vistos[c]; }); }
  }).catch(function () {}).then(function () { S.filaPronta = true; S.novos = []; gravarFila(); gravarRecusados(); avisar();
    /* consolidação 21/12/2026: cada abertura registra a versão (build) carregada neste aparelho — é assim que se confere, no banco,
       que todos os aparelhos já rodam a versão nova antes da migração (não basta não ver chamadas antigas) */
    try { if (typeof window !== 'undefined' && window.NAVE_VERSAO) evento('app_versao', null, { versao: String(window.NAVE_VERSAO), onde: NA_GESTAO ? 'gestao' : 'app' }, null); } catch (e) {}
    enviar(); });

  function avisar() { var st = status(); S.ouvintes.forEach(function (f) { try { f(st); } catch (e) {} }); }
  function status() { return { pronto: !!S.pronto, online: S.online, pendentes: S.fila.length, ultimaSinc: S.sinc.registros, logado: !!S.sessao, aparelho: aparelho,
    recusados: S.recusados.length, erroFila: S.erroFila }; }

  /* ---------- Autenticação ---------- */
  async function auth(caminho, corpo) {
    var r = await pede(URL_SB + '/auth/v1/' + caminho, { method: 'POST',
      headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }, 15000);
    var j = {}; try { j = JSON.parse(r.texto) || {}; } catch (e) {}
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
      /* uma renovação por vez: vários pedidos juntos na reconexão usam a mesma */
      try { await (S.renovando = S.renovando || auth('token?grant_type=refresh_token', { refresh_token: S.sessao.refresh }).then(guardarSessao).finally(function () { S.renovando = null; })); }
      catch (e) { if (/invalid|expired|not found/i.test(e.message)) { S.sessao = null; localStorage.removeItem(K_SESSAO); mostrarLogin(); } throw e; }
    }
    return S.sessao.access;
  }
  function sair() { S.sessao = null; localStorage.removeItem(K_SESSAO); avisar(); mostrarLogin(); }

  /* ---------- Limite de espera e reconexão (23/12/2026, investigação de regressão) ----------
     Rede que aceita o pedido e nunca responde vale como falta de internet (TypeError com .tempo). Antes o app esperava para sempre:
     o PIN ficava em "Conferindo…" e a fila de vendas só voltava a andar recarregando.
     Leitura e fila de envio: o limite dobra a cada estouro seguido (25 s até 120 s), para a rede lenta conseguir terminar.
     Gravações fora da fila (caixa, metas, cadastro…) seguem SEM limite, como antes: repetir uma delas sem saber se valeu poderia duplicar. */
  var ESPERA_MIN = 25000, ESPERA_MAX = 120000, espera = ESPERA_MIN, abertos = [];
  var LEITURAS = /^rpc\/(ges_(dia|mes|sede|painel|vendas|corrida|financeiro|atividade|estoque|clientes_lista|comissoes|comissoes_detalhe|litzcam_mes)|minhas_metas|caixa_ver|caixa_esperado|ss_acessorios|ges_os_(resumo|lista|dia|eventos|notas)|os_historico|os_vendido|ss_busca_clientes|ss_busca_produtos)$/;
  function limiteDe(metodo, caminho, fila) {
    var c = caminho.split('?')[0];
    if (/^rpc\/(pin_entrar|pin_conferir|pin_sair|sessao_quem)$/.test(c)) return 6000;
    if (c === 'rpc/proxima_os') return 15000;
    if (fila) return espera;
    return metodo === 'GET' || LEITURAS.test(c) ? 60000 : 0;
  }
  async function pede(url, op, ms, fila) { /* devolve {status, ok, texto}; o limite vale até o fim do corpo da resposta */
    if (!ms || typeof AbortController === 'undefined') { var r0 = await fetch(url, op); return { status: r0.status, ok: r0.ok, texto: await r0.text() }; }
    var c = new AbortController(), eu = { c: c, em: Date.now(), fila: !!fila }, estourou = false, t = setTimeout(function () { estourou = true; c.abort(); }, ms);
    abertos.push(eu);
    try {
      var r = await fetch(url, Object.assign({}, op, { signal: c.signal })), x = await r.text();
      if (fila) espera = ESPERA_MIN;
      return { status: r.status, ok: r.ok, texto: x };
    } catch (e) {
      if (!c.signal.aborted) throw e;
      if (estourou && fila) espera = Math.min(ESPERA_MAX, espera * 2);
      var z = new TypeError('tempo esgotado'); z.tempo = true; throw z;
    } finally { clearTimeout(t); abertos.splice(abertos.indexOf(eu), 1); }
  }
  /* voltou a internet ou a tela: larga os pedidos da sincronização que ficaram pendurados e tenta de novo na hora */
  function reconecta() {
    abertos.slice().forEach(function (a) { if (a.fila && Date.now() - a.em > 4000) a.c.abort(); });
    espera = ESPERA_MIN; sincronizar();
  }

  /* ---------- REST ---------- */
  async function rest(metodo, caminho, corpo, extra, fila) {
    var h = { apikey: CHAVE, Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' }, cb = cabecalhos();
    for (var c in cb) h[c] = cb[c];
    for (var k in (extra || {})) h[k] = extra[k];
    var r = await pede(URL_SB + '/rest/v1/' + caminho, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined }, limiteDe(metodo, caminho, fila), fila);
    if (r.status === 401) { S.sessao && (S.sessao.expira = 0); throw new Error('401'); }
    if (!r.ok) { var t = r.texto; var e = new Error('erro ' + r.status + ' ' + t); e.status = r.status; try { e.corpo = JSON.parse(t); } catch (x) {} throw e; }
    return r.texto ? JSON.parse(r.texto) : null;
  }

  /* lê TODAS as linhas de uma consulta, em páginas (o servidor corta cada resposta em 1.000). Só para listas de pendências; a ordem precisa terminar numa chave única */
  async function apiTudo(caminho) {
    var L = [], p; do { p = await rest('GET', caminho + '&limit=1000&offset=' + L.length); if (Array.isArray(p)) L = L.concat(p); } while (Array.isArray(p) && p.length >= 1000 && L.length < 50000);
    return L;
  }

  /* ---------- Fila de envio (offline primeiro) ---------- */
  function enfileirar(item) {
    // Para OS e estado, só a última versão importa: substitui a pendente da mesma chave.
    if (item.t !== 'evento') S.fila = S.fila.filter(function (x) { return !(x.t === item.t && x.k === item.k); });
    S.fila.push(item); if (!S.filaPronta) S.novos.push(item); gravarFila(); avisar(); enviar();
  }
  function salvarOS(os, dados, quem) { enfileirar({ t: 'os', k: os, d: dados, q: quem || null, em: Date.now() }); }
  function salvarEstado(chave, dados, quem) { enfileirar({ t: 'estado', k: chave, d: dados, q: quem || null, em: Date.now() }); }
  function evento(acao, os, detalhes, quem) { enfileirar({ t: 'evento', k: acao, os: os || null, d: detalhes || null, q: quem || null, em: Date.now() }); }

  function versaoBase(it) {
    if (!S.temVersao) return null;                    /* banco ainda sem controle de versão: grava como antes */
    if (S.versoes[it.k] != null) return S.versoes[it.k];
    return S.versoesProntas && !it.forcar ? 0 : null;  /* número que o banco nunca mostrou a este aparelho = OS nova */
  }
  /* Resposta perdida (23/12/2026): a venda chegou ao banco, mas a resposta não voltou. A nova tentativa ia com a versão antiga e o banco a recusava
     como "outro aparelho mudou" (conflito falso). Agora cada envio deixa anotado, no aparelho, de que versão partiu e o resumo do que mandou.
     No 409, o app procura no histórico do banco a versão seguinte: se foi este aparelho, com o mesmo conteúdo, a gravação já valeu. */
  var K_TENT = 'nave-nuvem-tentativas'; S.tent = ler(K_TENT, {}) || {};
  function ordena(v) { /* foto inteira e código da mesma foto contam como iguais: o banco guarda a foto, o aparelho manda o código */
    if (typeof v === 'string' && v.length > 2000 && v.slice(0, 10) === 'data:image') return 'foto:' + v.length; if (typeof v === 'string' && /^idb:h[0-9a-f]{32}_\d+$/.test(v)) return 'foto:' + v.split('_')[1];
    if (Array.isArray(v)) return v.map(ordena); if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = ordena(v[k]); }); return o; } return v; }
  function resumo(d) { /* o banco (jsonb) reordena as chaves: o resumo não pode depender da ordem */
    var s = JSON.stringify(ordena(JSON.parse(JSON.stringify(d === undefined ? null : d)))), a = 0xdeadbeef, b = 0x41c6ce57;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    return s.length + ':' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  /* cada tentativa sem resposta: [versão de que partiu (null = mandou sem conferir versão), resumo do conteúdo] */
  function anotaTentativa(os, vb, h) { var t = S.tent[os] || []; if (!t.some(function (x) { return x[0] === vb && x[1] === h; })) t = t.concat([[vb, h]]).slice(-12); S.tent[os] = t; gravar(K_TENT, S.tent); }
  function esqueceTentativa(os) { if (S.tent[os]) { delete S.tent[os]; gravar(K_TENT, S.tent); } }
  /* devolve null (conflito de verdade) ou {v, igual}: v = versão que este aparelho gravou; igual = o que está na fila é exatamente aquilo */
  async function jaGravada(it) {
    var t = S.tent[it.k]; if (!t) return null;
    var livre = t.some(function (x) { return x[0] === null; }), vs = t.map(function (x) { return x[0] + 1; }).filter(function (v, i, l) { return l.indexOf(v) === i; });
    var L = await rest('GET', 'registros_hist?select=versao,dados,aparelho&os=eq.' + encodeURIComponent(it.k) + (livre ? '' : '&versao=in.(' + vs.join(',') + ')') + '&order=id.desc&limit=20', undefined, undefined, true), m = null;
    (L || []).forEach(function (l) { if (l.aparelho !== aparelho) return; var h = resumo(l.dados);
      if (t.some(function (x) { return x[1] === h && (x[0] === null || x[0] + 1 === l.versao); }) && (!m || l.versao > m.v)) m = { v: l.versao, igual: h === resumo(it.d) }; });
    if (m) return m;
    return null;
  }
  /* tira da fila o item que terminou. Antes tirava "o primeiro": se a mesma venda fosse editada durante o envio, o primeiro já era OUTRA venda, que sumia da fila sem ir ao banco */
  function tiraDaFila(it) { var i = S.fila.indexOf(it); if (i >= 0) S.fila.splice(i, 1); gravarFila(); return i >= 0; }
  async function enviar() {
    if (S.enviando || !S.filaPronta || !S.sessao || !S.fila.length) return;
    S.enviando = true; var it = null;
    try {
      /* VEN-001 (21/12/2026): antes de mandar OS, o aparelho que ainda não sabe se o banco confere versão pergunta (consulta vazia, limit=0).
         Sem isso, a 1ª gravação depois da migração (ex.: OS editada sem internet) ia sem conferir a versão. Banco antigo: 400, segue como antes. */
      if (!S.temVersao && S.fila.some(function (x) { return x.t === 'os'; })) {
        try { await rest('GET', 'registros?select=os,versao_base&limit=0', undefined, undefined, true);
          S.temVersao = S.versoes.__temVersao = true; S.versoesProntas = false; S.reler = true; if (S.sinc.registros) S.versoes.__antigo = true; gravarVersoes(); setTimeout(sincronizar, 0);
        } catch (e) { if (e.status !== 400) { it = null; throw e; } } /* só o 400 quer dizer "banco antigo"; erro passageiro do servidor não pode liberar gravação sem conferir a versão */
      }
      while (S.fila.length) {
        it = S.fila[0];
        if (it.t === 'os') {
          /* VEN-001 (21/12/2026): aparelho que já tinha OS guardadas antes da migração (__antigo): enquanto relê o banco, uma OS de
             versão ainda desconhecida espera na fila (sem internet ela já esperaria). Antes ia sem conferir a versão e podia sobrescrever
             em silêncio a edição de outro aparelho. Aparelho novo não espera: tudo o que ele tem veio do banco, com a versão. */
          if (S.temVersao && !S.versoesProntas && S.versoes.__antigo && S.versoes[it.k] == null && !it.forcar) break;
          /* versão da OS que este aparelho viu (0 = OS nova). O banco recusa (409) se outro aparelho mudou a OS antes: nada é sobrescrito em silêncio.
             it.forcar = a funcionária viu o aviso de conflito e mandou gravar por cima da versão atual (o histórico guarda as duas). */
          var corpo = { os: it.k, dados: it.d, atualizado_por: it.q, aparelho: aparelho }, vb = versaoBase(it);
          if (vb !== null) corpo.versao_base = vb;
          anotaTentativa(it.k, vb, resumo(it.d));
          var resp = await rest('POST', 'registros?on_conflict=os' + (S.temVersao ? '&select=versao' : ''), corpo, { Prefer: 'resolution=merge-duplicates,return=' + (S.temVersao ? 'representation' : 'minimal') }, true);
          esqueceTentativa(it.k);
          if (resp && resp[0] && resp[0].versao != null) { S.versoes[it.k] = resp[0].versao; gravarVersoes(); }
        }
        else if (it.t === 'estado') await rest('POST', 'estado?on_conflict=chave', { chave: it.k, dados: it.d, atualizado_por: it.q }, { Prefer: 'resolution=merge-duplicates,return=minimal' }, true);
        else await rest('POST', 'eventos', { acao: it.k, os: it.os, detalhes: it.d, quem: it.q, aparelho: aparelho, em: new Date(it.em).toISOString() }, { Prefer: 'return=minimal' }, true);
        tiraDaFila(it); it = null;
      }
      S.online = true;
    } catch (e) {
      S.online = !(e instanceof TypeError); // TypeError = sem rede
      if (it && it.t === 'os' && e.status === 409 && /conflito_versao/.test(String(e.message)) && S.tent[it.k]) {
        var ja; try { ja = await jaGravada(it); } catch (x) { if (x instanceof TypeError || !x.status || x.status >= 500) { S.online = !(x instanceof TypeError); return; } ja = null; } /* rede ruim: a venda continua na fila e a conferência é refeita */
        esqueceTentativa(it.k);
        if (ja) { S.versoes[it.k] = ja.v; gravarVersoes(); if (ja.igual) tiraDaFila(it); setTimeout(enviar, 0); return; }
      }
      if (it && e.status && e.status >= 400 && e.status < 500 && [401, 408, 425, 429].indexOf(e.status) < 0) { /* (408/425/429 = servidor ocupado: continua na fila) dado recusado: guarda à parte (não trava a fila), avisa na tela e registra para a gerência */
        var it0 = tiraDaFila(it) ? it : null, erro = String(e.message).slice(0, 300), conflito = e.status === 409 && /conflito_versao/.test(erro);
        if (!it0) { setTimeout(enviar, 0); return; } /* editada de novo durante o envio: vale a edição nova, que já está na fila */
        if (conflito && it0) { delete it0.forcar; delete S.versoes[it0.k]; gravarVersoes(); trazerOS(it0.k).catch(function () {}); } /* traz já a versão do outro aparelho */
        S.recusados.push({ item: it0, erro: erro, quando: Date.now(), conflito: conflito || undefined }); gravarRecusados(); gravarFila();
        if (it0 && it0.t !== 'evento') S.fila.unshift({ t: 'evento', k: conflito ? 'nuvem_conflito' : 'nuvem_recusado', os: it0.t === 'os' ? it0.k : null, d: { tipo: it0.t, chave: it0.k, erro: erro, status: e.status }, q: it0.q || null, em: Date.now() });
        gravarFila(); setTimeout(enviar, 1000);
      }
    } finally { S.enviando = false; avisar(); }
  }

  /* ---------- Vendas recusadas pelo banco: a funcionária vê e pode tentar de novo ---------- */
  function reenviarRecusados() {
    var R = S.recusados; S.recusados = []; gravarRecusados();
    R.forEach(function (x) { if (x && x.item) { var it = x.item; if (x.conflito) it.forcar = true; if (it.t !== 'evento') S.fila = S.fila.filter(function (y) { return !(y.t === it.t && y.k === it.k); }); S.fila.push(it); } });
    gravarFila(); avisar(); enviar();
  }
  function painelRecusados() {
    var v = document.getElementById('nave-recusados'); if (v) v.remove();
    var d = document.createElement('div'); d.id = 'nave-recusados';
    var lin = S.recusados.map(function (x) { var it = x.item || {}; return '<li><b>' + (it.t === 'os' ? 'OS ' + esc(it.k) : it.t === 'estado' ? 'Dados da loja (' + esc(it.k) + ')' : 'Registro ' + esc(it.k)) + '</b><small>' +
      (x.quando ? new Date(x.quando).toLocaleString('pt-BR') + ' · ' : '') + (x.conflito ? 'Outro aparelho mudou esta OS antes. A versão do outro aparelho está no app; esta aqui ficou guardada. “Tentar de novo” grava esta por cima (as duas ficam no histórico).' : esc(String(x.erro || '').slice(0, 160))) + '</small></li>'; }).join('');
    d.innerHTML = '<style>#nave-recusados{position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font-family:Inter,-apple-system,sans-serif}' +
      '#nave-recusados .cx{width:min(420px,92vw);max-height:80vh;overflow:auto;background:#141c2e;color:#eaf2ff;border:1px solid #ff5a6e;border-radius:18px;padding:20px}' +
      '#nave-recusados h2{margin:0 0 6px;font-size:18px;color:#ff8a98}#nave-recusados p{margin:0 0 12px;font-size:13px;opacity:.85}#nave-recusados ul{margin:0 0 14px;padding:0;list-style:none}' +
      '#nave-recusados li{padding:8px 0;border-top:1px solid rgba(255,255,255,.08)}#nave-recusados li small{display:block;opacity:.7;font-size:12px;margin-top:2px;word-break:break-word}' +
      '#nave-recusados button{width:100%;padding:13px;border:0;border-radius:12px;font-weight:700;font-size:15px;margin-top:8px}#nave-recusados .a{background:#2b8cff;color:#fff}#nave-recusados .b{background:rgba(255,255,255,.1);color:#fff}</style>' +
      '<div class="cx"><h2>⚠ ' + S.recusados.length + (S.recusados.length === 1 ? ' registro não foi salvo' : ' registros não foram salvos') + ' no banco</h2>' +
      '<p>Eles continuam guardados neste aparelho e a gerência já foi avisada. Toque em “Tentar de novo”; se continuar aqui, não apague o app e chame a gerência.</p><ul>' + lin + '</ul>' +
      '<button class="a" type="button">Tentar de novo</button><button class="b" type="button">Fechar</button></div>';
    document.body.appendChild(d);
    d.querySelector('.a').onclick = function () { reenviarRecusados(); d.remove(); };
    d.querySelector('.b').onclick = function () { d.remove(); };
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- Receber mudanças dos outros aparelhos ---------- */
  /* auditoria 20/12/2026: o banco carimba atualizado_em com a hora do INÍCIO da gravação (now()). Duas gravações quase ao mesmo
     tempo podem terminar fora de ordem, e o cursor "maior que a última hora vista" pulava para sempre a que terminou depois.
     Agora cada busca volta SOBREPOSICAO ms antes do cursor (reaplicar uma linha já vista é inofensivo: só a última versão vale).
     Quando a página anterior veio cheia (500), não volta, para não ficar preso relendo as mesmas linhas. */
  var SOBREPOSICAO = 15000, cheio = {}, visto = {};
  /* GES-003 (31/12/2026): aparelho novo (ou relendo tudo) baixa TODAS as OS em aberto, de qualquer data, e as concluídas recentes; antes baixava a base inteira.
     As concluídas antigas ficam no banco: aparecem na busca e no histórico, e a OS inteira vem quando alguém abre (trazerOS).
     Só a primeira carga é filtrada. Depois dela o aparelho recebe toda mudança, de qualquer OS, como sempre foi. */
  var COL_LEVE = 'os,versao,versao_base,atualizado_em,atualizado_por,aparelho,por_verificado,dados:os_leve';
  function corteOS() { var h = new Date(); return Math.min(+new Date(h.getFullYear(), h.getMonth(), 1), +new Date(h.getFullYear(), h.getMonth(), h.getDate() - 15)); }
  async function puxar(tabela, chaveCol) {
    var desde = S.sinc[tabela], filtro = '', carga = null;
    if (tabela === 'registros' && !S.semColunas) {
      if (!desde) { /* marca de onde continuar: uma OS que mude durante a carga é recebida de novo depois dela */
        var u = await rest('GET', 'registros?select=atualizado_em&order=atualizado_em.desc&limit=1', undefined, undefined, true);
        S.sinc.carga = { corte: corteOS(), ate: (u && u[0] && u[0].atualizado_em) || null };
      }
      carga = S.sinc.carga || null;
    }
    var aspas = function (v) { return '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; };
    if (desde && cheio[tabela] && cheio[tabela].k != null) /* continuação da página cheia: (hora, chave) depois da última linha lida — linhas com a mesma hora não se perdem */
      filtro = (carga ? '&and=' : '&or=') + encodeURIComponent((carga ? '(or(os_aberta.is.true,os_data.gte.' + carga.corte + '),or' : '') + '(atualizado_em.gt.' + aspas(desde) + ',and(atualizado_em.eq.' + aspas(desde) + ',' + chaveCol + '.gt.' + aspas(cheio[tabela].k) + '))' + (carga ? ')' : ''));
    else if (desde) { var t = Date.parse(desde); filtro = '&atualizado_em=gt.' + encodeURIComponent(isNaN(t) ? desde : new Date(t - SOBREPOSICAO).toISOString()); }
    if (carga && filtro.indexOf('&and=') < 0) filtro += '&or=' + encodeURIComponent('(os_aberta.is.true,os_data.gte.' + carga.corte + ')');
    /* fotos sob demanda (GES-003): a OS viaja com um código no lugar de cada foto (os_leve). A foto só é baixada quando alguém abre a OS */
    var leve = tabela === 'registros' && !S.semColunas;
    if (tabela === 'estado' && !desde) S.sinc.estadoCarga = true; /* aparelho novo: venda aberta que já terminou não interessa, só as que estão em andamento */
    if (tabela === 'estado' && S.sinc.estadoCarga) filtro += '&dados->>fim=is.null';
    var q = tabela + '?select=' + (leve ? COL_LEVE : '*') + '&order=atualizado_em.asc,' + chaveCol + '.asc&limit=500' + filtro;
    var linhas; try { linhas = await rest('GET', q, undefined, undefined, true); }
    catch (e) { if (!leve || e.status !== 400) throw e; S.semColunas = true; S.leve = false; delete S.sinc.carga; return puxar(tabela, chaveCol); } /* banco ainda sem as colunas calculadas: baixa tudo, como antes */
    if (leve) S.leve = true; if (tabela === 'estado' && linhas.length < 500) delete S.sinc.estadoCarga;
    cheio[tabela] = linhas.length === 500 ? { k: linhas[linhas.length - 1][chaveCol] } : null;
    S.lote = !!S.aoMudar && linhas.length > 20; /* muitas de uma vez: a tela e a gravação no aparelho são feitas uma vez só, no fim (antes de guardar o cursor) */
    try { linhas.forEach(function (l) {
      var pendente = S.fila.some(function (x) { return x.k === l[chaveCol] && x.t === (tabela === 'registros' ? 'os' : 'estado'); });
      var marca = tabela + '|' + l[chaveCol]; if (visto[marca] === l.atualizado_em) { S.sinc[tabela] = l.atualizado_em; return; } /* já aplicada (sobreposição) */
      if (!pendente) visto[marca] = l.atualizado_em;
      if (tabela === 'registros' && Object.prototype.hasOwnProperty.call(l, 'versao_base')) { if (!S.temVersao) { S.temVersao = S.versoes.__temVersao = true; S.versoesProntas = false; S.reler = true; if (S.sinc[tabela]) S.versoes.__antigo = true; } }
      /* revisão 21/12/2026: versão só avança — uma resposta de busca atrasada não pode trazer de volta uma versão velha */
      if (tabela === 'registros' && l.versao != null && S.versoes[l[chaveCol]] != null && l.versao < S.versoes[l[chaveCol]]) { S.sinc[tabela] = l.atualizado_em; return; }
      if (tabela === 'registros' && l.versao != null && !pendente) S.versoes[l[chaveCol]] = l.versao;
      if (!pendente && S.aoMudar) { try { S.aoMudar(tabela === 'registros' ? 'os' : 'estado', l[chaveCol], l.dados, l); } catch (e) { console.error(e); } }
      S.sinc[tabela] = l.atualizado_em;
    }); } finally { if (S.lote) { S.lote = false; try { S.aoMudar('lote'); } catch (e) { console.error(e); } } }
    if (carga && linhas.length < 500) { delete S.sinc.carga; if (carga.ate && !(Date.parse(S.sinc.registros) < Date.parse(carga.ate))) S.sinc.registros = carga.ate; }
    gravar(K_SINC, S.sinc); if (tabela === 'registros') gravarVersoes();
    return linhas.length;
  }
  /* busca UMA OS inteira no banco (com a versão, para poder ser editada). Edição ainda não enviada deste aparelho nunca é trocada */
  async function trazerOS(os) {
    if (S.fila.some(function (x) { return x.t === 'os' && x.k === os; })) return null;
    var L = await rest('GET', 'registros?select=' + (S.semColunas ? '*' : COL_LEVE) + '&os=eq.' + encodeURIComponent(os)), l = L && L[0];
    if (!l || S.fila.some(function (x) { return x.t === 'os' && x.k === os; })) return null;
    if (l.versao != null) { if (S.versoes[os] != null && l.versao < S.versoes[os]) return null; S.versoes[os] = l.versao; gravarVersoes(); }
    if (S.aoMudar) S.aoMudar('os', os, l.dados, l);
    return l.dados;
  }
  /* uma sincronização por vez: com rede ruim, a cada 5 s abria mais uma e elas se acumulavam */
  function sincronizar() {
    if (S.sincP) return S.sincQ = S.sincQ || S.sincP.then(function () { S.sincQ = null; return sincronizar(); });
    S.sincP = sincronizaUma().finally(function () { S.sincP = null; }); return S.sincP;
  }
  async function sincronizaUma() {
    if (!S.sessao) return;
    /* a identificação foi desligada porque a rede barrou os cabeçalhos: confere de tempos em tempos se já passa */
    if (S.semCab && sessaoValida() && Date.now() - (S.semCabEm || 0) > 60000) { S.semCabEm = Date.now(); S.semCab = false; await testaCabecalho(); }
    if (!S.filaPronta) { setTimeout(sincronizar, 300); return; } /* espera ler a fila guardada antes de receber dados de fora */
    if (S.reler) { S.reler = false; S.relendo = true; S.sinc.registros = null; cheio = {}; visto = {}; }
    try { await enviar(); var n = await puxar('registros', 'os');
      if (S.relendo && n < 500) { S.relendo = false; S.versoesProntas = S.versoes.__prontas = true; gravarVersoes(); await enviar(); } var m = await puxar('estado', 'chave'); if (n === 500 || m === 500) setTimeout(sincronizar, 50);
      await completarReservas(); S.online = true; if (!S.pronto) { S.pronto = true; avisar(); } }
    catch (e) { S.online = !(e instanceof TypeError); }
    avisar();
  }

  /* ---------- Números de OS únicos (com reserva para quando cair a internet) ---------- */
  async function pedirNumero(prefixo) { return await rest('POST', 'rpc/proxima_os', { p_prefixo: prefixo }); }
  /* auditoria 20/12/2026: a reserva é relida do aparelho antes de usar ou completar, para duas abas/janelas do app no mesmo
     aparelho não usarem o mesmo número nem apagarem a reserva uma da outra (cada aba tinha a sua cópia na memória). */
  function relerReserva() { var r = ler(K_RESERVA, null); if (r && typeof r === 'object') { for (var p in S.reserva) if (!r[p]) r[p] = []; S.reserva = r; } return S.reserva; }
  var completando = false;
  async function completarReservas() {
    if (completando) return; completando = true;
    try {
      for (var p in relerReserva()) { while (relerReserva()[p].length < RESERVA_MIN) { var n = await pedirNumero(p); relerReserva()[p].push(n); gravar(K_RESERVA, S.reserva); } }
    } finally { completando = false; }
  }
  function reservar(prefixos) { relerReserva(); prefixos.forEach(function (p) { S.reserva[p] = S.reserva[p] || []; }); gravar(K_RESERVA, S.reserva); if (S.sessao) completarReservas().catch(function () {}); }
  // Versão imediata (sem esperar a internet): usa um número já reservado no banco; null se não houver.
  function proximaOSReservada(prefixo) {
    relerReserva(); var l = S.reserva[prefixo] || (S.reserva[prefixo] = []);
    var n = l.length ? l.shift() : null; gravar(K_RESERVA, S.reserva);
    if (S.sessao) completarReservas().catch(function () {});
    return n;
  }
  async function proximaOS(prefixo) {
    relerReserva(); S.reserva[prefixo] = S.reserva[prefixo] || [];
    var n;
    if (S.reserva[prefixo].length) { n = S.reserva[prefixo].shift(); gravar(K_RESERVA, S.reserva); }
    else n = await pedirNumero(prefixo); /* sem reserva e sem internet: lança erro (o app avisa) */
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
    s.onclick = function () { if (S.recusados.length) painelRecusados(); };
    S.ouvintes.push(function (st) {
      var ok = st.online && !st.pendentes, ruim = st.recusados || st.erroFila;
      s.textContent = !st.logado ? '' : st.recusados ? '⚠ ' + st.recusados + (st.recusados === 1 ? ' não salva' : ' não salvas') + ' · toque aqui'
        : st.erroFila ? '⚠ memória cheia: não feche o app' : ok ? '☁ salvo' : st.online ? '☁ enviando ' + st.pendentes : '⚠ sem internet · ' + st.pendentes + ' na fila';
      s.style.display = st.logado ? '' : 'none';
      s.style.pointerEvents = st.recusados ? 'auto' : 'none'; s.style.cursor = st.recusados ? 'pointer' : '';
      s.style.fontSize = ruim ? '13px' : '11px'; s.style.padding = ruim ? '7px 12px' : '4px 10px';
      s.style.background = ruim ? 'rgba(200,30,50,.92)' : ok ? 'rgba(20,90,60,.55)' : st.online ? 'rgba(20,60,120,.6)' : 'rgba(120,60,0,.7)';
      s.style.color = '#fff';
    });
  }

  function iniciar(op) {
    op = op || {}; S.aoMudar = op.aoMudar || null;
    var vai = function () {
      selo(); avisar();
      if (!S.sessao) mostrarLogin(); else sincronizar();
      setInterval(function () { if (document.visibilityState !== 'hidden' && !S.sincP) sincronizar(); }, op.intervalo || INTERVALO);
      addEventListener('online', function () { S.online = true; reconecta(); });
      addEventListener('offline', function () { S.online = false; avisar(); });
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reconecta(); });
      addEventListener('pageshow', function (e) { if (e && e.persisted) reconecta(); });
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

  /* ---------- PIN conferido no servidor (Fase 2) ---------- */
  function marcaV2() { if (!S.v2) { S.v2 = true; try { localStorage.setItem(K_V2, '1'); } catch (e) {} } }
  /* revisão 21/12/2026: se a migração for desfeita, o banco volta a ser o antigo: o aparelho tem de voltar ao modo de antes
     (senão a gerência ficaria sem conseguir entrar). Sinal: a função pin_entrar/pin_conferir sumiu. */
  function desmarcaV2() { S.v2 = false; S.semCab = false; S.pinSess = null; gravarPin(); try { localStorage.removeItem(K_V2); } catch (e) {} avisar(); }
  function erroPin(e) {
    if (e instanceof TypeError) return { indisponivel: true, motivo: 'sem_rede' };
    if (e.status === 404 || (e.corpo && e.corpo.code === 'PGRST202')) { if (S.v2) desmarcaV2(); return { indisponivel: true, motivo: 'servidor_antigo' }; }
    return { indisponivel: true, motivo: String(e.message || e).slice(0, 120) };
  }
  /* devolve {ok,quem,perfil} | {erro:'pin'|'bloqueado'|'repetido'|'sem_acesso'} | {indisponivel:true,motivo} (sem rede ou banco antigo: o app usa o modo antigo/offline) */
  async function entrarPin(pin, quem) {
    var r;
    try { r = await rest('POST', 'rpc/pin_entrar', { p_pin: String(pin || ''), p_quem: quem || null, p_aparelho: aparelho }); }
    catch (e) { return erroPin(e); }
    if (r && r.ok && r.token) {
      marcaV2(); S.pinSess = { token: r.token, quem: r.quem, perfil: r.perfil, expira_em: r.expira_em }; gravarPin();
      /* a conferência continua em segundo plano; quem digitou o PIN certo não espera por ela mais que 2,5 s */
      var conf = testaCabecalho(); await Promise.race([conf, new Promise(function (ok) { setTimeout(ok, 2500); })]); avisar();
      return { ok: true, quem: r.quem, perfil: r.perfil, expira_em: r.expira_em };
    }
    if (r && r.erro) marcaV2();
    return r || { erro: 'vazio' };
  }
  /* revisão 21/12/2026: confirmar o PIN de uma colega SEM trocar a sessão do aparelho (antes a sessão passava a ser da colega) */
  async function conferirPin(pin, quem) {
    var r;
    try { r = await rest('POST', 'rpc/pin_conferir', { p_pin: String(pin || ''), p_quem: quem }); }
    catch (e) { return erroPin(e); }
    if (r && r.erro) marcaV2();
    return r || { erro: 'vazio' };
  }
  /* se a rede bloquear os cabeçalhos novos (CORS), o app não pode parecer "sem internet": desliga os cabeçalhos e registra */
  async function testaCabecalho() {
    for (var i = 0; i < 2; i++) {
      try { var q = await rest('POST', 'rpc/sessao_quem', {}); S.semCab = false; return q; }
      catch (e0) { if (!(e0 instanceof TypeError) || i) { var e = e0; break; } await new Promise(function (ok) { setTimeout(ok, 800); }); }
    }
    /* só desliga a identificação se a rede funciona SEM os cabeçalhos e continua barrando COM eles. Antes, duas falhas seguidas de internet
       bastavam: o servidor deixava de saber quem era a funcionária até o próximo PIN */
    var barrado = false;
    if (e instanceof TypeError && !e.tempo) try {
      await pede(URL_SB + '/auth/v1/health', { headers: { apikey: CHAVE } }, 4000);
      try { await rest('POST', 'rpc/sessao_quem', {}); return null; } catch (e3) { barrado = e3 instanceof TypeError && !e3.tempo; }
    } catch (e2) {}
    { if (barrado) { S.semCab = true; S.semCabEm = Date.now(); evento('cabecalho_bloqueado', null, { aparelho: aparelho }, S.pinSess && S.pinSess.quem); } return null; }
  }
  async function sairPin() {
    /* revisão final: apaga a sessão do aparelho ANTES de avisar o servidor — com rede lenta, os pedidos seguintes não levam mais o token */
    if (!sessaoValida()) { S.pinSess = null; gravarPin(); avisar(); return; }
    var tk = S.pinSess.token; S.pinSess = null; gravarPin(); avisar();
    try { await rest('POST', 'rpc/pin_sair', {}, { 'x-nave-sessao': tk, 'x-nave-aparelho': aparelho }); } catch (e) {}
  }
  function sessaoPin() { return sessaoValida() ? { quem: S.pinSess.quem, perfil: S.pinSess.perfil, expira_em: S.pinSess.expira_em } : null; }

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
    sincronizar: sincronizar, trazerOS: trazerOS, apiTudo: apiTudo, corteOS: corteOS, repuxar: function () { S.sinc = { registros: null, estado: null }; gravar(K_SINC, S.sinc); sincronizar(); }, status: status, recusados: function () { return S.recusados.slice(); }, reenviarRecusados: reenviarRecusados, painelRecusados: painelRecusados, aoStatus: function (f) { S.ouvintes.push(f); f(status()); }, sair: sair, entrar: entrar, api: rest, imprimirTermica: imprimirTermica, imprimirNaLoja: imprimirNaLoja, situacaoImpressao: situacaoImpressao, ultimaEstacao: ultimaEstacao, chaveApi: chaveApi, token: token, _S: S,
    entrarPin: entrarPin, conferirPin: conferirPin, sairPin: sairPin, sessaoPin: sessaoPin, cabecalhos: cabecalhos, modoServidor: function () { return !!S.v2; } };
})();
