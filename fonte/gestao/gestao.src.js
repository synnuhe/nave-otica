/* NAVE Gestão · dados reais e entrada (login da loja + PIN da gerência).
   Lê o banco só para consulta. Não usa a sincronização do app das vendas (para não misturar o aparelho). */
(function () {
  'use strict';
  var HASH0 = location.hash || '';
  var EQ = [['juliana', 'Juliana', 'JU'], ['glaucia', 'Gláucia', 'GL'], ['sandi', 'Sandy', 'SA'], ['nicole', 'Nycole', 'NI'], ['gabriele', 'Gabriele', 'GA']];
  var GERS = { pai: ['pai', 'Synnuhê', 'SY'], mae: ['mae', 'Rubia', 'RU'] };
  /* 19/12/2026: as vendedoras também entram no computador com o PIN delas, numa visão sem as funções da gerência (modo equipe) */
  var EQG = { juliana: ['juliana', 'Juliana', 'JU'], glaucia: ['glaucia', 'Gláucia', 'GL'], sandi: ['sandi', 'Sandy', 'SA'], nicole: ['nicole', 'Nycole', 'NY'], gabriele: ['gabriele', 'Gabriele', 'GA'], simone: ['simone', 'Simone', 'SI'] };
  var hoje = new Date();
  var G = window.GES = { ano: hoje.getFullYear(), mesN: hoje.getMonth() + 1, mes: null, hoje: null, sede: null, quem: null, erroMes: '' };
  function emit() { try { semNumeros(); } catch (_) {} if (window.__naveRender) window.__naveRender(); }
  G.ehMesAtual = function () { var d = new Date(); return G.ano === d.getFullYear() && G.mesN === d.getMonth() + 1; };
  G.trocaMes = function (k) { var m = G.mesN + k, a = G.ano; if (m < 1) { m = 12; a--; } if (m > 12) { m = 1; a++; } var d = new Date(); if (a > d.getFullYear() || (a === d.getFullYear() && m > d.getMonth() + 1)) return; G.ano = a; G.mesN = m; G.mes = null; emit(); carregaMes(); };
  /* ---------- 23/12/2026: a Gestão nunca mostra número que não conseguiu conferir ----------
     Sessão caiu (venceu, foi encerrada ou o servidor recusou): pede o PIN de novo. Antes mostrava "R$ 0" e "Tudo em dia".
     Falha de internet: os números somem depois de 2 min sem conferir, com aviso no lugar. */
  var caiu = false, VALE = 120000;
  G.completo = function () { return !!(G.hoje && G.sede); };
  function sessaoCaiu(aviso) {
    if (caiu || !G.quem || document.getElementById('gesGate')) return;
    caiu = true; saiPin(); try { sessionStorage.removeItem('ges-quem'); } catch (_) {}
    G.mes = G.hoje = G.sede = null; cacheMes = {}; emit(); telaPin(typeof aviso === 'string' ? aviso : 'Sua sessão terminou. Digite o PIN para continuar.', G.quem[0]);
  }
  G.sessaoCaiu = sessaoCaiu;
  (function () { var N = window.NaveNuvem, a0 = N && N.api; if (!a0) return;
    N.api = function () { return a0.apply(N, arguments).catch(function (e) {
      if (e && e.status === 403 && /so_gerencia/.test(String(e.message)) && G.quem && GERS[G.quem[0]]) sessaoCaiu();
      throw e; }); }; })();
  /* 30 min sem tocar na Gestão: pede o PIN por cima da tela (Synnuhê, 28/12/2026). A hora do último toque fica na aba: vale também ao recarregar e ao acordar o computador */
  var PARADA = 18e5, K_TOQUE = 'ges-toque', toqueEm = 0;
  function toque() { var t = Date.now(); if (t - toqueEm < 5000 && t >= toqueEm) return; toqueEm = t; try { sessionStorage.setItem(K_TOQUE, String(t)); } catch (_) {} }
  function parada() { var t = toqueEm; try { t = +sessionStorage.getItem(K_TOQUE) || t; } catch (_) {} return !!t && Date.now() - t > PARADA; }
  G.toque = function () { if (!parada()) toque(); };
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (n) { document.addEventListener(n, function () { if (G.quem && parada() && !caiu) { sessaoCaiu('Gestão parada por 30 minutos. Digite o PIN para continuar.'); return; } if (G.quem) toque(); }, { capture: true, passive: true }); });
  function vigia() { if (document.visibilityState !== 'hidden' && G.quem && servidorPin() && parada()) { sessaoCaiu('Gestão parada por 30 minutos. Digite o PIN para continuar.'); return; }
    if (document.visibilityState !== 'hidden' && G.quem && servidorPin() && !window.NaveNuvem.sessaoPin()) sessaoCaiu(); }
  setInterval(vigia, 15000); document.addEventListener('visibilitychange', vigia);
  function semNumeros() { /* cobre as telas de visualização (cérebro, prédio, salas, Hoje) enquanto não houver dado conferido: a tela "Hoje" do kit mostrava vendas e pessoas INVENTADAS do protótipo */
    var sem = !!G.quem && !window.GES_EQUIPE && !G.completo() && !document.getElementById('gesGate') && /^(#\/(Sede|Main).*|#\/?|)$/.test(location.hash || '') && !(document.getElementById('fx') && document.getElementById('fx').offsetHeight);
    var d = document.getElementById('gesSem'); if (!sem) { if (d) d.remove(); return; }
    if (!d) { var st = document.createElement('style'); st.textContent = '#gesSem{position:fixed;inset:0;z-index:800;background:#EEF2FA;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.5;font:600 17px -apple-system,Inter,system-ui,sans-serif;color:#0E1628}#gesSem button{margin-top:12px;min-height:44px;padding:0 18px;border:0;border-radius:12px;background:#2563EB;color:#fff;font:700 15px inherit}';
      d = document.createElement('div'); d.id = 'gesSem'; d.appendChild(st); d.appendChild(document.createElement('span')); document.body.appendChild(d); }
    var t = G.erroHoje ? 'e' : 'c'; if (d.dataset.t === t) return; d.dataset.t = t;
    d.querySelector('span').innerHTML = G.erroHoje ? 'Não consegui conferir os números agora.<br><button type="button">Tentar de novo</button>' : 'Carregando os números da loja…';
    var b = d.querySelector('button'); if (b) b.onclick = function () { G.erroHoje = ''; semNumeros(); carregaHoje(); carregaMes(); };
  }
  setInterval(semNumeros, 500); window.addEventListener('hashchange', function () { setTimeout(semNumeros, 0); });
  var api = function (m, c, b) { return window.NaveNuvem.api(m, c, b); };
  var cacheMes = {};
  async function carregaMes() {
    var k = G.ano + '-' + G.mesN; if (cacheMes[k] && !G.ehMesAtual()) { G.mes = cacheMes[k]; emit(); return; }
    try { G.erroMes = ''; var r = await api('POST', 'rpc/ges_mes', { p_ano: G.ano, p_mes: G.mesN }); if (G.ano + '-' + G.mesN !== k) return; cacheMes[k] = r; G.mes = r; G.mesEm = Date.now(); }
    catch (e) { G.erroMes = 'Sem conexão com o banco. Tente de novo.'; if (G.ano + '-' + G.mesN === k && Date.now() - (G.mesEm || 0) > VALE) { G.mes = null; delete cacheMes[k]; } }
    emit();
  }
  function hhmm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function nomeDe(id) { var e = EQ.find(function (x) { return x[0] === id; }) || GERS[id]; return e ? e[1] : (id || '—'); }
  function iniDe(id) { var e = EQ.find(function (x) { return x[0] === id; }) || GERS[id]; return e ? e[2] : '··'; }
  async function carregaHoje() {
    try {
      var est = await api('GET', 'estado?chave=eq.loja&select=dados');
      var regs = await api('GET', 'registros?select=os,dados&order=atualizado_em.desc&limit=500');
      var sede = await api('POST', 'rpc/ges_sede', {});
      var cfg = await api('GET', 'nave_config?chave=eq.inicio_oficial&select=valor');
      var oficial = cfg && cfg[0] && cfg[0].valor ? +new Date(cfg[0].valor) : null;
      var L = (est && est[0] && est[0].dados) || {};
      var ini = new Date(); ini.setHours(0, 0, 0, 0); var t0 = +ini;
      var R = (regs || []).map(function (x) { return x.dados || {}; }).filter(function (r) { return !oficial || (+r.data || 0) >= oficial; });
      var deHoje = R.filter(function (r) { return (+r.data || 0) >= t0 && !r.semPag; });
      var log = (L.log || []).filter(function (x) { return +x[0] >= t0; });
      var st = L.st || {}; var fila = L.fila || EQ.map(function (e) { return e[0]; });
      var sit = function (id) { var v = st[id]; return v === 'pausa' ? 'pausa' : v === 'ocupada' ? 'atend' : v === 'pega' ? 'livre' : 'livre'; };
      var vez = fila.find(function (id) { return sit(id) === 'livre' && st[id] !== 'pega'; }) || fila.find(function (id) { return st[id] === 'pega'; }) || null;
      var ult = function (id) { var x = log.find(function (l) { return l[1] === id; }); return x ? x : null; };
      var people = fila.map(function (id) {
        var e = EQ.find(function (x) { return x[0] === id; }); if (!e) return null;
        var s0 = sit(id), u = ult(id), at = log.filter(function (l) { return l[1] === id && /assumiu/.test(l[2]); }).length;
        var vd = deHoje.filter(function (r) { return r.dona === id; }).length;
        return { i: e[2], name: e[1], role: 'Consultora de vendas', st: s0, note: u ? u[2].charAt(0).toUpperCase() + u[2].slice(1) + ' (' + hhmm(u[0]) + ')' : (s0 === 'livre' ? (id === vez ? 'É a vez dela' : 'Livre no balcão') : 'Sem registro hoje'), tag: id === vez ? 'na vez' : (st[id] === 'pega' ? 'pega +1' : '—'), at: at, vd: vd, meta: '—' };
      }).filter(Boolean);
      var vendido = deHoje.reduce(function (a, r) { return a + (+r.total || 0); }, 0);
      var recebido = deHoje.reduce(function (a, r) { return a + (r.pags || []).reduce(function (b, p) { return b + (+p.valor || 0); }, 0); }, 0);
      var lab = [], atras = 0, prontas = 0, valorParado = 0, agora = Date.now();
      R.forEach(function (r) { (r.fichas || []).forEach(function (f) {
        var dias = Math.floor((agora - (+r.data || agora)) / 864e5);
        if (f.st === 1 && dias > 10) { atras++; lab.push({ os: f.sub || r.os, cliente: (r.cli && r.cli.nome) || '', lente: f.produto || f.lente || 'Laboratório', vend: 'No laboratório · ' + nomeDe(r.dona), prazo: 'venda em ' + new Date(+r.data).toLocaleDateString('pt-BR'), status: 'Há ' + dias + ' dias', k: 'alerta' }); }
        else if (f.st === 2) { prontas++; lab.push({ os: f.sub || r.os, cliente: (r.cli && r.cli.nome) || '', lente: f.produto || 'Pronta na loja', vend: 'Pronta · ' + nomeDe(r.dona), prazo: '—', status: 'Pronta, aguardando retirada', k: 'pausa' }); }
      }); });
      (sede && sede.ss_a_entregar || []).slice(0, 12).forEach(function (o) { lab.push({ os: 'SS-OS ' + o.numero, cliente: o.cliente || '', lente: o.laboratorio || 'Histórico SS Ótica', vend: 'A entregar · ' + (o.funcionaria || ''), prazo: o.previsao || '—', status: 'A entregar (SS Ótica)', k: 'pausa' }); });
      var ocup = people.filter(function (p) { return p.st === 'atend'; });
      var filaAo = ocup.map(function (p) { var u = ult(EQ.find(function (e) { return e[1] === p.name; })[0]); var m = u && /cliente (.+)$/.exec(u[2]); return { cliente: m ? m[1] : 'Cliente', produto: u ? u[2] : 'Em atendimento', vendedora: p.name, tempo: u ? hhmm(u[0]) : '—', status: 'Em atendimento', k: 'atend' }; });
      G.hoje = { people: people, vez: vez ? nomeDe(vez) : '—', vendido: vendido, recebido: recebido, nVendas: deHoje.length, atendimentos: log.filter(function (l) { return /assumiu/.test(l[2]); }).length,
        atras: atras, prontas: prontas, lab: lab, fila: filaAo, clientesAgora: ocup.length, teste: !oficial,
        timeline: log.slice(0, 14).map(function (l) { return { h: hhmm(l[0]), t: nomeDe(l[1]) + ' ' + l[2] }; }),
        ssDia: sede ? +sede.ss_mesmo_dia_semana || 0 : 0 };
      G.sede = sede || null; G.erroHoje = ''; G.em = Date.now();
    } catch (e) { G.erroHoje = 'Sem conexão com o banco.'; if (Date.now() - (G.em || 0) > VALE) G.hoje = G.sede = null; }
    emit();
  }
  function SSPODE() { return !!(G.quem && GERS[G.quem[0]] && !document.getElementById('gesGate')); }
/* 28/12/2026 (Synnuhê): a cópia das vendas do SS parou em 23/12 e a Gestão não avisava. Faixa enquanto as vendas do SS não estiverem em dia ou não der para conferir. */
var SSR={SEM_LOGIN:'O SS Ótica saiu do login no computador.',ESTRUTURA_MUDOU:'A tela do SS mudou.',DIVERGENCIA:'Os totais não bateram com o SS, então nada foi copiado.',DADOS_AUSENTES:'Faltaram dados em alguma venda.',INTERROMPIDA:'A leitura do SS foi interrompida.'},ssOk=0,ssMini=false;
function pintaSS(t){var d=document.getElementById('avSS');if(!t){if(d)d.remove();return;}
  if(!d){d=document.createElement('button');d.id='avSS';d.type='button';d.style.cssText='position:fixed;left:50%;bottom:calc('+(innerWidth<900?76:12)+'px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:905;width:max-content;max-width:min(680px,92vw);box-sizing:border-box;border:0;border-radius:16px;padding:12px 18px;background:#B45309;color:#fff;font:600 14px/1.4 -apple-system,Inter,system-ui,sans-serif;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer';d.onclick=function(){ssMini=!ssMini;pintaSS(d.dataset.t);};document.body.appendChild(d);}
  d.dataset.t=t;d.textContent=ssMini?'⚠ Vendas do SS desatualizadas':'⚠ '+t;}
async function veSS(){if(document.hidden)return;if(!SSPODE()){pintaSS('');return;}
  try{var s=await window.NaveNuvem.api('POST','rpc/ss_situacao',{});if(!s||typeof s.em_dia!=='boolean')throw 0;ssOk=Date.now();if(!SSPODE())return;
    if(s.em_dia){ssMini=false;pintaSS('');return;}var u=s.ultima?new Date(s.ultima):null;
    pintaSS('Vendas do SS desatualizadas. '+(u?'Última cópia: '+u.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' às '+u.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'. ':'Ainda não há cópia registrada. ')+(SSR[s.motivo]?SSR[s.motivo]+' ':'')+'Metas, ranking e totais podem estar incompletos.');}
  catch(e){if(Date.now()-ssOk>12e4)pintaSS('Não consegui conferir se as vendas do SS estão em dia.');}}
setInterval(veSS,6e4);document.addEventListener('visibilitychange',veSS);
  G.veSS = veSS; var ssViu = false; setInterval(function () { var p = SSPODE(); if (p !== ssViu) { ssViu = p; veSS(); } }, 700);
  /* valores que todas as telas usam (selo, usuário) */
  var REAIS = { 'Mes.dc.html': 'Dados reais · histórico SS Ótica', 'Main.dc.html': 'Ao vivo · NAVE', 'Sede.dc.html': 'Dados reais' };
  window.__gesGlobais = function (tela) { var q = G.quem || GERS.pai; return { __badge: REAIS[tela] || 'Dados de exemplo (tela em construção)', __ini: q[2], __nome: q[1] }; };
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b && b.textContent.trim() === 'Sair') { e.preventDefault(); sairGer(); } }, true);
  function sairGer() { if (!confirm('Sair da gestão neste aparelho? Para entrar de novo vai pedir e-mail, senha e PIN.')) return; saiPin(); try { localStorage.removeItem('ges-chave'); sessionStorage.removeItem('ges-quem'); localStorage.removeItem('nave-nuvem-sessao'); } catch (_) {} try { window.NaveNuvem.sair(); } catch (_) {} location.replace(location.pathname); }

  /* ---------- entrada: login da loja (se precisar) + PIN da gerência ---------- */
  function sha256(m){var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var b=Array.from(new TextEncoder().encode(m)),l=b.length*8;b.push(0x80);while(b.length%64!==56)b.push(0);for(var i=7;i>=0;i--)b.push(i>3?0:(l>>>(i*8))&255);
    var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];var r=function(x,n){return (x>>>n)|(x<<(32-n));};
    for(var o=0;o<b.length;o+=64){var w=new Array(64);for(i=0;i<16;i++)w[i]=(b[o+i*4]<<24)|(b[o+i*4+1]<<16)|(b[o+i*4+2]<<8)|b[o+i*4+3];
      for(i=16;i<64;i++){var s0=r(w[i-15],7)^r(w[i-15],18)^(w[i-15]>>>3),s1=r(w[i-2],17)^r(w[i-2],19)^(w[i-2]>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)|0;}
      var a=H[0],bb=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];for(i=0;i<64;i++){var S1=r(e,6)^r(e,11)^r(e,25),ch=(e&f)^(~e&g),t1=(h+S1+ch+K[i]+w[i])|0,S0=r(a,2)^r(a,13)^r(a,22),mj=(a&bb)^(a&c)^(bb&c),t2=(S0+mj)|0;h=g;g=f;f=e;e=(d+t1)|0;d=c;c=bb;bb=a;a=(t1+t2)|0;}
      var v=[a,bb,c,d,e,f,g,h];H=H.map(function(x,i){return (x+v[i])|0;});}
    return H.map(function(x){return (x>>>0).toString(16).padStart(8,'0');}).join('');}
  var CSS = '#gesGate{position:fixed;inset:0;z-index:9999;background:radial-gradient(900px 600px at 8% -8%,#DCE8FF 0,transparent 60%),radial-gradient(700px 520px at 100% 0,#F4E7FF 0,transparent 60%),#EEF2FA;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#0E1628}' +
    '#gesGate .cx{background:rgba(255,255,255,.75);border:1px solid rgba(255,255,255,.9);border-radius:28px;padding:32px;width:min(420px,92vw);box-shadow:0 10px 40px rgba(30,50,110,.14);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px)}' +
    '#gesGate h1{margin:0;font-size:30px;font-weight:900;letter-spacing:-1px}#gesGate h1 b{color:#2563EB}#gesGate p{color:#4A5670;margin:8px 0 20px;font-size:15px}' +
    '#gesGate button{min-height:48px;border-radius:14px;border:1px solid rgba(14,22,40,.08);background:#fff;color:#0E1628;font:700 16px inherit;cursor:pointer;padding:0 16px}#gesGate .on{background:#2563EB;color:#fff;border-color:#2563EB}' +
    '#gesGate input{width:100%;box-sizing:border-box;min-height:48px;border-radius:14px;border:1px solid rgba(14,22,40,.1);background:#fff;color:#0E1628;padding:0 14px;font:16px inherit;margin:6px 0 12px}' +
    '#gesGate .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}#gesGate .kp{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}#gesGate .dots{font:900 30px monospace;letter-spacing:12px;text-align:center;min-height:40px;color:#2563EB}#gesGate .err{color:#D93A4A;font-weight:700;min-height:20px;font-size:14px}';
  function gate(html) { var g = document.getElementById('gesGate'); if (!g) { var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); g = document.createElement('div'); g.id = 'gesGate'; document.body.appendChild(g); } g.innerHTML = '<div class="cx"><h1>NAVE <b>GESTÃO</b></h1>' + html + '</div>'; return g; }
  function telaLogin(msg) {
    gate('<p>Entre com o login da loja (o mesmo do app). Em computador de outra pessoa, saia da conta ao terminar.</p><input id="gE" type="email" placeholder="E-mail" autocomplete="username"><input id="gS" type="password" placeholder="Senha" autocomplete="current-password"><div class="err" id="gErr">' + (msg || '') + '</div><button class="on" id="gOk" style="width:100%">Entrar</button><a href="#" id="gEsq" style="display:block;text-align:center;margin-top:14px;font-size:14px;color:#2563EB;font-weight:700">Esqueci a senha</a>');
    document.getElementById('gEsq').onclick = function (e) { e.preventDefault(); telaEsqueci(document.getElementById('gE').value.trim()); };
    document.getElementById('gOk').onclick = async function () { try { await window.NaveNuvem.entrar(document.getElementById('gE').value.trim(), document.getElementById('gS').value); comecar(); } catch (e) { document.getElementById('gErr').textContent = 'E-mail ou senha não conferem.'; } };
  }
  var PINH = null;
  /* Fase 2 (21/12/2026): o PIN é conferido no servidor (pin_entrar → sessão). Com o banco antigo, segue o jeito de antes (PINH). */
  var servidorPin = function () { var N = window.NaveNuvem; return !!(N && N.modoServidor && N.modoServidor()); };
  async function confPin(q, p) {
    var N = window.NaveNuvem, r = N && N.entrarPin ? await N.entrarPin(p, q) : { indisponivel: true };
    if (r.ok) return { ok: true };
    if (!r.indisponivel) return { ok: false, msg: ({ bloqueado: 'Muitas tentativas erradas: o PIN ficou bloqueado por um tempo.', sem_acesso: 'Este aparelho saiu do login da loja.' })[r.erro] || 'PIN incorreto.' };
    if (servidorPin()) return { ok: false, msg: 'Sem conexão para conferir o PIN. Tente de novo.' };
    var h = PINH && PINH[q]; return h && sha256(h[0] + ':' + p) === h[1] ? { ok: true } : { ok: false, msg: 'PIN incorreto.' };
  }
  function saiPin() { try { window.NaveNuvem.sairPin && window.NaveNuvem.sairPin(); } catch (_) {} }
  async function telaPin(aviso, de) {
    PINH = {};
    if (!servidorPin()) try { var L = await api('GET', 'pessoas_pin?select=id,sal,hash&id=in.(pai,mae,' + Object.keys(EQG).join(',') + ')'); (L || []).forEach(function (x) { PINH[x.id] = [x.sal, x.hash]; }); }
    catch (e) { var m = String(e && e.message); if (/ 403 |permission denied|42501/.test(m)) { /* banco novo: o resumo dos PINs não sai mais do servidor */ }
      else if (/401|login/.test(m)) { telaLogin(); return; } else { gate('<p>Sem conexão com o banco. Confira a internet e recarregue a página.</p>'); return; } }
    var temPin = function (q) { return servidorPin() || !Object.keys(PINH).length || !!PINH[q]; };
    var quem = de || 'pai', pin = '';
    var desenha = function (err) {
      gate('<p>Quem está entrando?</p><div class="row"><button id="gPai" class="' + (quem === 'pai' ? 'on' : '') + '">Synnuhê</button><button id="gMae" class="' + (quem === 'mae' ? 'on' : '') + '">Rubia</button></div>' +
        '<p style="margin:14px 0 6px;font-size:13px;font-weight:700">Equipe (cupom fiscal, OS, clientes e estoque)</p><div class="row" style="grid-template-columns:1fr 1fr 1fr">' + Object.keys(EQG).map(function (k) { return '<button data-eq="' + k + '" class="' + (quem === k ? 'on' : '') + '" style="min-height:42px;font-size:14px">' + EQG[k][1] + '</button>'; }).join('') + '</div>' +
        '<div class="dots">' + '●'.repeat(pin.length) + '○'.repeat(4 - pin.length) + '</div><div class="err">' + (err || '') + '</div><div class="kp">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(function (k) { return k === '' ? '<span></span>' : '<button data-k="' + k + '">' + k + '</button>'; }).join('') + '</div>');
      document.getElementById('gPai').onclick = function () { quem = 'pai'; pin = ''; desenha(); };
      document.getElementById('gMae').onclick = function () { quem = 'mae'; pin = ''; desenha(); };
      [].forEach.call(document.querySelectorAll('#gesGate [data-eq]'), function (b) { b.onclick = function () { quem = b.dataset.eq; pin = ''; desenha(temPin(quem) ? '' : EQG[quem][1] + ' ainda não tem PIN.'); }; });
      [].forEach.call(document.querySelectorAll('#gesGate [data-k]'), function (b) { b.onclick = function () { tecla(b.dataset.k); }; });
      var cxG = document.querySelector('#gesGate .cx'), sc = document.createElement('a'); sc.href = '#'; sc.textContent = 'Computador de outra pessoa? Sair da conta da loja'; sc.style.cssText = 'display:block;text-align:center;margin-top:14px;font-size:13px;color:#8A95AB;text-decoration:underline';
      sc.onclick = function (e) { e.preventDefault(); saiPin(); try { localStorage.removeItem('ges-chave'); sessionStorage.removeItem('ges-quem'); localStorage.removeItem('nave-nuvem-sessao'); } catch (_) {} try { window.NaveNuvem.sair(); } catch (_) {} location.reload(); }; cxG.appendChild(sc);
    };
    var conferindo = false;
    var tecla = function (k) { if (conferindo) return; if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
      if (pin.length === 4) { var p = pin, q = quem; conferindo = true; desenha('Conferindo…');
        confPin(q, p).then(function (r) { conferindo = false;
          if (r.ok && caiu) { voltou(q, p, de); return; }
          if (r.ok) { toqueEm = 0; toque(); entra(q); try { sessionStorage.setItem('ges-quem', q); } catch (_) {} guardaChave(q, p); abrir(); return; }
          pin = ''; desenha(r.msg); }); return; }
      desenha(); };
    document.addEventListener('keydown', function kd(e) { if (!document.getElementById('gesGate')) { document.removeEventListener('keydown', kd); return; } if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === 'Backspace') tecla('⌫'); });
    desenha(aviso);
  }
  /* voltou depois de a sessão cair: a mesma pessoa com algo digitado continua na tela; nos outros casos a página recarrega limpa */
  async function voltou(q, p, de) {
    toqueEm = 0; toque();
    var digitando = [].some.call(document.querySelectorAll('#fx input,#fx textarea'), function (i) { return i.type !== 'date' && i.type !== 'month' && i.type !== 'checkbox' && i.value && i.value !== i.defaultValue; });
    entra(q); try { sessionStorage.setItem('ges-quem', q); } catch (_) {}
    var g = document.querySelector('#gesGate .cx p'); if (g) g.textContent = 'Abrindo…';
    await Promise.race([Promise.resolve(guardaChave(q, p)), new Promise(function (ok) { setTimeout(ok, 3000); })]);
    if (q !== de || !digitando) { location.reload(); return; }
    caiu = false; document.getElementById('gesGate').remove(); if (!window.GES_EQUIPE) { carregaMes(); carregaHoje(); }
  }
  /* 20/12/2026: chave do aparelho para os relatórios (Litz Cam) não pedirem o PIN de novo. Só Synnuhê/Rubia; modo equipe apaga. */
  function guardaChave(q, pin) { try { localStorage.removeItem('ges-chave'); } catch (_) {} if (!GERS[q]) return;
    return api('POST', 'rpc/ges_chave_criar', { p_por: q, p_pin: pin }).then(function (c) { if (typeof c === 'string' && c.length > 20) try { localStorage.setItem('ges-chave', JSON.stringify({ q: q, c: c })); } catch (_) {} }).catch(function () {}); }
  function entra(q) { if (GERS[q]) { G.quem = GERS[q]; window.GES_EQUIPE = null; } else { G.quem = EQG[q]; window.GES_EQUIPE = { id: q, nome: EQG[q][1] }; } }
  function abrir() { var g = document.getElementById('gesGate'); if (g) g.remove(); semNumeros(); if (window.__naveStart) window.__naveStart();
    if (window.GES_EQUIPE) { var ib = document.getElementById('gIAbtn'); if (ib) ib.remove(); setTimeout(function () { if (window.GESFX) window.GESFX.abre('notas'); }, 50); return; }
    carregaMes(); carregaHoje(); setInterval(function () { if (document.visibilityState !== 'hidden') { carregaHoje(); if (G.ehMesAtual()) carregaMes(); } }, 20000); }
  /* ---------- esqueci a senha: link por e-mail (Supabase) → volta aqui → a pessoa digita a senha nova ---------- */
  var SB = 'https://ypysfxtfwxjsnwfktivj.supabase.co', SBK = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11';
  function telaEsqueci(em) {
    gate('<p>Digite o e-mail da conta da loja. Vamos mandar um link para você criar uma senha nova.</p><input id="gE" type="email" placeholder="E-mail" autocomplete="username" value="' + String(em || '').replace(/"/g, '') + '"><div class="err" id="gErr"></div><button class="on" id="gOk" style="width:100%">Enviar o link</button><a href="#" id="gVolta" style="display:block;text-align:center;margin-top:14px;font-size:14px;color:#4A5670">‹ Voltar</a>');
    document.getElementById('gVolta').onclick = function (e) { e.preventDefault(); telaLogin(); };
    document.getElementById('gOk').onclick = async function () { var e = document.getElementById('gE').value.trim(), er = document.getElementById('gErr'); if (!/@/.test(e)) { er.textContent = 'Digite o e-mail.'; return; }
      er.textContent = 'Enviando…'; try { var r = await fetch(SB + '/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + '/gestao/'), { method: 'POST', headers: { apikey: SBK, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e }) });
        if (!r.ok && r.status !== 429) throw 0; gate('<p>Pronto! Se esse e-mail for da conta da loja, chega um link em alguns minutos (olhe também o spam). Abra o link <b>neste mesmo aparelho</b> e crie a senha nova.</p><button class="on" id="gOk" style="width:100%">Voltar ao login</button>'); document.getElementById('gOk').onclick = function () { telaLogin(); }; }
      catch (x) { er.textContent = 'Não consegui enviar. Confira a internet e tente de novo.'; } };
  }
  function telaNovaSenha(tk) {
    gate('<p>Crie a senha nova da conta da loja (mínimo 8 caracteres). Ela vale também no app das vendas.</p><input id="gS" type="password" placeholder="Senha nova" autocomplete="new-password"><input id="gS2" type="password" placeholder="Repita a senha nova" autocomplete="new-password"><div class="err" id="gErr"></div><button class="on" id="gOk" style="width:100%">Salvar senha nova</button>');
    document.getElementById('gOk').onclick = async function () { var a = document.getElementById('gS').value, b = document.getElementById('gS2').value, er = document.getElementById('gErr');
      if (a.length < 8) { er.textContent = 'Use pelo menos 8 caracteres.'; return; } if (a !== b) { er.textContent = 'As duas não bateram.'; return; }
      er.textContent = 'Salvando…'; try { var r = await fetch(SB + '/auth/v1/user', { method: 'PUT', headers: { apikey: SBK, Authorization: 'Bearer ' + tk.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: a }) }), j = await r.json().catch(function () { return {}; });
        if (!r.ok) { er.textContent = /same|different/i.test(j.msg || j.error_description || '') ? 'Escolha uma senha diferente da antiga.' : /weak|short|length/i.test(j.msg || '') ? 'Senha fraca demais. Use letras e números.' : 'O link expirou. Peça outro em "Esqueci a senha".'; return; }
        try { localStorage.setItem('nave-nuvem-sessao', JSON.stringify({ access: tk.access_token, refresh: tk.refresh_token, expira: Date.now() + (+tk.expires_in || 3600) * 1000, email: j.email })); } catch (_) {}
        location.replace(location.pathname); } catch (x) { er.textContent = 'Sem internet. Tente de novo.'; } };
  }
  function comecar() {
    var hs = HASH0; HASH0 = ''; if (/type=recovery/.test(hs) && /access_token=/.test(hs)) { var tk = {}; hs.replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); tk[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); }); try { history.replaceState(null, '', location.pathname); } catch (_) {} telaNovaSenha(tk); return; }
    if (/error_description=/.test(hs)) { try { history.replaceState(null, '', location.pathname); } catch (_) {} telaLogin('O link expirou ou já foi usado. Peça outro em "Esqueci a senha".'); return; }
    if (!window.NaveNuvem || !window.NaveNuvem.status().logado) { telaLogin(); return; }
    var q = null; try { q = sessionStorage.getItem('ges-quem'); } catch (_) {}
    /* banco novo sem sessão válida (expirou ou outra aba): pede o PIN de novo em vez de abrir telas que o servidor vai negar */
    if (q && (GERS[q] || EQG[q]) && !(servidorPin() && (!window.NaveNuvem.sessaoPin() || parada()))) { if (!sessionStorage.getItem(K_TOQUE)) toque(); entra(q); abrir(); } else { if (q && parada()) saiPin(); telaPin(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comecar); else comecar();
})();
