/* NAVE Gestão · IA da equipe (13/12/2026)
   Tudo o que as meninas conversam com a IA, por funcionária e por dia: conversa completa com horário e tela,
   principais dúvidas (resumo feito pela IA), ensinar a IA ("quando ela perguntar X, responda Y"),
   perguntas que a IA mandou para o chefe e o Manual. Tudo o que é ensinado aqui a IA passa a seguir na hora. */
(function () {
  'use strict';
  var EQ = [['juliana', 'Juliana'], ['glaucia', 'Gláucia'], ['sandi', 'Sandy'], ['nicole', 'Nycole'], ['gabriele', 'Gabriele']];
  var NOME = { pai: 'Synnuhê', mae: 'Rubia' }; EQ.forEach(function (e) { NOME[e[0]] = e[1]; });
  var S = { aberto: false, quem: null, dia: null, aba: 'conv', conv: null, resumo: {}, ori: null, mem: null, perg: null, man: null, carregando: false, erro: '', rascunho: null, editMan: null };
  var api = function (m, c, b, x) { return window.NaveNuvem.api(m, c, b, x); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hoje = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var hhmm = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var diaTxt = function (d) { var x = new Date(d + 'T12:00:00'); var h = hoje(); var o = new Date(); o.setDate(o.getDate() - 1);
    var ontem = o.getFullYear() + '-' + pad(o.getMonth() + 1) + '-' + pad(o.getDate());
    return (d === h ? 'Hoje · ' : d === ontem ? 'Ontem · ' : '') + x.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }); };
  var quemPede = function () { var q = window.GES && GES.quem; return q ? q[0] : 'pai'; };
  var nomeDe = function (id) { return NOME[id] || id || 'Todas'; };
  var idPorNome = function (nm) { nm = String(nm || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(' ')[0];
    var e = EQ.find(function (x) { return x[1].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') === nm; }) ||
      EQ.find(function (x) { return x[0] === nm || (nm === 'nicoly' || nm === 'nicole') && x[0] === 'nicole' || (nm === 'sandi') && x[0] === 'sandi'; });
    return e ? e[0] : null; };

  /* 19/12/2026 (Synnuhê): IA da equipe em tema claro, igual ao resto da Gestão */
  var CSS = '#gIA{position:fixed;inset:0;z-index:9000;background:rgba(14,22,40,.28);backdrop-filter:blur(4px);display:flex;justify-content:flex-end;font-family:Inter,-apple-system,system-ui,sans-serif;color:#0E1628}' +
    '#gIA .pn{width:min(760px,100vw);height:100%;overflow:auto;background:linear-gradient(180deg,#FFFFFF,#F4F7FD);border-left:1px solid rgba(14,22,40,.08);box-shadow:-20px 0 60px rgba(30,50,110,.18);padding:18px 18px 60px;box-sizing:border-box}' +
    '#gIA .top{display:flex;align-items:center;gap:12px;margin-bottom:12px}#gIA h2{margin:0;font-size:22px;font-weight:900;flex:1}#gIA h2 b{color:#2563EB}' +
    '#gIA button{font:700 14px Inter,sans-serif;color:#0E1628;cursor:pointer;border-radius:12px;border:1px solid rgba(14,22,40,.12);background:#fff;padding:9px 13px}' +
    '#gIA button.on{background:#EEF4FF;border-color:#2563EB;color:#1D4ED8;box-shadow:0 2px 10px rgba(37,99,235,.14)}#gIA button.pri{background:#2563EB;color:#fff;border-color:#2563EB}' +
    '#gIA button.min{padding:6px 10px;font-size:12.5px}#gIA button.red{border-color:rgba(217,58,74,.4);color:#C0263A}' +
    '#gIA .chips{display:flex;gap:7px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px;scrollbar-width:none}#gIA .chips button{flex:none;border-radius:999px}' +
    '#gIA .dia{display:flex;align-items:center;gap:10px;margin:4px 0 12px}#gIA .dia span{flex:1;text-align:center;font-weight:800;text-transform:capitalize;font-size:15px}' +
    '#gIA .abas{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;border-bottom:1px solid rgba(14,22,40,.08);padding-bottom:12px}' +
    '#gIA .bd{display:inline-block;min-width:18px;padding:0 5px;margin-left:5px;border-radius:9px;background:#E5484D;color:#fff;font-size:11px;line-height:18px;text-align:center}' +
    '#gIA .kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-bottom:14px}#gIA .k{padding:10px 12px;border-radius:14px;background:#fff;border:1px solid rgba(14,22,40,.08);box-shadow:0 2px 10px rgba(30,50,110,.05)}#gIA .k small{color:#5B6478;font-size:12px}#gIA .k div{font-size:22px;font-weight:900}' +
    '#gIA .pess{margin:16px 0 8px;font-weight:900;font-size:16px;color:#2563EB}' +
    '#gIA .ln{display:flex;gap:10px;margin:6px 0;align-items:flex-start}#gIA .hr{font:600 12px monospace;color:#8A95AB;min-width:42px;padding-top:9px}' +
    '#gIA .bl{flex:1;padding:9px 12px;border-radius:14px;font-size:14.5px;line-height:1.45}#gIA .u{background:#EEF4FF;border:1px solid rgba(37,99,235,.22)}#gIA .a{background:#fff;border:1px solid rgba(14,22,40,.08)}' +
    '#gIA .ac{background:#FFF8E1;border:1px dashed #E8C55A;font-size:13px;color:#7A5A00}#gIA .tg{display:inline-block;font:700 11px Inter;color:#5B6478;margin-bottom:3px}' +
    '#gIA .cx{padding:14px;border-radius:16px;background:#fff;border:1px solid rgba(14,22,40,.08);box-shadow:0 2px 10px rgba(30,50,110,.05);margin-bottom:10px}#gIA .cx h4{margin:0 0 6px;font-size:15px}#gIA .mu{color:#5B6478;font-size:13px}' +
    '#gIA input,#gIA textarea,#gIA select{width:100%;box-sizing:border-box;border-radius:12px;border:1px solid rgba(14,22,40,.14);background:#fff;color:#0E1628;font:16px Inter,sans-serif;padding:10px 12px;margin:4px 0 10px}#gIA textarea{min-height:90px;resize:vertical}#gIA .pc{margin-top:10px;padding:10px 12px;border-radius:12px;background:#F4F6FB;border:1px solid rgba(14,22,40,.1);font-size:14px}#gIA .pc.ok2{border-color:rgba(22,163,74,.4);background:#ECFDF3}#gIA .rpb{display:block;margin-top:8px}#gIA select option{color:#0E1628}' +
    '#gIA label{font-size:13px;color:#5B6478;font-weight:700}#gIA .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#gIA .err{color:#C0263A;font-weight:700}#gIA .ok{color:#15803D;font-weight:700}' +
    '#gIA ul{margin:4px 0 0 18px;padding:0}#gIA li{margin:4px 0;line-height:1.4}#gIA .off{opacity:.45}' +
    '#gIAbtn{position:fixed;right:16px;bottom:16px;z-index:8000;border-radius:999px;padding:12px 18px;font:800 15px Inter,sans-serif;color:#04122B;background:#22E5FF;border:0;box-shadow:0 0 24px rgba(34,229,255,.45);cursor:pointer}';

  function css() { if (!document.getElementById('gIAcss')) { var st = document.createElement('style'); st.id = 'gIAcss'; st.textContent = CSS; document.head.appendChild(st); } }
  function el() { css(); var g = document.getElementById('gIA'); if (!g) { g = document.createElement('div'); g.id = 'gIA'; document.body.appendChild(g);
      g.addEventListener('click', function (e) { if (e.target === g) fechar(); }); } return g; }
  function fechar() { S.aberto = false; var g = document.getElementById('gIA'); if (g) g.remove(); }
  function abrir(nomeOuId) { S.aberto = true; S.quem = nomeOuId ? (NOME[nomeOuId] && nomeOuId !== 'pai' && nomeOuId !== 'mae' ? nomeOuId : idPorNome(nomeOuId)) : S.quem; S.dia = S.dia || hoje(); S.aba = S.aba || 'conv'; carregar(); }

  async function carregar() {
    S.carregando = true; S.erro = ''; desenha();
    try {
      var ini = new Date(S.dia + 'T00:00:00'), fim = new Date(+ini + 864e5);
      var f = 'em=gte.' + encodeURIComponent(ini.toISOString()) + '&em=lt.' + encodeURIComponent(fim.toISOString()) + (S.quem ? '&quem=eq.' + S.quem : '');
      var r = await Promise.all([
        api('GET', 'ia_conversas?select=id,quem,papel,texto,tipo,modo,contexto,em&' + f + '&order=em.asc&limit=3000'),
        api('GET', 'ia_orientacoes?select=*&order=atualizado_em.desc&limit=500'),
        Promise.all([window.NaveNuvem.apiTudo('ia_perguntas_chefe?select=*&resposta=is.null&order=criado_em.desc,id'), api('GET', 'ia_perguntas_chefe?select=*&resposta=not.is.null&order=criado_em.desc&limit=150')]).then(function (x) { return (x[0] || []).concat(x[1] || []); }), /* sem resposta: todas */
        api('GET', 'ia_conhecimento?select=chave,titulo,texto,atualizado_em&order=chave'),
        S.quem ? api('GET', 'ia_perfil?select=quem,memoria,nome_ia&quem=eq.' + S.quem) : Promise.resolve(null),
        api('GET', 'ia_pareceres?select=*&order=em.desc&limit=300').catch(function () { return []; })]);
      S.par = r[5] || []; S.conv = r[0] || []; var lids = S.par.map(function (p) { return p.lembrete_id; }).filter(Boolean).slice(0, 150);
      if (lids.length) { var LB = await api('GET', 'ia_lembretes?select=id,feito&id=in.(' + lids.join(',') + ')').catch(function () { return []; }); (LB || []).forEach(function (l) { S.par.forEach(function (p) { if (p.lembrete_id === l.id) p.feito = l.feito; }); }); } S.ori = r[1] || []; S.perg = r[2] || []; S.man = r[3] || []; S.mem = r[4] && r[4][0] ? r[4][0] : null;
    } catch (e) { S.erro = /401/.test(String(e && e.message)) ? 'A sessão da loja expirou: recarregue a página.' : 'Sem conexão com o banco. Tente de novo.'; }
    S.carregando = false; desenha();
  }

  function stats(L) {
    var u = L.filter(function (x) { return x.papel === 'user'; });
    return { n: u.length, voz: u.filter(function (x) { return x.tipo === 'voz'; }).length, foto: u.filter(function (x) { return x.tipo === 'foto'; }).length,
      acoes: L.filter(function (x) { return x.papel === 'acao'; }).length, pri: u.length ? hhmm(u[0].em) : '—', ult: u.length ? hhmm(u[u.length - 1].em) : '—',
      chefe: L.filter(function (x) { return x.modo === 'chefe'; }).length };
  }
  /* 16/12/2026: a gerência responde (dá um parecer) em cima de qualquer mensagem da funcionária. A resposta vai para
     "Minhas tarefas" dela no app (pisca até ela marcar como feita) e fica guardada aqui, ligada à mensagem e à OS. */
  function ctxDe(x) { var c = x.contexto || {}, v = c.venda || {}; return { os: v.os || null, cliente: v.cliente || null }; }
  function blocoResposta(x) {
    var P = (S.par || []).filter(function (p) { return String(p.conv_id) === String(x.id); }), h = '';
    P.slice().reverse().forEach(function (p) { h += '<div class="pc ok2">✓ <b>' + esc(nomeDe(p.por)) + '</b> respondeu às ' + hhmm(p.em) + (p.feito ? ' · ' + esc(nomeDe(x.quem)) + ' já viu e marcou feito' : ' · chegou em Minhas tarefas dela') + '<br>' + fmt(p.texto) + '</div>'; });
    if (S.respAberta === x.id) h += '<div class="pc"><textarea id="rp' + x.id + '" placeholder="Sua resposta ou parecer para a ' + esc(nomeDe(x.quem)) + (ctxDe(x).os ? ' sobre a ' + esc(ctxDe(x).os) : '') + '"></textarea><div class="row"><button class="pri" data-ac="mandaParecer" data-id="' + x.id + '">Mandar para a ' + esc(nomeDe(x.quem)) + '</button><button data-ac="fechaParecer">Cancelar</button><span id="iaMsg"></span></div></div>';
    else if (x.quem !== 'pai' && x.quem !== 'mae') h += '<button class="min rpb" data-ac="abreParecer" data-id="' + x.id + '">💬 ' + (P.length ? 'Responder de novo' : 'Responder / dar parecer') + '</button>';
    return h; }
  function abaConversas() {
    var L = S.conv || []; if (!L.length) return '<div class="cx mu">Nenhuma conversa com a IA ' + (S.quem ? 'da ' + nomeDe(S.quem) : 'da equipe') + ' neste dia.</div>';
    var st = stats(L), h = '<div class="kp">' + [['Perguntas', st.n], ['Por voz', st.voz], ['Com foto', st.foto], ['Ações da IA', st.acoes], ['Regra da loja', st.chefe], ['Primeira · última', st.pri + ' · ' + st.ult]]
      .map(function (k) { return '<div class="k"><small>' + k[0] + '</small><div>' + k[1] + '</div></div>'; }).join('') + '</div>';
    var grupos = S.quem ? [[S.quem, L]] : EQ.concat([['pai'], ['mae']]).map(function (e) { return [e[0], L.filter(function (x) { return x.quem === e[0]; })]; }).filter(function (g) { return g[1].length; });
    grupos.forEach(function (g) {
      if (!S.quem) { var s2 = stats(g[1]); h += '<div class="pess">' + esc(nomeDe(g[0])) + ' · ' + s2.n + ' pergunta' + (s2.n === 1 ? '' : 's') + ' · ' + s2.pri + '–' + s2.ult + '</div>'; }
      g[1].forEach(function (x) {
        var c = x.contexto || {}, tela = c.tela ? c.tela + (c.venda && c.venda.os ? ' · ' + (/^\d/.test(c.venda.os) ? 'OS ' : '') + c.venda.os : '') + (c.venda && c.venda.cliente ? ' · ' + c.venda.cliente : '') : '';
        if (x.papel === 'user') h += '<div class="ln"><div class="hr">' + hhmm(x.em) + '</div><div class="bl u"><span class="tg">' + esc(nomeDe(x.quem)) + ' · ' + ({ voz: '🎙️ falou', foto: '📷 foto', texto: '✍️ escreveu' }[x.tipo] || x.tipo) + (tela ? ' · na tela ' + esc(tela) : '') + '</span><br>' + fmt(x.texto) + blocoResposta(x) + '</div></div>';
        else if (x.papel === 'acao') h += '<div class="ln"><div class="hr">' + hhmm(x.em) + '</div><div class="bl ac">⚙️ A IA ' + esc(x.texto) + '</div></div>';
        else h += '<div class="ln"><div class="hr">' + hhmm(x.em) + '</div><div class="bl a"><span class="tg">IA' + (x.modo === 'chefe' ? ' · jeito do chefe (Manual)' : x.modo === 'geral' ? ' · explicação geral' : x.modo === 'acao' ? ' · fez uma ação' : '') + '</span><br>' + fmt(x.texto) + '</div></div>';
      });
    });
    return h;
  }
  function abaDuvidas() {
    var k = (S.quem || 'todas') + '|' + S.dia, R = S.resumo[k];
    var h = '<div class="cx"><div class="row"><div style="flex:1"><h4>Principais dúvidas do dia</h4><div class="mu">A IA lê todas as conversas ' + (S.quem ? 'da ' + nomeDe(S.quem) : 'da equipe') + ' neste dia e resume: dúvidas que mais apareceram, onde travaram no app, o que precisa da sua atenção e o que ensinar.</div></div>' +
      '<button class="pri" data-ac="resumir">' + (R && !R.carregando ? '↻ Refazer' : '✨ Resumir o dia') + '</button></div></div>';
    if (!R) return h;
    if (R.carregando) return h + '<div class="cx mu">Lendo as conversas…</div>';
    if (R.erro) return h + '<div class="cx err">' + esc(R.erro) + '</div>';
    h += '<div class="cx"><h4>Resumo</h4>' + fmt(R.resumo || '') + '</div>';
    var lista = function (t, arr, f) { return arr && arr.length ? '<div class="cx"><h4>' + t + '</h4><ul>' + arr.map(f).join('') + '</ul></div>' : ''; };
    h += lista('Dúvidas que mais apareceram', R.principais_duvidas, function (d) { return '<li><b>' + esc(d.tema) + '</b>' + (d.vezes ? ' · ' + d.vezes + 'x' : '') + (d.quem && d.quem.length ? ' · ' + esc([].concat(d.quem).join(', ')) : '') + (d.exemplo ? '<br><span class="mu">“' + esc(d.exemplo) + '”</span>' : '') + '</li>'; });
    h += lista('Onde travaram no app', R.dificuldades_no_app, function (d) { return '<li>' + esc(d) + '</li>'; });
    h += lista('Precisa da sua atenção', R.atencao, function (d) { return '<li>' + esc(d) + '</li>'; });
    if (R.sugestoes_para_ensinar && R.sugestoes_para_ensinar.length) h += '<div class="cx"><h4>Sugestões do que ensinar à IA</h4>' + R.sugestoes_para_ensinar.map(function (s, i) {
      return '<div style="margin:10px 0;padding-top:10px;border-top:1px solid rgba(120,170,255,.15)"><div class="mu">' + esc(s.quem ? 'Só para ' + nomeDe(s.quem) : 'Para todas') + '</div><b>Quando perguntarem sobre:</b> ' + esc(s.assunto) + '<br><b>Responder:</b> ' + esc(s.resposta_sugerida) + '<div class="row" style="margin-top:8px"><button class="min" data-ac="usarSug" data-i="' + i + '">✏️ Ensinar assim (revisar antes)</button></div></div>'; }).join('') + '</div>';
    return h;
  }
  function abaEnsinar() {
    var r = S.rascunho || { id: null, quem: S.quem, assunto: '', resposta: '' };
    var h = '<div class="cx"><h4>' + (r.id ? 'Editar orientação' : 'Ensinar a IA') + '</h4><div class="mu" style="margin-bottom:8px">A IA passa a responder assim na próxima pergunta. Vale mais que o Manual quando o assunto bater.</div>' +
      '<label>Para quem</label><select id="iaQ"><option value="">Todas as funcionárias</option>' + EQ.map(function (e) { return '<option value="' + e[0] + '"' + (r.quem === e[0] ? ' selected' : '') + '>Só para ' + e[1] + '</option>'; }).join('') + '</select>' +
      '<label>Quando ela perguntar sobre…</label><input id="iaA" placeholder="ex.: promoção em dobro com marcas diferentes" value="' + esc(r.assunto) + '">' +
      '<label>A IA deve responder…</label><textarea id="iaR" placeholder="ex.: Não pode. O 2º par é sempre da mesma marca do 1º.">' + esc(r.resposta) + '</textarea>' +
      '<div class="row"><button class="pri" data-ac="salvarOri">' + (r.id ? 'Salvar mudança' : 'Ensinar') + '</button>' + (r.id || r.assunto ? '<button data-ac="limparOri">Cancelar</button>' : '') + '<span id="iaMsg"></span></div></div>';
    var O = (S.ori || []).filter(function (o) { return !S.quem || !o.quem || o.quem === S.quem; });
    h += '<div class="cx"><h4>O que a IA já segue ' + (S.quem ? '(' + nomeDe(S.quem) + ' + todas)' : '(equipe toda)') + ' · ' + O.length + '</h4>' + (O.length ? O.map(function (o) {
      return '<div class="' + (o.ativo ? '' : 'off') + '" style="margin:10px 0;padding-top:10px;border-top:1px solid rgba(120,170,255,.15)"><div class="mu">' + esc(o.quem ? 'Só para ' + nomeDe(o.quem) : 'Para todas') + ' · ' + new Date(o.atualizado_em).toLocaleDateString('pt-BR') + (o.ativo ? '' : ' · desligada') + '</div><b>' + esc(o.assunto) + '</b><br>' + fmt(o.resposta) +
        '<div class="row" style="margin-top:8px"><button class="min" data-ac="editOri" data-id="' + o.id + '">Editar</button><button class="min" data-ac="togOri" data-id="' + o.id + '">' + (o.ativo ? 'Desligar' : 'Ligar') + '</button><button class="min red" data-ac="delOri" data-id="' + o.id + '">Apagar</button></div></div>'; }).join('') : '<div class="mu">Nada ainda.</div>') + '</div>';
    if (S.quem) { var M = (S.mem && S.mem.memoria) || [];
      h += '<div class="cx"><h4>O que a IA anotou sobre como a ' + esc(nomeDe(S.quem)) + ' trabalha · ' + M.length + '</h4><div class="mu">Só coisas de trabalho que ela mostrou (preferências, dúvidas frequentes). Pode apagar o que não fizer sentido.</div>' +
        (M.length ? '<ul>' + M.map(function (m, i) { return '<li>' + esc(m.fato || m) + ' <button class="min red" data-ac="delMem" data-i="' + i + '">apagar</button></li>'; }).join('') + '</ul>' : '<div class="mu" style="margin-top:6px">Nada ainda.</div>') + '</div>'; }
    return h;
  }
  function abaPerguntas() {
    var P = (S.perg || []).filter(function (p) { return !S.quem || p.quem === S.quem; });
    var pend = P.filter(function (p) { return !p.resposta; }), resp = P.filter(function (p) { return p.resposta; });
    var h = '<div class="cx mu">Quando a IA não acha a regra no Manual, ela não inventa: manda a pergunta para você. Sua resposta vira regra da loja e a IA passa a usar com todas.</div>';
    h += pend.length ? pend.map(function (p) { return '<div class="cx"><div class="mu">' + esc(nomeDe(p.quem)) + ' · ' + new Date(p.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</div><h4>' + fmt(p.pergunta) + '</h4>' + (p.contexto ? '<div class="mu">' + fmt(p.contexto) + '</div>' : '') +
      '<textarea id="pr' + p.id + '" placeholder="Sua resposta (no seu jeito: “Pode.”, “Não.”, “Você decide.”)"></textarea><button class="pri" data-ac="responder" data-id="' + p.id + '">Responder e ensinar a IA</button></div>'; }).join('') : '<div class="cx ok">Nenhuma pergunta esperando resposta.</div>';
    if (resp.length) h += '<div class="cx"><h4>Já respondidas · ' + resp.length + '</h4>' + resp.slice(0, 40).map(function (p) { return '<div style="margin:10px 0;padding-top:10px;border-top:1px solid rgba(120,170,255,.15)"><div class="mu">' + esc(nomeDe(p.quem)) + ' perguntou · respondido por ' + esc(nomeDe(p.respondido_por)) + '</div><b>' + esc(p.pergunta) + '</b><br>' + fmt(p.resposta) + '</div>'; }).join('') + '</div>';
    return h;
  }
  function abaManual() {
    var h = '<div class="cx mu">É a base do que a IA responde para todas. Mudou aqui, a IA usa na próxima pergunta. Para algo pontual, prefira “Ensinar”.</div>';
    (S.man || []).forEach(function (k) {
      var ed = S.editMan === k.chave;
      h += '<div class="cx"><div class="row"><h4 style="flex:1">' + esc(k.titulo) + '</h4><span class="mu">' + (k.atualizado_em ? new Date(k.atualizado_em).toLocaleDateString('pt-BR') : '') + '</span>' + (ed ? '' : '<button class="min" data-ac="editMan" data-k="' + esc(k.chave) + '">Editar</button>') + '</div>' +
        (ed ? '<textarea id="mt" style="min-height:360px;font:14px/1.45 ui-monospace,monospace">' + esc(k.texto) + '</textarea><div class="row"><button class="pri" data-ac="salvarMan" data-k="' + esc(k.chave) + '">Salvar</button><button data-ac="cancMan">Cancelar</button><span id="iaMsg"></span></div>'
          : '<div style="font-size:14px;line-height:1.5;max-height:320px;overflow:auto">' + fmt(k.texto) + '</div>') + '</div>';
    });
    return h;
  }
  function desenha() {
    if (!S.aberto) return; var g = el();
    var pend = (S.perg || []).filter(function (p) { return !p.resposta && (!S.quem || p.quem === S.quem); }).length;
    var abas = [['conv', '💬 Conversas'], ['duv', '✨ Principais dúvidas'], ['ens', '🎓 Ensinar a IA'], ['perg', '❓ Perguntas p/ chefe' + (pend ? '<span class="bd">' + pend + '</span>' : '')], ['man', '📘 Manual']];
    var corpo = S.erro ? '<div class="cx err">' + esc(S.erro) + '</div>' : S.carregando && !S.conv ? '<div class="cx mu">Carregando…</div>' :
      S.aba === 'conv' ? abaConversas() : S.aba === 'duv' ? abaDuvidas() : S.aba === 'ens' ? abaEnsinar() : S.aba === 'perg' ? abaPerguntas() : abaManual();
    var sc = g.querySelector('.pn') ? g.querySelector('.pn').scrollTop : 0;
    g.innerHTML = '<div class="pn"><div class="top"><h2>🤖 IA da <b>equipe</b></h2><button data-ac="fechar" aria-label="Fechar">✕</button></div>' +
      '<div class="chips"><button class="' + (!S.quem ? 'on' : '') + '" data-ac="quem" data-q="">Todas</button>' + EQ.map(function (e) { return '<button class="' + (S.quem === e[0] ? 'on' : '') + '" data-ac="quem" data-q="' + e[0] + '">' + e[1] + '</button>'; }).join('') + '</div>' +
      (S.aba === 'conv' || S.aba === 'duv' ? '<div class="dia"><button data-ac="dia" data-d="-1" aria-label="Dia anterior">‹</button><span>' + esc(diaTxt(S.dia)) + '</span><button data-ac="dia" data-d="1" aria-label="Próximo dia"' + (S.dia >= hoje() ? ' disabled style="opacity:.3"' : '') + '>›</button></div>' : '') +
      '<div class="abas">' + abas.map(function (a) { return '<button class="' + (S.aba === a[0] ? 'on' : '') + '" data-ac="aba" data-a="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>' + corpo + '</div>';
    var pn = g.querySelector('.pn'); if (pn && S.mantemScroll) pn.scrollTop = sc; S.mantemScroll = false;
    [].forEach.call(g.querySelectorAll('[data-ac]'), function (b) { b.onclick = function () { acao(b.dataset.ac, b.dataset); }; });
  }
  function msg(t, ok) { var m = document.getElementById('iaMsg'); if (m) { m.className = ok ? 'ok' : 'err'; m.textContent = t; } }
  async function acao(a, d) {
    try {
      if (a === 'fechar') return fechar();
      if (a === 'quem') { S.quem = d.q || null; S.rascunho = null; return carregar(); }
      if (a === 'aba') { S.aba = d.a; return desenha(); }
      if (a === 'dia') { var x = new Date(S.dia + 'T12:00:00'); x.setDate(x.getDate() + (+d.d)); var n = x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); if (n > hoje()) return; S.dia = n; return carregar(); }
      if (a === 'resumir') {
        var k = (S.quem || 'todas') + '|' + S.dia; S.resumo[k] = { carregando: true }; desenha();
        var tk = await window.NaveNuvem.token(), c = window.NaveNuvem.chaveApi();
        var r = await fetch(c.url + '/functions/v1/ia-gestao', { method: 'POST', headers: Object.assign({ Authorization: 'Bearer ' + tk, apikey: c.chave, 'Content-Type': 'application/json' }, window.NaveNuvem.cabecalhos ? window.NaveNuvem.cabecalhos() : {}), body: JSON.stringify({ acao: 'resumo', dia: S.dia, quem: S.quem, pede: quemPede() }) });
        var j = await r.json().catch(function () { return {}; });
        S.resumo[k] = r.ok ? j : { erro: j.erro === 'so_gerencia' ? 'Só a gerência pode ver o resumo.' : 'Não consegui resumir agora. Tente de novo em instantes.' }; return desenha();
      }
      if (a === 'usarSug') { var R = S.resumo[(S.quem || 'todas') + '|' + S.dia], s = R.sugestoes_para_ensinar[+d.i]; S.rascunho = { id: null, quem: s.quem && NOME[s.quem] ? s.quem : null, assunto: s.assunto || '', resposta: /\(o chefe define\)/i.test(s.resposta_sugerida || '') ? '' : (s.resposta_sugerida || '') }; S.aba = 'ens'; return desenha(); }
      if (a === 'limparOri') { S.rascunho = null; return desenha(); }
      if (a === 'salvarOri') {
        var q = document.getElementById('iaQ').value || null, as = document.getElementById('iaA').value.trim(), rs = document.getElementById('iaR').value.trim();
        if (!as || !rs) return msg('Preencha o assunto e a resposta.');
        var corpo = { quem: q, assunto: as.slice(0, 300), resposta: rs.slice(0, 4000), por: quemPede(), atualizado_em: new Date().toISOString() };
        if (S.rascunho && S.rascunho.id) await api('PATCH', 'ia_orientacoes?id=eq.' + S.rascunho.id, corpo, { Prefer: 'return=minimal' });
        else await api('POST', 'ia_orientacoes', corpo, { Prefer: 'return=minimal' });
        S.rascunho = null; await carregar(); return msg('Pronto: a IA já responde assim.', true);
      }
      if (a === 'editOri') { var o = S.ori.find(function (x) { return String(x.id) === d.id; }); S.rascunho = { id: o.id, quem: o.quem, assunto: o.assunto, resposta: o.resposta }; return desenha(); }
      if (a === 'togOri') { var o2 = S.ori.find(function (x) { return String(x.id) === d.id; }); await api('PATCH', 'ia_orientacoes?id=eq.' + d.id, { ativo: !o2.ativo, atualizado_em: new Date().toISOString() }, { Prefer: 'return=minimal' }); S.mantemScroll = true; return carregar(); }
      if (a === 'delOri') { if (!confirm('Apagar esta orientação? A IA deixa de seguir.')) return; await api('DELETE', 'ia_orientacoes?id=eq.' + d.id, null, { Prefer: 'return=minimal' }); S.mantemScroll = true; return carregar(); }
      if (a === 'delMem') { var M = ((S.mem && S.mem.memoria) || []).slice(); M.splice(+d.i, 1); await api('PATCH', 'ia_perfil?quem=eq.' + S.quem, { memoria: M, atualizado_em: new Date().toISOString() }, { Prefer: 'return=minimal' }); S.mantemScroll = true; return carregar(); }
      if (a === 'abreParecer') { S.respAberta = +d.id; S.mantemScroll = true; desenha(); var ta = document.getElementById('rp' + d.id); if (ta) ta.focus(); return; }
      if (a === 'fechaParecer') { S.respAberta = null; S.mantemScroll = true; return desenha(); }
      if (a === 'mandaParecer') { var x = (S.conv || []).find(function (c) { return String(c.id) === d.id; }), tp = (document.getElementById('rp' + d.id).value || '').trim(); if (!x || !tp) return;
        var cx = ctxDe(x), por = quemPede(), quando = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        var txt = 'Recado da chefia (' + nomeDe(por) + ')' + (cx.os ? ' sobre a ' + cx.os + (cx.cliente ? ' · ' + cx.cliente : '') : '') + ': ' + tp + ' · Você perguntou: ' + String(x.texto || '').slice(0, 200);
        var lb = await api('POST', 'ia_lembretes', { quem: x.quem, texto: txt.slice(0, 900), quando: new Date().toISOString(), os: cx.os }, { Prefer: 'return=representation' });
        await api('POST', 'ia_pareceres', { conv_id: x.id, quem: x.quem, os: cx.os, cliente: cx.cliente, texto: tp.slice(0, 4000), por: por, lembrete_id: lb && lb[0] ? lb[0].id : null }, { Prefer: 'return=minimal' });
        S.respAberta = null; S.mantemScroll = true; return carregar(); }
      if (a === 'responder') { var t = (document.getElementById('pr' + d.id).value || '').trim(); if (!t) return;
        await api('PATCH', 'ia_perguntas_chefe?id=eq.' + d.id, { resposta: t.slice(0, 4000), respondido_por: quemPede(), respondido_em: new Date().toISOString() }, { Prefer: 'return=minimal' });
        var pq = (S.perg || []).find(function (x) { return String(x.id) === d.id; }); /* a resposta também chega em "Minhas tarefas" de quem perguntou */
        if (pq && pq.quem && pq.quem !== 'pai' && pq.quem !== 'mae') await api('POST', 'ia_lembretes', { quem: pq.quem, texto: ('Recado da chefia (' + nomeDe(quemPede()) + '): ' + t + ' · Você perguntou: ' + String(pq.pergunta || '').slice(0, 200)).slice(0, 900), quando: new Date().toISOString() }, { Prefer: 'return=minimal' }).catch(function () {});
        S.mantemScroll = true; return carregar(); }
      if (a === 'editMan') { S.editMan = d.k; return desenha(); }
      if (a === 'cancMan') { S.editMan = null; return desenha(); }
      if (a === 'salvarMan') { var tx = document.getElementById('mt').value; await api('PATCH', 'ia_conhecimento?chave=eq.' + encodeURIComponent(d.k), { texto: tx, atualizado_em: new Date().toISOString() }, { Prefer: 'return=minimal' }); S.editMan = null; await carregar(); return; }
    } catch (e) { S.erro = ''; msg('Não salvou: ' + (/401/.test(String(e && e.message)) ? 'a sessão expirou, recarregue a página.' : 'sem conexão.')); if (!document.getElementById('iaMsg')) alert('Não salvou. Confira a internet e tente de novo.'); }
  }
  /* botão fixo em todas as telas da Gestão (depois da entrada com PIN) */
  function botao() { if (document.getElementById('gIAbtn') || document.getElementById('gesGate') || window.GES_EQUIPE) return; var b = document.createElement('button'); b.id = 'gIAbtn'; b.type = 'button'; b.textContent = '🤖 IA da equipe'; b.onclick = function () { abrir(); }; css(); document.body.appendChild(b); }
  setInterval(botao, 1500);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.aberto) fechar(); });
  window.GESIA = { abrir: abrir, fechar: fechar };
})();
