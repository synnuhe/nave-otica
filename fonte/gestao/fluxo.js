/* NAVE Gestão · telas do nosso fluxo dentro do kit do Vini (14/12/2026).
   Abre por cima da Gestão, no visual claro em vidro: Painel, Fluxo de vendas, Horários, Quem mexeu, OS, WhatsApp,
   Equipe e metas e Atacado. Os links "#fx-…" do menu de cima e das salas do prédio/planta abrem estas telas. */
(function () {
  'use strict';
  var EQ = [['juliana', 'Juliana', '#2563EB'], ['glaucia', 'Gláucia', '#DB2777'], ['sandi', 'Sandy', '#D97706'], ['nicole', 'Nycole', '#7C3AED'], ['gabriele', 'Gabriele', '#059669'], ['simone', 'Simone', '#0EA5E9']];
  var GER = { pai: ['pai', 'Synnuhê', '#0E1628'], mae: ['mae', 'Rúbia', '#9333EA'] };
  var TELAS = [['painel', 'Painel', '📊'], ['corrida', 'Corrida de vendas', '🏁'], ['vivo', 'Ao vivo', '⚡'], ['fluxo', 'Fluxo de vendas', '🧾'], ['horas', 'Horários', '🕘'], ['mexeu', 'Quem mexeu', '🛡️'], ['os', 'Ordem de serviço', '🔬'], ['wa', 'WhatsApp', '💬'], ['clientes', 'Todos os clientes', '👥'], ['varejo', 'Varejo', '🛍️'], ['receitas', 'Receitas vencendo', '👓'], ['estoque', 'Estoque', '🗄️'], ['equipe', 'Equipe e metas', '🏆'], ['ia', 'IA da equipe', '✨'], ['atac', 'Atacado', '📦'],
    ['produtos', 'Produtos', '👓'], ['relatorios', 'Relatórios', '📑'], ['patrimonio', 'Controle patrimonial', '🪑'], ['comissoes', 'Gestão de comissões', '💵'], ['cadastros', 'Cadastros', '🗂️'], ['metas', 'Metas do mês', '🎯'], ['pin', 'Trocar meu PIN', '🔐'], ['financeiro', 'Financeiro', '💰'], ['caixa', 'Caixa do dia', '💵'], ['acessos', 'Equipe e permissões', '🔐'], ['fornecedores', 'Fornecedores e laboratórios', '🚚'], ['triagem', 'Triagem CNPJ', '🏢'], ['inicio', 'Início', '🏠'], ['vendas', 'Vendas por período', '🧾'], ['tarefas', 'Tarefas da equipe', '📋'], ['escala', 'Escala e almoço', '📅'], ['notas', 'Notas fiscais', '🧾'], ['relatorio', 'Relatório diário da loja', '🎥']];
  /* 14/12/2026: menu nas áreas do SS que a Rúbia pediu; as telas já feitas ficam dentro de cada área ('k:' = tela do kit) */
  var AREAS_G = [['painel', 'Painel', '📊', ['painel']], ['clientes', 'Clientes', '👥', ['clientes', 'varejo', 'receitas', 'atac', 'wa']], ['produtos', 'Produtos', '👓', ['produtos']], ['os', 'Ordem de serviço', '🔬', ['os']],
    ['vendas', 'Vendas', '💳', ['vendas', 'vivo', 'fluxo', 'corrida', 'metas', 'relatorio']], ['relatorios', 'Relatórios', '📑', ['relatorios', 'horas', 'mexeu', 'equipe', 'ia', 'k:Mes']], ['financeiro', 'Financeiro', '💰', ['financeiro', 'caixa', 'notas']],
    ['estoque', 'Estoque', '🗄️', ['estoque']], ['patrimonio', 'Controle patrimonial', '🪑', ['patrimonio']], ['comissoes', 'Gestão de comissões', '💵', ['comissoes']], ['cadastros', 'Cadastros', '🗂️', ['cadastros', 'pin', 'acessos', 'fornecedores', 'triagem']]];
  /* 19/12/2026: modo equipe (vendedora entrou com o PIN dela no computador): só cupom fiscal, OS, clientes, produtos e estoque */
  var AREAS_EQ = [['notas', 'Cupom fiscal', '🧾', ['notas']], ['os', 'Ordem de serviço', '🔬', ['os']], ['clientes', 'Clientes', '👥', ['clientes', 'varejo', 'receitas']], ['produtos', 'Produtos', '👓', ['produtos']], ['estoque', 'Estoque', '🗄️', ['estoque']]];
  var EQ_OK = ['notas', 'os', 'clientes', 'varejo', 'receitas', 'produtos', 'estoque'];
  var eqMode = function () { return !!window.GES_EQUIPE; };
  var AREAS = AREAS_G; var modo = function () { AREAS = eqMode() ? AREAS_EQ : AREAS_G; };
  var KIT = { Mes: 'Mês (histórico)', Financeiro: 'Financeiro', Acesso: 'Equipe e permissões', Fornecedores: 'Fornecedores', Triagem: 'Triagem CNPJ' };
  var DENTRO = { receitas: 'varejo' }, visivel = function (x) { return !DENTRO[x]; };   /* telas que abrem de dentro de outra */
  var areaDe = function (t) { return AREAS.find(function (a) { return a[3].indexOf(t) >= 0; }) || AREAS[0]; };
  var nomeT = function (t) { if (t.indexOf('k:') === 0) return KIT[t.slice(2)]; var x = TELAS.find(function (y) { return y[0] === t; }); return x ? x[1] : t; };
  var hrefT = function (t) { return t.indexOf('k:') === 0 ? '#/' + t.slice(2) : '#fx-' + t; };
  var api = function (m, c, b) { return window.NaveNuvem.api(m, c, b); };
  var $ = function (i) { return document.getElementById(i); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var R = function (v, c) { return 'R$ ' + (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: c ? 2 : 0 }); };
  var norm = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hm = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var dia = function (d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function pessoa(id) { id = norm(id).split(' ')[0]; if (id === 'sandy') id = 'sandi'; if (id === 'nycole' || id === 'nicoly') id = 'nicole'; if (id === 'gabriela') id = 'gabriele'; if (id === 'synnuhe') id = 'pai'; if (id === 'rubia') id = 'mae';
    var e = EQ.find(function (x) { return x[0] === id; }) || GER[id]; return e ? { id: e[0], nome: e[1], cor: e[2] } : { id: id || '?', nome: id || '—', cor: '#64748B' }; }
  var F = { tela: null, d: new Date(), quem: '', per: 'hoje', q: '', osf: 'todas' };
  F.d.setHours(0, 0, 0, 0);

  var CSS = '#fx table.esc td,#fx table.esc th{text-align:center;padding:4px 3px}#fx table.esc td:first-child{text-align:left;white-space:nowrap}#fx table.esc tr.dom td{background:rgba(14,22,40,.04);color:#8A95AB;font-size:12.5px}#fx table.esc tr.hj td{background:rgba(37,99,235,.06)}#fx .ef{min-width:62px;height:32px;border-radius:10px;border:1px solid rgba(14,22,40,.1);background:#fff;color:#B8C0D0;font:700 12.5px -apple-system,system-ui;cursor:pointer}#fx .ef.on{background:#2563EB;color:#fff;border-color:#2563EB}#fx .eav{margin-top:12px;padding:10px 14px;border-radius:12px;background:#FFF4D6;color:#7A5400;font-size:13.5px}#fx .eav.ok{background:rgba(5,150,105,.1);color:#047857}#fx .eal{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}#fx .ealc{border:1px solid rgba(14,22,40,.1);border-radius:14px;padding:12px;background:#fff}#fx .ealc h3{margin:0 0 8px;font-size:15px}#fx .ealc h3 small{color:#93650B;font-weight:600}#fx .ear{display:flex;align-items:center;gap:8px;padding:5px 0;border-top:1px solid rgba(14,22,40,.06)}#fx .ear b{flex:1}#fx .eno{width:24px;color:#5B6478;font-weight:800}#fx .emv{width:30px;height:30px;border-radius:9px;border:1px solid rgba(14,22,40,.12);background:#fff;cursor:pointer}#fx .emv:disabled{opacity:.3}#fx .lcbig{width:100%;min-height:48px;font-size:16px;padding:0 16px;border-radius:14px;box-sizing:border-box}#fx button.kf{text-align:left;font:inherit;color:inherit;cursor:pointer;border:1px solid transparent}#fx button.kf:hover{border-color:rgba(37,99,235,.35)}#fx button.kf.on{border-color:#2563EB;box-shadow:0 0 0 3px rgba(37,99,235,.15)}#fx .cmf{margin-left:6px;width:28px;height:28px;border-radius:8px;border:1px solid rgba(37,99,235,.3);background:#fff;color:#2563EB;font-size:14px;cursor:pointer;vertical-align:middle;transition:transform .15s}#fx .cmf.on{background:#2563EB;color:#fff;transform:rotate(180deg)}#fx .cmb{display:inline-flex;align-items:center;gap:6px;border:0;background:none;padding:4px 6px 4px 0;font:inherit;color:inherit;cursor:pointer;border-radius:10px}#fx .cmb:hover b{color:#2563EB;text-decoration:underline}#fx .cmseta{display:inline-block;width:14px;color:#2563EB;font-size:13px;transition:transform .15s}#fx .cmb.on .cmseta{transform:rotate(90deg)}#fx .tcm tr.rh>td{max-width:0;white-space:normal}#fx .cmdt{padding:10px 4px 6px;white-space:normal}#fx .cmh{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-bottom:8px}#fx .cmh>span:not(.tbx){color:#4A5670;font-size:13.5px}#fx .cmt{width:100%;background:#fff;border:1px solid rgba(14,22,40,.1);border-radius:12px;border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums;font-size:13.5px}#fx .cmt th,#fx .cmt td{padding:7px 6px;border-top:1px solid rgba(14,22,40,.07);text-align:right;white-space:nowrap;vertical-align:top}#fx .cmt thead th{border-top:0;font-size:11.5px;color:#5B6478}#fx .cmt td:first-child,#fx .cmt th:first-child{text-align:left}#fx .cmt .pl.a{background:rgba(124,58,237,.12);color:#6D28D9}@media(max-width:600px){#fx .tcm tr.rh{padding:0}#fx .tcm tr.rh>td{display:block;max-width:none}#fx .cmt{font-size:12.5px}}#fx .tcm td{vertical-align:middle;white-space:nowrap}#fx .so-m{display:none}#fx .rb{display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}#fx .rb .pl{border:0;cursor:pointer;padding:8px 12px;font-family:inherit}#fx .rh>td{background:rgba(37,99,235,.05)}#fx .rf p{margin:0 0 8px;line-height:1.4}#fx .rf small{color:#5B6478}#fx .rf h3{margin:0 0 8px;font-size:13px;color:#4A5670}#fx .ri{margin:0 0 10px;line-height:1.4}#fx .rx{margin:6px 0 4px;background:#fff;border:1px solid rgba(14,22,40,.1);border-radius:12px;border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums}#fx .rx th,#fx .rx td{text-align:center;padding:7px 4px;border-top:1px solid rgba(14,22,40,.07);white-space:nowrap}#fx .rx tr:first-child th{border-top:0;font-size:11.5px;color:#5B6478}#fx .rx th:first-child{text-align:left;padding-left:10px;color:#1D4ED8;font-size:13px;font-weight:800}#fx .rx th i{font-style:normal;font-weight:600;font-size:11.5px;color:#5B6478}#fx .rx td{font-size:14.5px;font-weight:700}#fx .rg{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr);gap:18px}#fx .rg>div{overflow-wrap:anywhere}#fx .rg>div+div{max-height:420px;overflow:auto}@media(max-width:600px){#fx .so-m{display:block;color:#5B6478;margin-top:2px}#fx .rg{grid-template-columns:1fr}#fx .rb{flex-direction:column;align-items:stretch;text-align:center}#fx .rh>td{max-width:0}#fx .tcm,#fx .tcm tbody{display:block}#fx .tcm thead,#fx .tcm .vza{display:none}#fx .tcm tr{display:block;padding:12px 0;border-top:1px solid rgba(14,22,40,.1)}#fx .tcm td{display:flex;justify-content:space-between;align-items:center;gap:10px;border:0;padding:4px 2px;text-align:right}#fx .tcm td[data-l]::before{content:attr(data-l);color:#5B6478;font-weight:600;text-align:left}#fx .tcm td:first-child{justify-content:flex-start;font-size:15px}#fx .tpc input{width:74px!important}#fx .tpc th{white-space:normal}#fx .tpc td:first-child{white-space:nowrap}#fx .tpc .pl{white-space:normal;border-radius:10px;padding:2px 6px}#fx .c.rk{grid-column:span 4;padding:12px 10px}#fx .rk small,#fx .rk em{font-size:11.5px}#fx [data-rl] td:nth-child(2) .pl,#fx .rt .pl{white-space:normal;border-radius:10px}}' + '@media(max-width:600px){#fx #fxTop .bar input[type=date]{width:calc(50% - 26px)!important}#fx #fxTop .bar input.q:not([type=date]){width:100%}#fx .k b{font-size:20px}}' + '#fx .tbx{display:inline-flex;gap:6px;margin-left:auto}#fx .tbx button{border:1px solid rgba(14,22,40,.1);background:#fff;border-radius:9px;padding:5px 10px;font:700 12px -apple-system,system-ui;color:#4A5670;cursor:pointer}#fx .tbx button:hover{border-color:#2563EB;color:#2563EB}#fx tfoot th{background:rgba(37,99,235,.06);font-weight:800;border-top:2px solid rgba(14,22,40,.1)}#fx h2{width:100%}' + '#fx .gr3{grid-column:span 12;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}#fx .gr3 .tl3{grid-column:auto;display:flex;flex-direction:column;gap:6px;text-decoration:none;color:#0E1628;padding:16px 18px;min-height:96px;transition:transform .15s,box-shadow .15s}#fx .gr3 .tl3:hover{transform:translateY(-2px);box-shadow:0 14px 34px rgba(30,50,110,.14)}#fx .tl3 span{font-size:26px;line-height:1}#fx .tl3 b{font-size:16px;font-weight:800}#fx .tl3 small{color:#6B7690;font-size:13px;line-height:1.35}@media(max-width:600px){#fx .gr3{grid-template-columns:1fr 1fr;gap:8px}#fx .gr3 .tl3{padding:12px;min-height:84px}#fx .tl3 b{font-size:14.5px}#fx .tl3 small{font-size:12px}}' + '#fx .btn{min-height:40px;padding:0 18px;border:0;border-radius:12px;background:#2563EB;color:#fff;font:750 14.5px -apple-system,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 12px rgba(37,99,235,.22)}#fx .btn:active{transform:scale(.98)}#fx{position:fixed;inset:0;z-index:900;overflow:auto;-webkit-overflow-scrolling:touch;color:#0E1628;font:15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;' +
    'background:radial-gradient(900px 600px at 8% -8%,#DCE8FF 0,transparent 60%),radial-gradient(700px 520px at 100% 0,#F4E7FF 0,transparent 60%),radial-gradient(800px 600px at 60% 110%,#E2F4F1 0,transparent 60%),#EEF2FA}' +
    '#fx *{box-sizing:border-box}#fx .tp{position:sticky;top:0;z-index:3;background:rgba(238,242,250,.72);backdrop-filter:saturate(1.6) blur(20px);-webkit-backdrop-filter:saturate(1.6) blur(20px);border-bottom:1px solid rgba(14,22,40,.07)}' +
    '#fx .tp1{max-width:1240px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 12px) 16px 8px;display:flex;align-items:center;gap:12px}' +
    '#fx .bk{border:1px solid rgba(14,22,40,.08);background:rgba(255,255,255,.8);border-radius:12px;min-height:38px;padding:0 14px;font:700 14px inherit;color:#0E1628;cursor:pointer}' +
    '#fx h1{margin:0;font-size:22px;letter-spacing:-.5px}#fx .sp{flex:1}' +
    '#fx nav{max-width:1240px;margin:0 auto;padding:0 16px 10px;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}#fx nav::-webkit-scrollbar{display:none}' +
    '#fx nav a{white-space:nowrap;text-decoration:none;color:#4A5670;font-weight:650;font-size:14px;padding:7px 12px;border-radius:999px;border:1px solid transparent}#fx nav a.on{background:#fff;color:#0E1628;border-color:rgba(37,99,235,.3);box-shadow:0 2px 8px rgba(37,99,235,.12)}' +
    '#fx main{max-width:1240px;margin:0 auto;padding:16px 16px 60px;display:grid;gap:14px;grid-template-columns:repeat(12,1fr)}' +
    '#fx .c{grid-column:span 12;background:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.9);border-radius:22px;padding:18px;box-shadow:0 1px 1px rgba(20,30,60,.04),0 10px 30px rgba(30,50,110,.10);backdrop-filter:saturate(1.8) blur(22px);-webkit-backdrop-filter:saturate(1.8) blur(22px)}' +
    '#fx .c h2{margin:0 0 2px;font-size:17px;letter-spacing:-.2px}#fx .c .sub{color:#8A95AB;font-size:13px;margin:0 0 12px}' +
    '#fx .pin{position:fixed;inset:0;background:rgba(14,22,40,.45);display:flex;align-items:center;justify-content:center;z-index:60;padding:16px}#fx .pin>div{background:#fff;border-radius:22px;padding:22px;width:100%;max-width:320px;text-align:center;box-shadow:0 20px 50px rgba(14,22,40,.25)}#fx .pin .kp{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}#fx .pin .kp button{height:56px;border-radius:14px;border:1px solid rgba(14,22,40,.1);background:#F4F6FB;font:800 20px Inter,system-ui,sans-serif;color:#0E1628;cursor:pointer}#fx .pin .kp button:active{background:#E3EAF8}' +
    '#fx .w9{grid-column:span 9}#fx .w8{grid-column:span 8}#fx .w4{grid-column:span 4}#fx .w6{grid-column:span 6}#fx .w3{grid-column:span 3}' +
    '#fx .k small{color:#4A5670;font-weight:650;font-size:13px}#fx .k b{display:block;font-size:25px;letter-spacing:-.7px;margin-top:2px;font-variant-numeric:tabular-nums}#fx .k em{font-style:normal;font-size:13px;color:#8A95AB;font-weight:600}' +
    '#fx .up{color:#14965B!important}#fx .dn{color:#D93A4A!important}' +
    '#fx .bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#fx .ch{border:1px solid rgba(14,22,40,.08);background:rgba(255,255,255,.6);border-radius:999px;padding:7px 13px;font:650 13px inherit;color:#4A5670;cursor:pointer}' +
    '#fx .ch.on{background:#fff;color:#0E1628;border-color:rgba(37,99,235,.35);box-shadow:0 2px 8px rgba(37,99,235,.12)}' +
    '#fx .dt{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.9);border-radius:14px;padding:3px}#fx .dt button{width:34px;height:34px;border:0;background:transparent;border-radius:10px;font-size:19px;cursor:pointer;color:#4A5670}#fx .dt span{min-width:150px;text-align:center;font-weight:700;font-size:14px}' +
    '#fx table{width:100%;border-collapse:collapse;font-size:14px}#fx th{text-align:left;color:#8A95AB;font-weight:650;font-size:12px;padding:6px 8px;white-space:nowrap}#fx td{padding:9px 8px;border-top:1px solid rgba(14,22,40,.06);vertical-align:top}#fx td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '#fx .av{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;color:#fff;font-size:11px;font-weight:800;margin-right:6px;vertical-align:middle}' +
    '#fx .pl{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:750;white-space:nowrap}#fx .g{background:#E3F6EC;color:#11744A}#fx .y{background:#FFF3D6;color:#93650B}#fx .r{background:#FDE7EA;color:#B42336}#fx .b{background:#E5EEFF;color:#1D4ED8}#fx .x{background:#EEF0F5;color:#5B6478}' +
    '#fx .ev{display:grid;grid-template-columns:64px 1fr;gap:10px;padding:9px 0;border-top:1px solid rgba(14,22,40,.06)}#fx .ev:first-child{border-top:0}#fx .ev time{font-variant-numeric:tabular-nums;color:#8A95AB;font-weight:650;font-size:13px}#fx .ev b{font-weight:700}' +
    '#fx .tl{position:relative;height:30px;border-radius:9px;background:rgba(14,22,40,.05);margin-top:6px}#fx .tl i{position:absolute;top:5px;bottom:5px;border-radius:6px;opacity:.9}#fx .tl s{position:absolute;top:9px;width:6px;height:12px;border-radius:3px;text-decoration:none}' +
    '#fx .hx{display:flex;justify-content:space-between;color:#8A95AB;font-size:11px;font-weight:600;margin-top:4px}' +
    '#fx input.q{min-height:38px;border-radius:12px;border:1px solid rgba(14,22,40,.1);background:#fff;padding:0 12px;font:15px inherit;min-width:220px}' +
    '#fx .vz{color:#8A95AB;padding:18px 0;text-align:center}#fx iframe{width:100%;border:0;border-radius:22px;min-height:calc(100vh - 150px);background:transparent}' +
    '#fx .hb{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:18px}#fx .hb div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}#fx .hb u{display:block;width:100%;max-width:36px;border-radius:7px 7px 3px 3px;background:#2563EB;text-decoration:none}#fx .hb small{font-size:11px;color:#8A95AB;font-weight:600}#fx .hb em{font-style:normal;font-size:11px;font-weight:700;color:#4A5670}' +
    '@media(max-width:900px){#fx .w9,#fx .w8,#fx .w4,#fx .w6{grid-column:span 12}#fx .w3{grid-column:span 6}#fx .dt span{min-width:120px}}' +
    '@media(max-width:600px){#fx .tp1{flex-wrap:wrap;gap:8px}#fx h1{font-size:19px;white-space:nowrap}#fx .bk{white-space:nowrap}#fx #fxTop{width:100%}#fx #fxTop .dt{width:100%;justify-content:space-between}#fx .hide-m{display:none}#fx table{font-size:13px}#fx td,#fx th{padding:7px 5px}#fx input.q{min-width:0;flex:1}}';

  function abre(tela) {
    modo(); if (eqMode() && EQ_OK.indexOf(tela) < 0) tela = 'notas';
    if (tela === 'ia') { if (window.GESIA) window.GESIA.abrir(); return; }
    var fx = $('fx'); if (!fx) { var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); fx = document.createElement('div'); fx.id = 'fx'; document.body.appendChild(fx); }
    F.tela = tela; document.documentElement.style.overflow = 'hidden';
    var t = TELAS.find(function (x) { return x[0] === tela; }) || TELAS[0];
    fx.innerHTML = '<div class="tp"><div class="tp1"><button class="bk" id="fxV" style="display:none">‹ Sede</button><h1>' + t[2] + ' ' + t[1] + '</h1><div class="sp"></div><div id="fxTop" class="bar"></div></div>' +
      '<nav>' + AREAS.map(function (a) { return '<a href="' + hrefT(a[3][0]) + '" class="' + (a === areaDe(tela) ? 'on' : '') + '">' + a[2] + ' ' + a[1] + '</a>'; }).join('') + '</nav>' +
      (areaDe(tela)[3].length > 1 ? '<nav class="sub">' + areaDe(tela)[3].filter(visivel).map(function (x) { return '<a href="' + hrefT(x) + '" class="' + (x === tela || x === DENTRO[tela] ? 'on' : '') + '">' + nomeT(x) + '</a>'; }).join('') + '</nav>' : '') + '</div><main id="fxM"><p class="vz c">Carregando…</p></main>';
    $('fxV').onclick = fecha; fx.scrollTop = 0;
    ({ notas: tNotas, escala: tEscala, tarefas: tTarefas, inicio: tInicio, vivo: tVivo, vendas: tVendas, painel: tPainel, clientes: tClientes, varejo: tVarejo, receitas: tReceitas, estoque: tEstoque, produtos: tProdutos, relatorios: tRelatorios, cadastros: tCadastros, patrimonio: tPatrimonio, comissoes: tComissoes, corrida: tCorrida, fluxo: tFluxo, horas: tHoras, mexeu: tMexeu, os: tOS, wa: tWA, equipe: tEquipe, atac: tAtac, metas: tMetas, pin: tPin, financeiro: tFinanceiro, caixa: tCaixa, acessos: tAcessos, fornecedores: tFornecedores, triagem: tTriagem, relatorio: tRelatorio })[tela]();
  }
  function fecha() { if (eqMode()) { abre('notas'); return; } var fx = $('fx'); if (fx) fx.remove(); F.tela = null; document.documentElement.style.overflow = ''; var b2 = document.getElementById('gsb'); if (b2) b2.__k = ''; }
  /* ---------- barra lateral fixa, como a coluna da esquerda do SS (pedido da Rúbia) ---------- */
  var LCSS = '#gsb{box-sizing:border-box;position:fixed;left:0;top:0;bottom:0;width:232px;z-index:950;overflow-y:auto;padding:16px 12px 24px;font:14px -apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;color:#0E1628;background:rgba(255,255,255,.72);border-right:1px solid rgba(14,22,40,.07);backdrop-filter:saturate(1.6) blur(22px);-webkit-backdrop-filter:saturate(1.6) blur(22px);box-shadow:4px 0 24px rgba(30,50,110,.06)}' +
    '#gsb .lg{display:flex;align-items:center;gap:10px;padding:4px 8px 14px}#gsb .lg img{height:30px}#gsb .lg small{display:block;color:#8A95AB;font-weight:650;font-size:11px}#gsb .lg b{font-size:15px}' +
    '#gsb a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:12px;color:#4A5670;text-decoration:none;font-weight:650;margin:1px 0}#gsb a i{font-style:normal;width:22px;text-align:center;font-size:16px}#gsb a:hover{background:rgba(37,99,235,.06);color:#0E1628}' +
    '#gsb a.on{background:#fff;color:#0E1628;box-shadow:0 2px 10px rgba(37,99,235,.14);border:1px solid rgba(37,99,235,.18)}#gsb .sb{margin:2px 0 6px 34px;display:grid}#gsb .sb a{padding:6px 10px;font-size:13px;font-weight:600;color:#8A95AB}#gsb .sb a.on{color:#2563EB;background:#EEF4FF;border:0;box-shadow:none}' +
    '#gsb .sec{font-size:10.5px;letter-spacing:1.6px;font-weight:800;color:#8A95AB;margin:14px 10px 6px}' +
    'body.gsb-on{padding-left:232px}body.gsb-on #fx{left:232px}body.gsb-on #fx nav:not(.sub){display:none}body.gsb-on #fx nav.sub{padding-top:8px}nav[aria-label="Telas da gestão"]{display:none!important}' +
    '#gsbBt{display:none;position:fixed;left:10px;top:10px;z-index:960;width:42px;height:42px;border-radius:14px;border:1px solid rgba(14,22,40,.08);background:rgba(255,255,255,.9);font-size:20px;box-shadow:0 6px 18px rgba(30,50,110,.14)}' +
    '@media(max-width:900px){body.gsb-on{padding-left:0}body.gsb-on #app{padding-top:46px}#gsb .lg{padding-left:52px}body.gsb-on #fx{left:0}#gsb{transform:translateX(-105%);transition:transform .25s}#gsb.ab{transform:none}#gsbBt{display:block}body.gsb-on #fx .tp1{padding-left:62px}}';
  function lateral() {
    if (!document.getElementById('gesGate') && !document.getElementById('gsb') && document.getElementById('app')) {
      var st = document.createElement('style'); st.textContent = LCSS; document.head.appendChild(st);
      var b = document.createElement('nav'); b.id = 'gsb'; b.setAttribute('aria-label', 'Menu da gestão'); document.body.appendChild(b);
      var bt = document.createElement('button'); bt.id = 'gsbBt'; bt.textContent = '☰'; bt.setAttribute('aria-label', 'Menu'); bt.onclick = function () { b.classList.toggle('ab'); }; document.body.appendChild(bt);
      b.addEventListener('click', function (e) { if (e.target.closest('a') && innerWidth <= 900) b.classList.remove('ab'); });
      document.body.classList.add('gsb-on'); }
    var b2 = document.getElementById('gsb'); if (!b2) return; modo();
    if (eqMode()) { var at = F.tela || 'notas', ch2 = 'eq|' + at; if (b2.__k === ch2) return; b2.__k = ch2;
      b2.innerHTML = '<div class="lg"><img src="' + (window.__LOGO_LITZ || '') + '" alt="Litz"><div><b>Equipe</b><small>' + esc(window.GES_EQUIPE.nome) + '</small></div></div><div class="sec">LOJA</div>' +
        AREAS.map(function (a) { var on = areaDe(at) === a; return '<a href="' + hrefT(a[3][0]) + '" class="' + (on ? 'on' : '') + '"><i>' + a[2] + '</i>' + a[1] + '</a>'; }).join('') +
        '<div class="sec">CONTA</div><a href="#" data-gsb="atu"><i>🔄</i>Atualizar</a><a href="#" data-gsb="sair" style="color:#D93A4A"><i>🚪</i>Sair (trocar de pessoa)</a>'; return; }
    var hs = (location.hash || '').replace(/^#\/?/, ''), atual = F.tela || (hs && hs !== 'Sede' ? (hs === 'Main' ? 'vivo' : 'k:' + hs) : 'sede'), ar = atual === 'sede' || atual === 'inicio' || atual === 'tarefas' || atual === 'escala' ? null : areaDe(atual);
    var chave = atual + '|' + (ar ? ar[0] : ''); if (b2.__k === chave) return; b2.__k = chave;
    var logo = (document.querySelector('#gsbLogo') || {}).src;
    b2.innerHTML = '<div class="lg"><img src="' + (window.__LOGO_LITZ || '') + '" alt="Litz"><div><b>Gestão</b><small>Litz Armações</small></div></div>' +
      '<a href="#fx-inicio" class="' + (atual === 'inicio' ? 'on' : '') + '"><i>🏠</i>Início</a><a href="#fx-tarefas" class="' + (atual === 'tarefas' ? 'on' : '') + '"><i>📋</i>Tarefas da equipe</a><a href="#fx-escala" class="' + (atual === 'escala' ? 'on' : '') + '"><i>📅</i>Escala e almoço</a><div class="sec">MÓDULOS</div>' +
      AREAS.map(function (a) { var on = ar === a; return '<a href="' + hrefT(a[3][0]) + '" class="' + (on ? 'on' : '') + '"><i>' + a[2] + '</i>' + a[1] + '</a>' +
        (on && a[3].length > 1 ? '<div class="sb">' + a[3].filter(visivel).map(function (x) { return '<a href="' + hrefT(x) + '" class="' + (x === atual || x === DENTRO[atual] ? 'on' : '') + '">' + nomeT(x) + '</a>'; }).join('') + '</div>' : ''); }).join('') +
      '<a href="#/Sede" data-emp="1" class="' + (atual === 'sede' || atual === 'k:Sede' ? 'on' : '') + '"><i>🏢</i>Empresa</a>' +
      '<div class="sec">CONTA</div><a href="#" data-gsb="atu"><i>🔄</i>Atualizar</a><a href="#" data-gsb="sair" style="color:#D93A4A"><i>🚪</i>Sair</a>';
  }
  /* Sair de verdade: apaga o login da loja e o PIN deste aparelho e volta para a tela de entrada */
  function sairTudo() { try { sessionStorage.removeItem('ges-quem'); localStorage.removeItem('nave-nuvem-sessao'); } catch (e) {} try { window.NaveNuvem.sair(); } catch (e) {} location.replace(location.pathname); }
  window.GESsair = sairTudo;
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-gsb]'); if (!a) return; e.preventDefault(); e.stopPropagation();
    if (a.dataset.gsb === 'atu') { location.reload(); return; }
    if (eqMode()) { try { sessionStorage.removeItem('ges-quem'); } catch (x) {} location.replace(location.pathname); return; }
    if (confirm('Sair da gestão neste aparelho? Para entrar de novo vai pedir e-mail, senha e PIN.')) sairTudo(); }, true);
  setInterval(lateral, 300); window.addEventListener('hashchange', function () { var b2 = document.getElementById('gsb'); if (b2) b2.__k = ''; });
  if (!AREAS.some(function (a) { return a[0] === 'ia'; })) {}
  /* telas antigas do kit (exemplo) → telas novas com dados reais */
  var KITFX = { Financeiro: 'financeiro', Acesso: 'acessos', Fornecedores: 'fornecedores', Triagem: 'triagem' };
  var kitfx = function () { var m = /^#\/(\w+)/.exec(location.hash || ''); if (m && KITFX[m[1]]) { history.replaceState(null, '', '#/Sede'); if (window.__naveRender) try { window.__naveRender(); } catch (e) {} setTimeout(function () { abre(KITFX[m[1]]); }, 30); } };
  window.addEventListener('hashchange', kitfx); setTimeout(kitfx, 300);
  /* a gestão abre no Início (como o Painel do SS); Visualizações (cérebro, prédio, mapa) ficam no fim do menu */
  setTimeout(function () { var h = location.hash || ''; if (!F.tela && (!h || h === '#' || h === '#/' || h === '#/Sede') && !sessionStorage.getItem('ges-vis')) abre('inicio'); }, 350);
  window.addEventListener('hashchange', function () { if (/^#\/Sede/.test(location.hash)) try { sessionStorage.setItem('ges-vis', '1'); } catch (e) {} });
  window.GESFX = { abre: abre, fecha: fecha, pessoa: pessoa };
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-emp]')) { try { if (!sessionStorage.getItem('ges-emp')) { localStorage.setItem('ges-vista', 'predio'); sessionStorage.setItem('ges-emp', '1'); } } catch (x) {} }
    var k = e.target.closest && e.target.closest('#fx a[href^="#/"], #gsb a[href^="#/"]'); if (k) { fecha(); return; }
    var a = e.target.closest && e.target.closest('a[href^="#fx-"]'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); abre(a.getAttribute('href').slice(4));
  }, true);

  function seletorDia(cb) {
    $('fxTop').innerHTML = '<div class="dt"><button id="dA" aria-label="Dia anterior">‹</button><span id="dN"></span><button id="dP" aria-label="Próximo dia">›</button></div>';
    var pinta = function () { var h = new Date(); h.setHours(0, 0, 0, 0); $('dN').textContent = (+F.d === +h ? 'Hoje · ' : SEM[F.d.getDay()] + ' · ') + dia(F.d); $('dP').disabled = +F.d >= +h; $('dP').style.opacity = +F.d >= +h ? .3 : 1; };
    $('dA').onclick = function () { F.d = new Date(+F.d - 864e5); if (F.d.getDay() === 0) F.d = new Date(+F.d - 864e5); pinta(); cb(); };
    $('dP').onclick = function () { var h = new Date(); h.setHours(0, 0, 0, 0); if (+F.d >= +h) return; F.d = new Date(+F.d + 864e5); if (F.d.getDay() === 0 && +F.d < +h) F.d = new Date(+F.d + 864e5); pinta(); cb(); };
    pinta();
  }
  var M = function (h) { $('fxM').innerHTML = h; enfeita(); };
  var falha = function () { M('<p class="c vz">Sem conexão com o banco. Confira a internet.</p>'); };
  function regsNave() { return api('GET', 'registros?select=os,dados&order=atualizado_em.desc&limit=1000').then(function (r) { return (r || []).map(function (x) { var d = x.dados || {}; d.os = d.os || x.os; return d; }); }); }
  function avatar(p) { return '<span class="av" style="background:' + p.cor + '">' + esc(p.nome.slice(0, 2).toUpperCase()) + '</span>'; }

  /* ---------- Painel ---------- */
  function tPainel() { $('fxTop').innerHTML = ''; M('<div class="c" style="padding:0;background:transparent;border:0;box-shadow:none;backdrop-filter:none"><iframe src="painel/" title="Painel"></iframe></div>'); }

  /* ---------- Clientes: quem chamar e quando (dados do cadastro do SS) ---------- */
  function wa(tel, txt) { var d = String(tel || '').replace(/\D/g, ''); if (d.length < 10) return ''; if (d.length <= 11) d = '55' + d;
    return '<a class="pl g" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/' + d + (txt ? '?text=' + encodeURIComponent(txt) : '') + '">WhatsApp</a>'; }
  var dt = function (x) { if (!x) return '—'; var s = String(x); return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(2, 4); };
  var BK = ['azul', 'amarela', 'vermelha', 'verde', 'prata', 'laranja', 'preta', 'marrom', 'rosa'], BCOR = { azul: '#3B82F6', amarela: '#FACC15', vermelha: '#EF4444', verde: '#22C55E', prata: '#CBD5E1', laranja: '#F97316', preta: '#111827', marrom: '#8B5A2B', rosa: '#EC4899' };
  var bola = function (k) { return '<span style="display:inline-block;width:13px;height:13px;border-radius:50%;background:' + BCOR[k] + ';margin-right:8px;vertical-align:-1px"></span>'; };
  var tabAtac = function () { return api('GET', 'nave_config?select=valor&chave=eq.atacado_tabela').then(function (r) { return (r && r[0] && r[0].valor && r[0].valor.precos) || {}; }); };
  var nGer = function (q) { return q === 'mae' ? 'Rúbia' : q === 'pai' ? 'Synnuhê' : (q || ''); };
  var num = function (n) { return (+n || 0).toLocaleString('pt-BR'); };
  var temDesc = function (c) { return c.precos && Object.keys(c.precos).length; };
  /* lista de clientes de um grupo (todos, varejo, atacado) com busca e "mostrar mais"; tocar no nome abre a ficha */
  function listaCli(el, grupo, filtro, aoCarregar, caixa) {
    if (F.lqt !== F.tela) { F.lq = ''; F.lqt = F.tela; }
    var pula = 0, L = [], vez = F.lcv = (F.lcv || 0) + 1, q = F.lq || '', tela = F.tela;
    var linha = function (c, i) { return '<tr data-cf="' + i + '" tabindex="0" style="cursor:pointer"><td><b>' + esc(c.fantasia || c.nome) + '</b>' + (grupo === 'todos' || caixa ? ' <span class="pl ' + (c.grupo === 'atacado' ? 'b' : 'x') + '">' + c.grupo + '</span>' : '') + (c.fantasia && c.fantasia !== c.nome ? '<br><small style="color:#5B6478">' + esc(c.nome) + '</small>' : '') + '<small class="so-m">' + esc(c.tel || 'sem telefone') + '</small></td><td class="hide-m" style="white-space:nowrap">' + esc(c.tel || '—') + '</td>' +
      (grupo === 'atacado' ? '<td>' + (c.boleto ? '<span class="pl g">permitido</span>' : '<span class="pl x">não</span>') + '</td><td>' + (temDesc(c) ? BK.filter(function (k) { return c.precos[k] != null; }).map(function (k) { return '<span title="' + k + '" style="white-space:nowrap;margin-right:8px">' + bola(k).replace('margin-right:8px', 'margin-right:4px') + fmN(c.precos[k]) + '</span>'; }).join('') : '<span style="color:#5B6478">tabela</span>') + '</td>' : '') +
      '<td class="hide-m">' + dt(c.ult) + '</td><td class="n hide-m">' + (c.n || 0) + '</td></tr>'; };
    var busca = function () { api('POST', 'rpc/ges_clientes_lista', { p_grupo: grupo, p_q: q, p_filtro: filtro || '', p_pula: pula }).then(function (D) {
      if (vez !== F.lcv || F.tela !== tela || !el.isConnected) return; D = D || { itens: [] }; L = pula ? L.concat(D.itens) : D.itens; if (!pula && aoCarregar) aoCarregar(D);
      el.innerHTML = '<p class="sub">' + num(D.n) + (D.n === 1 ? ' cliente' : ' clientes') + (q ? ' com “' + esc(q) + '”' : '') + '. Toque no nome para abrir a ficha.</p><div style="overflow-x:auto"><table><thead><tr><th>Cliente</th><th class="hide-m">Telefone</th>' + (grupo === 'atacado' ? '<th>Boleto</th><th>Valor com desconto</th>' : '') + '<th class="hide-m">Última compra</th><th class="hide-m" style="text-align:right">Compras</th></tr></thead><tbody>' +
        (L.length ? L.map(linha).join('') : '<tr><td colspan="6" class="vz">Nenhum cliente encontrado.</td></tr>') + '</tbody></table></div>' + (L.length < D.n ? '<button class="ch" type="button" data-mais="1" style="margin-top:12px">Mostrar mais</button>' : '');
      var m = el.querySelector('[data-mais]'); if (m) m.onclick = function () { pula = L.length; m.textContent = 'Carregando…'; m.disabled = true; busca(); };
      el.querySelectorAll('[data-cf]').forEach(function (tr) { var ab = function () { fichaCli(L[+tr.dataset.cf]); }; tr.onclick = ab; tr.onkeydown = function (e) { if (e.key === 'Enter') ab(); }; });
    }).catch(function () { if (el.isConnected) el.innerHTML = '<p class="vz">Sem conexão com o banco. Confira a internet.</p>'; }); };
    if (caixa) { $('fxTop').innerHTML = ''; caixa.innerHTML = '<input class="q lcbig" id="lcQ" type="search" placeholder="🔎 Buscar cliente: nome, nome fantasia, CPF, CNPJ ou telefone" aria-label="Buscar cliente" value="' + esc(q) + '">'; }
    else $('fxTop').innerHTML = '<input class="q" id="lcQ" placeholder="Nome, CPF, CNPJ ou telefone" value="' + esc(q) + '">';
    $('lcQ').oninput = function () { var v = this.value; clearTimeout(F.lt); F.lt = setTimeout(function () { F.lq = q = v.trim(); pula = 0; busca(); }, 300); };
    el.innerHTML = '<p class="vz">Carregando…</p>'; busca();
  }
  var kCli = function (id, t, sub) { return '<div class="c w3 k"><small>' + t + '</small><b id="' + id + '">…</b><em>' + sub + '</em></div>'; };
  /* Clientes › Todos */
  /* 16/12/2026: busca grande dentro da tela e filtro Todos / Varejo / Atacado / Boleto (os cartões de cima também filtram) */
  function tClientes() { var G = [['todos', 'Todos', ''], ['varejo', 'Varejo', ''], ['atacado', 'Atacado', ''], ['atacado', 'Boleto liberado', 'boleto']], g = F.cg || 0, gs = ['kT', 'kV', 'kA', 'kB'];
    var kc = function (i, t, sub) { return '<button type="button" class="c w3 k kf' + (i === g ? ' on' : '') + '" data-cg="' + i + '" aria-pressed="' + (i === g) + '"><small>' + t + '</small><b id="' + gs[i] + '">' + (F.ck ? num(F.ck[i]) : '…') + '</b><em>' + sub + '</em></button>'; };
    M(kc(0, 'Todos os clientes', 'no cadastro da loja') + kc(1, 'Varejo', 'consumidor final') + kc(2, 'Atacado', 'óticas e revendas') + kc(3, 'Permitidos para boleto', 'no atacado') +
      '<div class="c"><h2>' + (g ? 'Clientes · ' + G[g][1] : 'Todos os clientes') + '</h2><div id="lcB"></div><div class="bar" style="margin:10px 0 4px">' + G.map(function (x, i) { return '<button type="button" class="ch' + (i === g ? ' on' : '') + '" data-cg="' + i + '">' + x[1] + '</button>'; }).join('') + '</div><div id="lcL"></div></div>');
    document.querySelectorAll('#fx [data-cg]').forEach(function (b) { b.onclick = function () { F.cg = +b.dataset.cg; var q = F.lq; tClientes(); }; });
    listaCli($('lcL'), G[g][0], G[g][2], function (D) { if (D.todos == null) return; F.ck = [D.todos, D.varejo, D.atacado, D.boleto]; gs.forEach(function (k, i) { $(k).textContent = num(F.ck[i]); }); }, $('lcB'));
    var qi = $('lcQ'); if (qi && F.lq) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
  }
  /* Clientes › Varejo: lista, receitas vencendo, vencidas, aniversariantes e sumidos */
  function barVarejo(on) { return '<div class="c" style="padding:12px 14px"><div class="bar">' + [['cli', '🛍️ Clientes do varejo'], ['sem', '👓 Receitas vencendo'], ['rvd', '⏰ Receitas vencidas'], ['an', '🎂 Aniversariantes'], ['su', '💤 Sumidos'], ['me', '⭐ Melhores clientes']].map(function (x) { return '<button type="button" class="ch' + (x[0] === on ? ' on' : '') + '" data-vj="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>'; }
  function ligaVarejo() { document.querySelectorAll('#fx [data-vj]').forEach(function (b) { b.onclick = function () { F.vj = b.dataset.vj; abre(F.vj === 'sem' ? 'receitas' : 'varejo'); }; }); }
  function tVarejo() {
    if (!F.vj || F.vj === 'sem') F.vj = 'cli';
    if (F.vj === 'cli') { M(barVarejo('cli') + '<div class="c"><h2>Clientes do varejo</h2><div id="lcL"></div></div>'); ligaVarejo(); listaCli($('lcL'), 'varejo', ''); return; }
    $('fxTop').innerHTML = ''; var qual = F.vj;
    api('POST', 'rpc/ges_clientes', {}).then(function (D) { if (F.tela !== 'varejo' || F.vj !== qual) return; D = D || {};
      var ab = { rvd: ['Receitas vencidas', D.rec_vencidas, 'Receita venceu nos últimos 60 dias e o cliente ainda não voltou.', 'Olá! Aqui é da Litz Armações. Sua receita já venceu, vamos agendar um novo exame?'],
        an: ['Aniversariantes', D.aniv, 'Fazem aniversário nos próximos 7 dias.', 'Olá! A Litz Armações deseja um feliz aniversário! 🎉'],
        su: ['Sumidos', D.sumidos, 'Compraram 2 vezes ou mais e não voltam há mais de 1 ano e meio. Os que mais gastaram primeiro.', 'Olá! Aqui é da Litz Armações, sentimos sua falta!'],
        me: ['Melhores clientes', (D.melhores || []).filter(function (c) { return !c.pj; }), 'Consumidores que mais compraram, com compra nos últimos 12 meses.', ''] }[qual], L = ab[1] || [], cmp = qual === 'su' || qual === 'me';
      M(barVarejo(qual) + '<div class="c"><h2>' + ab[0] + '</h2><p class="sub">' + ab[2] + '</p><div style="overflow-x:auto"><table><thead><tr><th>Cliente</th><th class="hide-m">Telefone</th><th>' + (qual === 'an' ? 'Aniversário' : cmp ? 'Última compra' : 'Receita venceu') + '</th><th class="hide-m">' + (cmp ? 'Compras' : 'Última compra') + '</th><th style="text-align:right">' + (cmp ? 'Total comprado' : '') + '</th><th></th></tr></thead><tbody>' +
        (L.length ? L.map(function (c) { return '<tr><td><b>' + esc(c.nome) + '</b>' + (c.pj ? ' <span class="pl x">CNPJ</span>' : '') + '</td><td class="hide-m">' + esc(c.tel || '—') + '</td><td>' + (qual === 'an' ? esc(c.dia) : cmp ? dt(c.ult) : dt(c.val)) + '</td><td class="hide-m">' + (cmp ? (c.n || 0) + ' compras' : dt(c.ult)) + '</td><td class="n">' + (c.tot != null ? '<b>' + R(c.tot) + '</b>' : '') + '</td><td style="text-align:right">' + wa(c.tel, ab[3] ? ab[3].replace('Olá!', 'Olá, ' + String(c.nome || '').split(' ')[0] + '!') : '') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="vz">Ninguém nesta lista agora.</td></tr>') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">O botão WhatsApp abre a conversa com uma mensagem pronta (dá para mudar antes de enviar).</p></div>'); ligaVarejo();
    }).catch(falha);
  }
  /* Ficha do cliente. No atacado: boleto e o valor com desconto, só nas bolinhas combinadas com ele */
  function fichaCli(c) {
    var tela = F.tela, at = c.grupo === 'atacado', nm = c.fantasia || c.nome, P = Object.assign({}, c.precos || {}), bol = !!c.boleto; $('fxTop').innerHTML = ''; F.lcv++;
    var desenha = function (T) {
      M('<div class="c"><button class="ch" type="button" id="fcV">‹ Voltar</button><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px"><h2 style="font-size:22px;width:auto;margin:0">' + esc(nm) + '</h2><span class="pl ' + (at ? 'b' : 'x') + '">' + c.grupo + '</span><span style="flex:1"></span>' + wa(c.tel, '') + '</div>' +
        '<p style="color:#4A5670;margin:6px 0 0">' + [c.fantasia && c.fantasia !== c.nome ? c.nome : '', c.doc, c.tel || 'sem telefone', num(c.n) + ' compras', c.tot > 0 ? R(c.tot) + ' no total' : '', c.ult ? 'última ' + dt(c.ult) : ''].filter(Boolean).map(esc).join(' · ') + '</p></div>' +
        (at ? '<div class="c"><h2>Preço para este cliente</h2><p class="sub">Preencha o valor com desconto só nas bolinhas que você combinou com ele. Nas outras vale a tabela.' + (temDesc(c) && c.precos_em ? ' Último desconto: ' + esc(nGer(c.precos_por)) + ', ' + dt(c.precos_em) + '.' : '') + '</p>' +
          '<div style="overflow-x:auto"><table class="tpc" style="max-width:640px"><thead><tr><th>Bolinha</th><th style="text-align:right">Tabela</th><th style="text-align:right">Valor com desconto</th><th>Situação</th></tr></thead><tbody>' + BK.map(function (k) { return '<tr><td>' + bola(k) + k + '</td><td class="n">' + fmN(T[k]) + '</td><td class="n"><input id="fc_' + k + '" aria-label="Valor com desconto da bolinha ' + k + '" inputmode="decimal" placeholder="—" value="' + fmN(P[k]) + '" style="' + INP + '"></td><td id="fs_' + k + '"></td></tr>'; }).join('') + '</tbody></table></div>' +
          '<h2 style="margin-top:18px">Boleto</h2><div class="bar" style="margin:8px 0 14px"><button class="ch" type="button" data-bl="1">Permitido</button><button class="ch" type="button" data-bl="">Não permitido</button></div>' +
          '<div style="color:#B42336;font-weight:700;min-height:20px" id="fcE" role="status"></div><button class="btn" id="fcS">Salvar</button></div>' : '') +
        '<div class="c"><h2>Histórico</h2><div id="fcH"><p class="vz">' + (c.ss_id ? 'Carregando…' : 'Cliente novo, ainda sem compras no sistema antigo.') + '</p></div></div>');
      $('fcV').onclick = function () { abre(tela); }; $('fx').scrollTop = 0;
      if (c.ss_id) api('POST', 'rpc/ss_ficha_cliente', { p_id: c.ss_id }).then(function (f) { if ($('fcH')) $('fcH').innerHTML = fichaRec(f); }).catch(function () { if ($('fcH')) $('fcH').innerHTML = '<p class="vz">Não consegui abrir o histórico. Confira a internet.</p>'; });
      if (!at) return;
      var sit = function (k) { var v = lerN($('fc_' + k).value), t = +T[k]; $('fs_' + k).innerHTML = v == null ? '<span style="color:#5B6478">preço de tabela</span>' : isNaN(v) ? '<span class="pl r">confira o valor</span>' : t && v >= t ? '<span class="pl r">não é menor que a tabela</span>' : '<span class="pl g">autorizado' + (t ? ' · −' + Math.round((1 - v / t) * 100) + '%' : '') + '</span>'; };
      BK.forEach(function (k) { sit(k); $('fc_' + k).oninput = function () { sit(k); $('fcE').textContent = ''; }; });
      var pb = function () { document.querySelectorAll('#fx [data-bl]').forEach(function (b) { b.classList.toggle('on', !!b.dataset.bl === bol); b.setAttribute('aria-pressed', !!b.dataset.bl === bol); }); }; pb();
      document.querySelectorAll('#fx [data-bl]').forEach(function (b) { b.onclick = function () { bol = !!b.dataset.bl; pb(); }; });
      $('fcS').onclick = function () { var pr = {}; for (var i = 0; i < BK.length; i++) { var k = BK[i], v = lerN($('fc_' + k).value); if (v == null) continue; if (isNaN(v) || (T[k] && v >= +T[k])) { $('fcE').textContent = 'Bolinha ' + k + ': o valor com desconto precisa ser menor que a tabela (R$ ' + fmN(T[k]) + ').'; $('fc_' + k).focus(); return; } pr[k] = v; }
        var n = Object.keys(pr); pedePin(nm + ': ' + (n.length ? 'desconto na bolinha ' + n.map(function (k) { return k + ' (R$ ' + fmN(pr[k]) + ')'; }).join(', ') : 'sem desconto, vale a tabela') + '. Boleto ' + (bol ? 'permitido' : 'não permitido') + '.', function (quem, pin, fim) {
          api('POST', 'rpc/atac_ger_cliente', { p_chave: c.chave, p_nome: c.nome || nm, p_ss_id: c.ss_id || null, p_doc: c.doc || '', p_boleto: bol, p_precos: pr, p_por: quem, p_pin: pin }).then(function (r) { fim(r); if (r === 'ok') { c.precos = pr; c.boleto = bol; c.precos_por = quem; c.precos_em = new Date().toISOString(); fichaCli(c); setTimeout(function () { if ($('fcE')) { $('fcE').style.color = '#11744A'; $('fcE').textContent = 'Salvo ✓ As funcionárias já veem este preço na venda.'; } }, 400); } }).catch(function () { fim('sem internet'); }); }); };
    };
    if (at) tabAtac().then(desenha).catch(falha); else desenha({});
  }

  /* ---------- Receitas vencendo na semana: contato e histórico do cliente (pedido do Synnuhê, 15/12/2026) ---------- */
  function tReceitas() {
    var h = new Date(); h.setHours(0, 0, 0, 0);
    var seg = function (d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7); };
    if (!F.rs) F.rs = seg(h);
    var de = F.rs, ate = new Date(de.getFullYear(), de.getMonth(), de.getDate() + 6), dif = Math.round((+de - +seg(h)) / 6048e5);
    var rot = dif === 0 ? 'Esta semana' : dif === 1 ? 'Semana que vem' : dif === -1 ? 'Semana passada' : 'Semana';
    $('fxTop').innerHTML = '<div class="dt"><button id="rA" aria-label="Semana anterior">‹</button><span>' + rot + ' · ' + dia(de) + ' a ' + dia(ate) + '</span><button id="rP" aria-label="Próxima semana">›</button></div>';
    var anda = function (n) { F.rs = new Date(de.getFullYear(), de.getMonth(), de.getDate() + 7 * n); tReceitas(); };
    $('rA').onclick = function () { anda(-1); }; $('rP').onclick = function () { anda(1); };
    api('POST', 'rpc/ges_receitas_periodo', { p_de: iso(de), p_ate: iso(ate) }).then(function (L) {
      if (F.tela !== 'receitas' || +F.rs !== +de) return; L = L || []; var hj = iso(h);
      var k = function (t, v, sub) { return '<div class="c w4 k rk"><small>' + t + '</small><b>' + v + '</b><em>' + sub + '</em></div>'; };
      F.vj = 'sem'; M(barVarejo('sem') + k('Receitas na semana', L.length, dia(de) + ' a ' + dia(ate)) + k('Com telefone', L.filter(function (c) { return wa((c.tels || [])[0]); }).length, 'dá para chamar no WhatsApp') + k('Já têm receita mais nova', L.filter(function (c) { return c.nova; }).length, 'não precisam ser chamados') +
        '<div class="c"><h2>Receitas vencendo</h2><p class="sub">Toque em Histórico para ver as receitas, as compras e as OS do cliente.</p><input class="q" id="rQ" placeholder="Buscar nome ou telefone" style="margin-bottom:8px">' +
        '<div style="overflow-x:auto"><table><thead><tr><th>Vence</th><th>Cliente</th><th class="hide-m">Telefone</th><th class="hide-m">Última compra</th><th class="hide-m">Compras</th><th></th></tr></thead><tbody>' +
        (L.length ? L.map(function (c) { var t = c.tels || [], d = new Date(c.val + 'T12:00'), venceu = c.val < hj, n1 = String(c.nome || '').trim().split(' ')[0];
          var msg = 'Olá, ' + n1 + '! Aqui é da Litz Armações. Sua receita ' + (venceu ? 'venceu em ' : c.val === hj ? 'vence hoje, ' : 'vence em ') + dia(d) + '. Que tal agendar um novo exame?';
          return '<tr data-rl="' + esc(norm(c.nome) + ' ' + t.join(' ').replace(/\D/g, '')) + '"><td style="white-space:nowrap"><b>' + dia(d) + '</b><br><small style="color:' + (venceu ? '#B42336' : '#8A95AB') + '">' + (c.val === hj ? 'hoje' : venceu ? 'venceu' : SEM[d.getDay()]) + '</small></td>' +
            '<td><b>' + esc(c.nome) + '</b>' + (c.nova ? ' <span class="pl g">receita nova até ' + dt(c.nova) + '</span>' : '') + '<small class="so-m">' + esc(t[0] || 'sem telefone') + '</small></td><td class="hide-m">' + (t.length ? t.map(esc).join('<br>') : '—') + '</td><td class="hide-m">' + dt(c.ult) + '</td><td class="hide-m">' + (c.n || 0) + '</td>' +
            '<td style="text-align:right"><span class="rb">' + wa(t[0], msg) + '<button class="pl b" type="button" data-rh="' + esc(c.id) + '" aria-expanded="false">Histórico</button></span></td></tr>'; }).join('') : '<tr><td colspan="6" class="vz">Nenhuma receita vence nesta semana.</td></tr>') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">O WhatsApp abre com a mensagem pronta; dá para mudar antes de enviar. As receitas são as copiadas do SS Ótica em 10/12/2026.</p></div>');
      ligaVarejo(); $('rQ').oninput = function () { var q = norm(this.value).trim(), n = q.replace(/\D/g, ''); document.querySelectorAll('#fx .rh').forEach(function (x) { x.remove(); }); document.querySelectorAll('#fx [data-rh]').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
        document.querySelectorAll('#fx [data-rl]').forEach(function (tr) { var a = tr.dataset.rl; tr.style.display = !q || a.indexOf(q) >= 0 || (n.length > 3 && a.indexOf(n) >= 0) ? '' : 'none'; }); };
      document.querySelectorAll('#fx [data-rh]').forEach(function (b) { b.onclick = function () { var tr = b.closest('tr'), px = tr.nextElementSibling;
        if (px && px.classList.contains('rh')) { px.remove(); b.setAttribute('aria-expanded', 'false'); return; }
        var n = document.createElement('tr'); n.className = 'rh'; n.innerHTML = '<td colspan="6">Carregando…</td>'; tr.after(n); b.setAttribute('aria-expanded', 'true');
        api('POST', 'rpc/ss_ficha_cliente', { p_id: +b.dataset.rh }).then(function (f) { n.firstChild.innerHTML = fichaRec(f); }).catch(function () { n.firstChild.textContent = 'Não consegui abrir o histórico. Confira a internet e toque de novo.'; }); }; });
    }).catch(falha);
  }
  function fichaRec(f) {
    if (!f) return 'Cliente não encontrado.';
    var c = f.cliente || {}, g = function (v) { return v == null ? '—' : (v > 0 ? '+' : '') + (+v).toFixed(2).replace('.', ','); };
    /* receita sempre em tabela: olhos nas linhas; esférico, cilíndrico, eixo e adição nas colunas (padrão do app) */
    var tem = function (P) { return !!P && ['od', 'oe'].some(function (o) { return P[o] && (P[o].esf != null || P[o].cil != null); }); };
    var rx = function (r) { var ln = []; [['longe', 'Longe'], ['perto', 'Perto']].forEach(function (k) { if (!tem(r[k[0]])) return; ['od', 'oe'].forEach(function (o) { var x = r[k[0]][o] || {};
        ln.push('<tr><th>' + o.toUpperCase() + ' <i>' + k[1] + '</i></th><td>' + g(x.esf) + '</td><td>' + g(x.cil) + '</td><td>' + (x.eixo != null ? Math.round(x.eixo) + '°' : '—') + '</td><td>' + (k[0] === 'longe' ? g(r.adicao) : '—') + '</td></tr>'); }); });
      return ln.length ? '<table class="rx"><tr><th></th><th>Esférico</th><th>Cilíndrico</th><th>Eixo</th><th>Adição</th></tr>' + ln.join('') + '</table>' : '<br><small>Sem grau registrado.</small>'; };
    var bl = function (t, A, fn) { A = A || []; return '<div><h3>' + t + ' · ' + A.length + '</h3>' + (A.length ? A.map(function (x) { return '<div class="ri">' + fn(x) + '</div>'; }).join('') : '<p>Nada registrado.</p>') + '</div>'; };
    return '<div class="rf"><p class="rt">' + [(c.tels || []).join(' · '), c.email, c.cadastro ? 'cliente desde ' + dt(c.cadastro) : '', (c.n_vendas || 0) + ' compras', c.total_vendas != null ? 'total ' + R(c.total_vendas, 1) : ''].filter(Boolean).map(esc).join(' · ') + '</p>' +
      ((f.homonimos || []).length ? '<p class="rt"><span class="pl y">Há outro cadastro com este mesmo nome: confira o telefone</span></p>' : '') + '<div class="rg">' +
      bl('Receitas', f.receitas, function (r) { return '<b>Vence ' + dt(r.validade) + '</b>' + rx(r) + (r.medico ? '<small>Médico: ' + esc(r.medico) + '</small>' : ''); }) +
      bl('Compras', f.vendas, function (v) { return '<b>' + dt(v.data) + '</b> · ' + (v.valor != null ? R(v.valor, 1) : '—') + (v.funcionaria ? ' · ' + esc(v.funcionaria) : '') + '<br><small>SS-V ' + esc(v.num) + (v.itens ? ' · ' + esc(v.itens) : '') + '</small>'; }) +
      bl('OS', f.os, function (o) { return '<b>SS-OS ' + esc(o.numero) + '</b>' + (o.status ? ' · ' + esc(o.status) : '') + '<br><small>' + esc([o.registro, o.laboratorio].filter(Boolean).join(' · ')) + '</small>'; }) + '</div></div>';
  }

  /* ---------- Estoque: o que está parado, o que gira e o que repor (cadastro do SS) ---------- */
  function tEstoque() {
    F.es = F.es || 'par'; $('fxTop').innerHTML = '';
    Promise.all([api('POST', 'rpc/ges_estoque', {}), api('GET', 'nave_config?select=valor&chave=eq.ss_painel').catch(function () { return null; })]).then(function (r) {
      var D = r[0] || {}, SP = (r[1] && r[1][0] && r[1][0].valor) || {}, G = D.grupos || [];
      var cu = G.reduce(function (s, g) { return s + +g.custo; }, 0), ve = G.reduce(function (s, g) { return s + +g.venda; }, 0), un = G.reduce(function (s, g) { return s + +g.un; }, 0);
      var k = function (t, v, sub, cor) { return '<div class="c w3 k"><small>' + t + '</small><b' + (cor ? ' style="color:' + cor + '"' : '') + '>' + v + '</b><em>' + sub + '</em></div>'; };
      var AB = [['par', '💤 Parados +6 meses', D.parados_n], ['mar', '🏷️ Mais vendidas por marca', (D.marcas || []).length], ['top', '🔥 Mais vendidos', (D.top || []).length], ['rep', '📦 Repor', (D.repor || []).length]];
      var corpo = '';
      if (F.es === 'par') corpo = '<p class="sub">Armações e óculos com estoque que não vendem há mais de 6 meses, começando pelo que tem mais dinheiro parado (estoque × custo).</p><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th style="text-align:right">Estoque</th><th style="text-align:right" class="hide-m">Custo parado</th><th style="text-align:right">Preço</th><th class="hide-m">Última venda</th></tr></thead><tbody>' +
        (D.parados || []).map(function (x) { return '<tr><td><b>' + esc(x.d || x.ref) + '</b><br><small style="color:#8A95AB">' + esc(x.ref) + '</small></td><td class="hide-m">' + esc(x.m) + '</td><td class="n">' + (+x.est).toLocaleString('pt-BR') + '</td><td class="n hide-m">' + R((+x.est) * (+x.custo || 0)) + '</td><td class="n">' + R(x.preco, 1) + '</td><td class="hide-m">' + (x.ult ? dt(x.ult) : 'nunca') + '</td></tr>'; }).join('') + '</tbody></table>';
      else if (F.es === 'mar') { var mx = Math.max.apply(null, (D.marcas || []).map(function (x) { return +x.t; }).concat([1]));
        corpo = '<p class="sub">Armações e óculos vendidos nos últimos 90 dias, por marca. "Rubia Ramos/litz" é a armação da loja (bolinhas).</p><table><thead><tr><th>Marca</th><th style="text-align:right">Peças</th><th style="text-align:right">Vendido</th><th class="hide-m" style="width:35%"></th><th style="text-align:right">Em estoque</th></tr></thead><tbody>' +
        (D.marcas || []).map(function (x) { return '<tr><td><b>' + esc(x.m) + '</b></td><td class="n">' + (+x.q).toLocaleString('pt-BR') + '</td><td class="n"><b>' + R(x.t) + '</b></td><td class="hide-m"><div style="height:8px;border-radius:8px;background:rgba(14,22,40,.06);overflow:hidden"><i style="display:block;height:100%;width:' + (x.t / mx * 100) + '%;background:linear-gradient(90deg,#2563EB,#60A5FA)"></i></div></td><td class="n">' + (+x.est).toLocaleString('pt-BR') + '</td></tr>'; }).join('') + '</tbody></table>'; }
      else if (F.es === 'top') corpo = '<p class="sub">Os modelos que mais saíram nos últimos 90 dias.</p><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th style="text-align:right">Peças</th><th style="text-align:right">Vendido</th><th style="text-align:right">Estoque</th></tr></thead><tbody>' +
        (D.top || []).map(function (x) { return '<tr><td><b>' + esc(x.d || x.ref) + '</b><br><small style="color:#8A95AB">' + esc(x.ref) + '</small></td><td class="hide-m">' + esc(x.m) + '</td><td class="n">' + (+x.q) + '</td><td class="n"><b>' + R(x.t) + '</b></td><td class="n">' + (+x.est > 0 ? (+x.est) : +x.est < 0 ? '<span class="pl x">sem controle</span>' : '<span class="pl r">zerado</span>') + '</td></tr>'; }).join('') + '</tbody></table>';
      else corpo = '<p class="sub">Venderam 2 ou mais nos últimos 90 dias e estão sem estoque: candidatos a comprar de novo.</p><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th style="text-align:right">Vendeu (90 dias)</th><th style="text-align:right">Estoque</th></tr></thead><tbody>' +
        (D.repor || []).map(function (x) { return '<tr><td><b>' + esc(x.d || x.ref) + '</b><br><small style="color:#8A95AB">' + esc(x.ref) + '</small></td><td class="hide-m">' + esc(x.m) + '</td><td class="n">' + (+x.q) + '</td><td class="n"><span class="pl r">' + (+x.est || 0) + '</span></td></tr>'; }).join('') + '</tbody></table>';
      M(k('Estoque a custo', R(cu), un.toLocaleString('pt-BR') + ' peças') + k('Estoque a preço de venda', R(ve), 'se vendesse tudo') + k('Parado há +6 meses', R(D.parados_custo), (D.parados_n || 0).toLocaleString('pt-BR') + ' produtos (a custo)', '#B7791F') + k('Abaixo do estoque mínimo', SP.estoque_min != null ? Number(SP.estoque_min).toLocaleString('pt-BR') : '—', 'número do SS') +
        '<div class="c w8"><div class="bar" style="margin-bottom:6px">' + AB.map(function (x) { return '<button class="ch' + (x[0] === F.es ? ' on' : '') + '" data-es="' + x[0] + '">' + x[1] + ' · ' + (x[2] || 0).toLocaleString('pt-BR') + '</button>'; }).join('') + '</div><div style="overflow-x:auto">' + corpo + '</div></div>' +
        '<div class="c w4"><h2>Estoque por grupo</h2><p class="sub">Peças e valor a custo. Foto do estoque do SS de ' + dt(D.foto) + '.</p><table><tbody>' + G.map(function (g) { return '<tr><td><b>' + esc(g.g) + '</b><br><small style="color:#8A95AB">' + (+g.un).toLocaleString('pt-BR') + ' peças</small></td><td class="n"><b>' + R(g.custo) + '</b><br><small style="color:#8A95AB">venda ' + R(g.venda) + '</small></td></tr>'; }).join('') + '</tbody></table></div>');
      document.querySelectorAll('#fx [data-es]').forEach(function (b) { b.onclick = function () { F.es = b.dataset.es; tEstoque(); }; });
    }).catch(falha);
  }

  /* ---------- PIN da gerência para salvar (o servidor confere) ---------- */
  function pedePin(msg, cb) { var quem = 'pai'; try { quem = sessionStorage.getItem('ges-quem') || 'pai'; } catch (e) {}
    var d = document.createElement('div'); d.className = 'pin'; var pin = '';
    var des = function (err) { d.innerHTML = '<div><b style="font-size:18px">Digite seu PIN</b><p style="color:#4A5670;margin:6px 0">' + esc(msg) + '</p><div style="font:900 26px monospace;letter-spacing:10px;color:#2563EB">' + '●'.repeat(pin.length) + '○'.repeat(4 - pin.length) + '</div><div style="color:#D93A4A;font-weight:700;min-height:18px">' + (err || '') + '</div><div class="kp">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '×', 0, '⌫'].map(function (k) { return '<button data-k="' + k + '">' + k + '</button>'; }).join('') + '</div></div>';
      d.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { var k = b.dataset.k; if (k === '×') { d.remove(); return; } if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k; if (pin.length === 4) { var p = pin; pin = ''; des('Salvando…'); cb(quem, p, function (r) { if (r === 'ok') d.remove(); else des(r === 'pin' ? 'PIN incorreto.' : 'Não salvou: ' + r); }); return; } des(); }; }); };
    des(); $('fx').appendChild(d); }

  /* ---------- Produtos: catálogo da loja (cadastro do SS) ---------- */
  function tProdutos() {
    $('fxTop').innerHTML = '<input class="q" id="prQ" placeholder="Buscar código, marca ou modelo" value="' + esc(F.pq || '') + '">';
    var q = $('prQ'); q.focus(); q.oninput = function () { clearTimeout(F.pt); F.pt = setTimeout(function () { F.pq = q.value; busca(); }, 300); };
    function busca() { var t = (F.pq || '').trim();
      if (t.length < 2) { M('<div class="c"><h2>Produtos da loja</h2><p class="sub">Digite o código, a marca ou o modelo para procurar no catálogo (armações, óculos de sol, lentes e acessórios).</p></div>'); return; }
      api('POST', 'rpc/ss_busca_produtos', { q: t }).then(function (L) { L = L || [];
        M('<div class="c"><h2>' + L.length + (L.length >= 30 ? '+' : '') + ' produtos com “' + esc(t) + '”</h2><p class="sub">Catálogo do SS. Preço de venda atual.</p><div style="overflow-x:auto"><table><thead><tr><th>Produto</th><th class="hide-m">Marca</th><th class="hide-m">Grupo</th><th>Código</th><th style="text-align:right">Preço</th></tr></thead><tbody>' +
          (L.length ? L.map(function (x) { return '<tr><td><b>' + esc(x.descricao) + '</b>' + (x.fornecedor ? '<br><small style="color:#8A95AB">' + esc(x.fornecedor) + '</small>' : '') + '</td><td class="hide-m">' + esc(x.marca || '—') + '</td><td class="hide-m">' + esc(x.grupo || '') + '</td><td>' + esc(x.ref) + '</td><td class="n"><b>' + R(x.preco, 1) + '</b></td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nada encontrado.</td></tr>') + '</tbody></table></div></div>');
      }).catch(falha); }
    busca();
  }

  /* ---------- Relatórios e Cadastros: as portas de cada área ---------- */
  function grade(L) { return '<div class="gr3">' + L.map(function (x) { return '<a class="c tl3" href="' + x[0] + '"><span>' + x[1] + '</span><b>' + x[2] + '</b><small>' + x[3] + '</small></a>'; }).join('') + '</div>'; }
  function tRelatorios() { $('fxTop').innerHTML = '';
    M(grade([['#fx-painel', '📊', 'Painel de informações', 'Vendas acumuladas, mês anterior, ano passado e 12 meses'], ['#fx-fluxo', '🧾', 'Vendas do dia', 'Todas as vendas, por hora e por atendente'], ['#fx-corrida', '🏁', 'Corrida de vendas', 'Disputa do dia, da semana e do mês'],
      ['#/Mes', '📅', 'Mês (histórico)', 'O mesmo mês de 2019 a 2026, descontos e categorias'], ['#fx-equipe', '🏆', 'Equipe e metas', 'Quanto cada uma vendeu e quanto falta da meta'], ['#fx-comissoes', '💵', 'Comissões', 'Comissão de cada atendente no mês'],
      ['#fx-horas', '🕘', 'Horários', 'Entrada, pausas e saída de cada uma'], ['#fx-mexeu', '🛡️', 'Quem mexeu', 'Tudo o que cada pessoa fez, com hora'], ['#fx-clientes', '👥', 'Clientes', 'Receitas vencendo, aniversários, sumidos'],
      ['#fx-estoque', '🗄️', 'Estoque', 'Parados, mais vendidos e o que repor'], ['#fx-os', '🔬', 'Ordens de serviço', 'Fases, atrasadas e histórico'], ['#fx-ia', '✨', 'IA da equipe', 'Conversas, dúvidas e o que ensinar']])); }
  function tCadastros() { $('fxTop').innerHTML = '';
    M(grade([['#fx-acessos', '🔐', 'Equipe e permissões', 'Pessoas, PINs e quem pode o quê'], ['#fx-atac', '📦', 'Atacado', 'Tabela das bolinhas, boleto e preço especial por cliente'], ['#fx-comissoes', '💵', 'Comissões', 'Percentual de cada atendente'],
      ['#fx-metas', '🎯', 'Metas do mês', 'Meta de venda de cada atendente'], ['#fx-pin', '🔑', 'Trocar meu PIN', 'O seu PIN da gerência'], ['#fx-patrimonio', '🪑', 'Patrimônio', 'Móveis, equipamentos e computadores'], ['#fx-fornecedores', '🚚', 'Fornecedores e laboratórios', 'Cadastro, prazos e contatos'], ['#fx-triagem', '🏢', 'Triagem CNPJ', 'Quem é atacado e quem é varejo'],
      ['#fx-produtos', '👓', 'Produtos', 'Catálogo da loja'], ['#fx-clientes', '👥', 'Clientes', 'Cadastro e listas para chamar']]) +
      '<p class="c sub" style="margin:0">Tudo o que você salva aqui (com o seu PIN) já vale na hora no app das meninas.</p>'); }

  /* ---------- Controle patrimonial ---------- */
  var CAT = ['Equipamento de ótica', 'Informática', 'Móveis', 'Eletrônicos', 'Expositores e vitrines', 'Veículos', 'Outros'];
  function tPatrimonio() { $('fxTop').innerHTML = '<button class="btn" id="ptNovo">+ Cadastrar item</button>';
    $('ptNovo').onclick = function () { form({}); };
    function form(x) { var box = $('ptF'); if (!box) return; box.hidden = false; box.scrollIntoView({ behavior: 'smooth' });
      box.innerHTML = '<h2>' + (x.id ? 'Editar item' : 'Novo item do patrimônio') + '</h2><div class="fm" style="margin-top:10px">' +
        [['item', 'Item', 'Ex.: Lensômetro, Notebook Dell'], ['categoria', 'Categoria', ''], ['local', 'Onde está', 'Ex.: Laboratório, Balcão'], ['valor', 'Valor pago (R$)', '0,00'], ['data_compra', 'Data da compra', ''], ['serie', 'Nº de série / patrimônio', ''], ['responsavel', 'Responsável', ''], ['estado', 'Estado', ''], ['obs', 'Observação', '']].map(function (f) {
          if (f[0] === 'categoria') return '<label>' + f[1] + '<select id="pt_categoria">' + CAT.map(function (c) { return '<option' + (x.categoria === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>';
          if (f[0] === 'estado') return '<label>' + f[1] + '<select id="pt_estado">' + ['em uso', 'guardado', 'em conserto', 'baixado'].map(function (c) { return '<option' + ((x.baixado ? 'baixado' : x.estado) === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>';
          return '<label>' + f[1] + '<input id="pt_' + f[0] + '" type="' + (f[0] === 'data_compra' ? 'date' : 'text') + '" inputmode="' + (f[0] === 'valor' ? 'decimal' : 'text') + '" placeholder="' + f[2] + '" value="' + esc(f[0] === 'valor' && x.valor != null ? String(x.valor).replace('.', ',') : x[f[0]] || '') + '"></label>'; }).join('') +
        '</div><div class="bar" style="margin-top:12px"><button class="btn" id="ptSalva">Salvar</button><button class="ch" id="ptCanc">Cancelar</button></div>';
      $('ptCanc').onclick = function () { box.hidden = true; };
      $('ptSalva').onclick = function () { var v = function (k) { var e = $('pt_' + k); return e ? e.value.trim() : ''; }; if (!v('item')) { $('pt_item').focus(); return; }
        var est = v('estado'), p = { id: x.id || '', item: v('item'), categoria: v('categoria'), local: v('local'), valor: v('valor').replace(/\./g, '').replace(',', '.'), data_compra: v('data_compra'), serie: v('serie'), responsavel: v('responsavel'), estado: est === 'baixado' ? 'baixado' : est, baixado: est === 'baixado', obs: v('obs') };
        pedePin('Salvar "' + p.item + '" no patrimônio.', function (quem, pin, fim) { api('POST', 'rpc/salvar_patrimonio', { p: p, p_por: quem, p_pin: pin }).then(function (r) { fim(r); if (r === 'ok') tPatrimonio(); }).catch(function () { fim('sem internet'); }); }); }; }
    api('POST', 'rpc/ges_patrimonio', {}).then(function (L) { L = L || []; var tot = L.reduce(function (s, x) { return s + (+x.valor || 0); }, 0), G = {};
      L.forEach(function (x) { var c = x.categoria || 'Outros'; G[c] = G[c] || { n: 0, v: 0 }; G[c].n++; G[c].v += +x.valor || 0; });
      M('<div class="c w3 k"><small>Itens no patrimônio</small><b>' + L.length + '</b><em>em uso, guardados ou em conserto</em></div><div class="c w3 k"><small>Valor pago</small><b>' + R(tot) + '</b><em>soma das compras</em></div>' +
        Object.keys(G).slice(0, 2).map(function (c) { return '<div class="c w3 k"><small>' + esc(c) + '</small><b>' + G[c].n + '</b><em>' + R(G[c].v) + '</em></div>'; }).join('') +
        '<div class="c" id="ptF" hidden></div><div class="c"><h2>Patrimônio da loja</h2><p class="sub">Toque num item para editar. Para salvar pede o PIN da gerência.</p><div style="overflow-x:auto"><table><thead><tr><th>Item</th><th class="hide-m">Categoria</th><th>Onde está</th><th class="hide-m">Compra</th><th>Estado</th><th style="text-align:right">Valor</th></tr></thead><tbody>' +
        (L.length ? L.map(function (x, i) { return '<tr data-pt="' + i + '" style="cursor:pointer"><td><b>' + esc(x.item) + '</b>' + (x.serie ? '<br><small style="color:#8A95AB">' + esc(x.serie) + '</small>' : '') + '</td><td class="hide-m">' + esc(x.categoria || '—') + '</td><td>' + esc(x.local || '—') + '</td><td class="hide-m">' + (x.data_compra ? dt(x.data_compra) : '—') + '</td><td><span class="pl ' + (x.estado === 'em uso' ? 'g' : x.estado === 'em conserto' ? 'y' : 'x') + '">' + esc(x.estado || 'em uso') + '</span></td><td class="n">' + (x.valor != null ? R(x.valor, 1) : '—') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="vz">Nenhum item cadastrado ainda. Comece pelos equipamentos do laboratório (lensômetro, máquina de montagem) e pelos computadores.</td></tr>') + '</tbody></table></div></div>');
      document.querySelectorAll('#fx [data-pt]').forEach(function (tr) { tr.onclick = function () { form(L[+tr.dataset.pt]); }; });
    }).catch(falha); }

  /* ---------- Gestão de comissões ---------- */
  /* Caixa do dia: liberar quando não bate, ver quem fechou e as retiradas (regras da Rúbia, 15/12/2026) */
  function tCaixa() { $('fxTop').innerHTML = '';
    api('POST', 'rpc/ges_caixa', {}).then(function (D) { if (F.tela !== 'caixa') return; D = D || {}; var A = D.agora || {}, L = D.caixas || [], S2 = D.saidas || [], P = L.filter(function (c) { return c.situacao === 'aguardando'; });
      var q = function (t) { var x = new Date(t); return dia(x) + ' ' + hm(t); }, nm = function (id) { return esc(pessoa(id).nome); };
      var dif = function (v) { v = +v; return !v ? '<span class="pl g">bateu</span>' : '<span class="pl r">' + (v < 0 ? 'faltou ' : 'sobrou ') + R(Math.abs(v), 1) + '</span>'; }, k = function (t, v, s) { return '<div class="c w3 k"><small>' + t + '</small><b>' + v + '</b><em>' + s + '</em></div>'; };
      M(P.map(function (c) { return '<div class="c" style="border:2px solid #E0364B"><h2>Caixa esperando você liberar</h2><p style="margin:6px 0 12px;color:#4A5670"><b>' + nm(c.fechado_por) + '</b> fechou em ' + q(c.fechado_em) + '. Deveria ter ' + R(c.esperado, 1) + ', contou ' + R(c.contado, 1) + ' ' + dif(c.diferenca) + '<br>Motivo: ' + esc(c.motivo || '—') + '</p><div class="bar"><button class="btn" data-cl="' + c.id + '" data-ok="1">Liberar e fechar</button><button class="ch" type="button" data-cl="' + c.id + '" data-ok="">Pedir para contar de novo</button></div></div>'; }).join('') +
        k('Deve ter na gaveta', R(A.esperado, 1), 'troco + recebido − retiradas') + k('Troco inicial', R(A.abertura, 1), A.desde ? 'desde ' + q(A.desde) : 'nenhum fechamento ainda') + k('Recebido em dinheiro', R(A.vendas, 1), 'vendas da NAVE') + k('Retiradas', R(A.retirado, 1), 'desde o último fechamento') +
        '<div class="c w8"><h2>Fechamentos</h2><p class="sub">Quem fechou, quanto contou e se bateu.</p><div style="overflow-x:auto"><table class="tpc"><thead><tr><th>Quando</th><th>Quem fechou</th><th class="hide-m" style="text-align:right">Deveria ter</th><th style="text-align:right">Contou</th><th>Resultado</th><th class="hide-m">Liberado por</th></tr></thead><tbody>' +
        (L.length ? L.map(function (c) { return '<tr><td>' + q(c.fechado_em) + '</td><td><b>' + nm(c.fechado_por) + '</b>' + (c.motivo ? '<br><small style="color:#5B6478">' + esc(c.motivo) + '</small>' : '') + '</td><td class="n hide-m">' + R(c.esperado, 1) + '</td><td class="n">' + R(c.contado, 1) + '</td><td>' + (c.situacao === 'recusado' ? '<span class="pl x">recontar</span> ' : c.situacao === 'aguardando' ? '<span class="pl y">esperando</span> ' : '') + dif(c.diferenca) + '</td><td class="hide-m">' + (c.liberado_por ? nm(c.liberado_por) : '—') + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="vz">Nenhum caixa fechado ainda.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="c w4"><h2>Retiradas</h2>' + (S2.length ? S2.map(function (x) { return '<div class="ev"><time>' + q(x.em) + '</time><div><b>' + R(x.valor, 1) + '</b> · ' + esc(x.motivo) + '<br><small style="color:#5B6478">' + nm(x.por) + '</small></div></div>'; }).join('') : '<p class="vz">Nenhuma retirada.</p>') + '</div>' +
        '<div class="c"><p class="sub" style="margin:0">Conta só o dinheiro das vendas feitas na NAVE. Venda lançada no SS não entra aqui.</p></div>');
      document.querySelectorAll('#fx [data-cl]').forEach(function (b) { b.onclick = function () { var ok = !!b.dataset.ok; pedePin(ok ? 'Liberar o caixa com a diferença.' : 'Pedir para contar de novo.', function (quem, pin, fim) { api('POST', 'rpc/caixa_liberar', { p_id: +b.dataset.cl, p_ok: ok, p_por: quem, p_pin: pin }).then(function (r) { fim(r === 'ja_resolvido' ? 'ok' : r); if (r === 'ok' || r === 'ja_resolvido') tCaixa(); }).catch(function () { fim('sem internet'); }); }); }; });
    }).catch(falha); }
  /* 15/12/2026: percentual do varejo e do atacado separados, por vendedora (regra do Synnuhê) */
  function tComissoes() { var h = new Date(), m0 = new Date(h.getFullYear(), h.getMonth(), 1); if (!F.cm) F.cm = m0; var d = F.cm;
    $('fxTop').innerHTML = '<div class="dt"><button id="cA" aria-label="Mês anterior">‹</button><span>' + MESES_NOME(d) + '</span><button id="cP" aria-label="Próximo mês"' + (+d >= +m0 ? ' disabled style="opacity:.3"' : '') + '>›</button></div>';
    $('cA').onclick = function () { F.cm = new Date(d.getFullYear(), d.getMonth() - 1, 1); tComissoes(); }; $('cP').onclick = function () { if (+d < +m0) { F.cm = new Date(d.getFullYear(), d.getMonth() + 1, 1); tComissoes(); } };
    Promise.all([api('POST', 'rpc/ges_comissoes', { p_ano: d.getFullYear(), p_mes: d.getMonth() + 1 }), api('GET', 'nave_config?select=valor&chave=eq.comissoes')]).then(function (r) {
      if (F.tela !== 'comissoes' || +F.cm !== +d) return; var C = (r[1] && r[1][0] && r[1][0].valor) || {}, CV = C.varejo || { padrao: C.padrao, por: C.por || {} }, CA = C.atacado || { padrao: null, por: {} };
      var L = (r[0] || []).map(function (f) { return Object.assign({ p: pessoa(f.func) }, f); }), eq = EQ.slice(0, 5).map(function (e) { return L.find(function (x) { return x.p.id === e[0]; }) || { p: pessoa(e[0]), n: 0, varejo: 0, atacado: 0, sem_cliente: 0, n_sem: 0 }; });
      var fP = function (v) { return v == null ? '' : String(v).replace('.', ','); }, ler = function (t) { t = String(t || '').trim().replace('%', '').trim(); if (!t) return null; var v = +t.replace(',', '.'); return isNaN(v) || v < 0 || v > 100 ? NaN : v; };
      var cp = function (tp, id, val, ph, nome) { return '<input class="q" style="min-width:0;width:76px;text-align:right" data-cm="' + tp + '" data-q="' + id + '" aria-label="' + nome + '" inputmode="decimal" placeholder="' + (ph || '%') + '" value="' + fP(val) + '"> %'; };
      var semV = eq.reduce(function (a, x) { return a + +x.sem_cliente; }, 0), semN = eq.reduce(function (a, x) { return a + +x.n_sem; }, 0);
      M('<div class="c w3 k"><small>Vendido no varejo</small><b>' + R(eq.reduce(function (a, x) { return a + +x.varejo; }, 0)) + '</b><em>equipe, no mês</em></div><div class="c w3 k"><small>Vendido no atacado</small><b>' + R(eq.reduce(function (a, x) { return a + +x.atacado; }, 0)) + '</b><em>equipe, no mês</em></div><div class="c w3 k"><small>Total de comissões</small><b id="cmT">—</b><em>com os percentuais abaixo</em></div><div class="c w3 k"><small>Sem cliente no SS</small><b>' + R(semV) + '</b><em>' + semN + ' vendas, contadas como varejo</em></div>' +
        '<div class="c"><h2>Comissão de cada vendedora</h2><p class="sub">Toque no nome da vendedora para ver as vendas que geram a comissão. Digite o percentual do varejo e o do atacado. A conta muda na hora; só vale para todos depois de salvar com o PIN. Vazio usa o padrão.</p><div style="overflow-x:auto"><table class="tcm"><thead><tr><th>Vendedora</th><th style="text-align:right">Varejo</th><th style="text-align:right">% varejo</th><th style="text-align:right">Atacado</th><th style="text-align:right">% atacado</th><th style="text-align:right">Comissão</th></tr></thead><tbody>' +
        '<tr><td><b>Padrão para todas</b></td><td class="vza"></td><td class="n" data-l="% varejo">' + cp('v', '', CV.padrao, '', 'Percentual padrão do varejo') + '</td><td class="vza"></td><td class="n" data-l="% atacado">' + cp('a', '', CA.padrao, '', 'Percentual padrão do atacado') + '</td><td class="vza"></td></tr>' +
        eq.map(function (x) { return '<tr data-cmr="' + x.p.id + '"><td>' + (x.func ? '<button type="button" class="cmb" data-cmd="' + x.p.id + '" aria-expanded="false" aria-label="Ver as vendas de ' + esc(x.p.nome) + '"><span class="cmseta">▸</span>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b></button>' : avatar(x.p) + '<b>' + esc(x.p.nome) + '</b>') + '</td><td class="n" data-l="Vendido no varejo">' + R(x.varejo, 1) + (x.func && +x.varejo ? ' <button type="button" class="cmf" data-cmf="' + x.p.id + '|varejo" aria-label="Ver só as vendas do varejo de ' + esc(x.p.nome) + '">▾</button>' : '') + '</td><td class="n" data-l="% varejo">' + cp('v', x.p.id, (CV.por || {})[x.p.id], '', 'Percentual do varejo de ' + x.p.nome) + '</td><td class="n" data-l="Vendido no atacado">' + R(x.atacado, 1) + (x.func && +x.atacado ? ' <button type="button" class="cmf" data-cmf="' + x.p.id + '|atacado" aria-label="Ver só as vendas do atacado de ' + esc(x.p.nome) + '">▾</button>' : '') + '</td><td class="n" data-l="% atacado">' + cp('a', x.p.id, (CA.por || {})[x.p.id], '', 'Percentual do atacado de ' + x.p.nome) + '</td><td class="n" data-l="Comissão"><span id="cm_' + x.p.id + '">—</span></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div style="color:#B42336;font-weight:700;min-height:20px;margin-top:8px" id="cmE" role="status"></div><button class="btn" id="cmS">Salvar percentuais</button>' +
        '<p class="sub" style="margin-top:14px">Base: vendas do SS no mês (valor líquido). É atacado quando o cliente da venda é de atacado; venda lançada sem cliente conta como varejo. Esta tela é uma prévia: confira antes de pagar.</p></div>');
      var campo = function (tp, id) { return document.querySelector('#fx [data-cm="' + tp + '"][data-q="' + id + '"]'); };
      var conta = function () { var pv = ler(campo('v', '').value), pa = ler(campo('a', '').value), tot = 0, algum = false;
        eq.forEach(function (x) { var i1 = campo('v', x.p.id), i2 = campo('a', x.p.id); i1.placeholder = pv == null || isNaN(pv) ? '%' : fP(pv); i2.placeholder = pa == null || isNaN(pa) ? '%' : fP(pa); var a = ler(i1.value), b = ler(i2.value); if (a == null) a = pv; if (b == null) b = pa;
          x.pa = a; x.pb = b; var falta = (a == null && +x.varejo > 0) || (b == null && +x.atacado > 0), ruim = (a != null && isNaN(a)) || (b != null && isNaN(b)), v = (+x.varejo) * (a || 0) / 100 + (+x.atacado) * (b || 0) / 100;
          $('cm_' + x.p.id).innerHTML = ruim ? '<span class="pl r">confira o %</span>' : a == null && b == null ? '—' : '<b>' + R(v, 1) + '</b>' + (falta ? '<br><small style="color:#93650B">falta o % ' + (a == null ? 'do varejo' : 'do atacado') + '</small>' : ''); if (!ruim && (a != null || b != null)) { tot += Math.round(v * 100) / 100; algum = true; } });
        $('cmT').textContent = algum ? R(tot, 1) : 'a definir'; Object.keys(DT).forEach(function (k) { if (DT[k].aberto) mostra(k); }); };
      /* 16/12/2026: tocar no nome abre, embaixo, as vendas do mês que geram a comissão dela */
      var DT = {}, pct = function (v) { return v == null || isNaN(v) ? '—' : fP(v) + '%'; };
      var mostra = function (id) { var x = eq.find(function (e) { return e.p.id === id; }), o = DT[id], tr = document.querySelector('#fx tr[data-cmd-l="' + id + '"]'); if (!tr) return; var td = tr.firstChild;
        if (!o.L) { td.innerHTML = '<p class="sub" style="margin:6px 0">Carregando as vendas de ' + esc(x.p.nome) + '…</p>'; return; }
        if (o.erro) { td.innerHTML = '<p class="sub" style="margin:6px 0;color:#B42336">Não deu para carregar agora. Toque no nome de novo.</p>'; return; }
        var L = o.f ? o.L.filter(function (v) { return v.tipo === o.f; }) : o.L, cm = function (v) { var p = v.tipo === 'atacado' ? x.pb : x.pa; return p == null || isNaN(p) ? null : (+v.valor) * p / 100; }, tv = 0, ta = 0, tc = 0, nC = 0;
        var linhas = L.map(function (v) { var c = cm(v); if (v.tipo === 'atacado') ta += +v.valor; else tv += +v.valor; if (c != null) { tc += Math.round(c * 100) / 100; nC++; }
          var pg = (v.pags || []).map(function (q) { return esc(q.forma || 'pagamento') + ' ' + R(q.valor, 1); }).join('<br>') || '<span style="color:#8A95AB">—</span>';
          return '<tr><td>' + esc(String(v.data).split('-').reverse().join('/')) + (v.hora ? '<br><small>' + esc(String(v.hora).slice(0, 5)) + '</small>' : '') + '</td><td>SS-V ' + esc(v.num) + '</td><td>' + (v.os ? 'SS-OS ' + esc(v.os) : '<span style="color:#8A95AB">—</span>') + '</td><td style="text-align:left;white-space:normal;min-width:140px">' + (v.cliente ? esc(v.cliente) : '<span style="color:#93650B">sem cliente</span>') + '</td><td><span class="pl' + (v.tipo === 'atacado' ? ' a' : '') + '">' + v.tipo + '</span></td><td style="text-align:left;font-weight:600;font-size:13px">' + pg + '</td><td>' + R(v.valor, 1) + '</td><td>' + pct(v.tipo === 'atacado' ? x.pb : x.pa) + '</td><td><b>' + (c == null ? '—' : R(c, 1)) + '</b></td></tr>'; }).join('');
        td.innerHTML = '<div class="cmdt"><div class="cmh"><b>' + esc(x.p.nome) + (o.f ? ' · só ' + o.f : '') + ' · ' + MESES_NOME(d) + '</b><span>' + L.length + ' venda' + (L.length === 1 ? '' : 's') + (o.f ? ' · ' + o.f + ' ' + R(tv + ta, 1) : ' · varejo ' + R(tv, 1) + ' · atacado ' + R(ta, 1)) + (nC ? ' · comissão <b>' + R(tc, 1) + '</b>' : ' · digite o % para calcular') + '</span><span class="tbx"><button type="button" data-cmx="x">⤓ Excel</button><button type="button" data-cmx="p">🖨 Imprimir</button></span></div>' +
          (L.length ? '<div style="overflow-x:auto"><table class="cmt"><thead><tr><th>Data</th><th>Venda</th><th>OS</th><th style="text-align:left">Cliente</th><th>Tipo</th><th style="text-align:left">Recebido (forma)</th><th>Valor da venda</th><th>%</th><th>Comissão</th></tr></thead><tbody>' + linhas + '</tbody><tfoot><tr><th colspan="6" style="text-align:left">Total do mês</th><th>' + R(tv + ta, 1) + '</th><th></th><th>' + (nC ? R(tc, 1) : '—') + '</th></tr></tfoot></table></div>' : '<p class="sub">Nenhuma venda dela neste mês.</p>') + '</div>';
        var tit = 'Comissão ' + x.p.nome + (o.f ? ' ' + o.f : '') + ' ' + MESES_NOME(d), copia = function () { var w = document.createElement('div'); w.innerHTML = td.querySelector('.cmdt').innerHTML; var b = w.querySelector('.tbx'); if (b) b.remove(); return w; };
        td.querySelectorAll('[data-cmx]').forEach(function (b) { b.onclick = function () { var w = copia(), tb = w.querySelector('table'); if (!tb) return; if (b.dataset.cmx === 'x') exporta(tb, tit); else imprime(w, tit); }; }); };
      var abreDet = function (bt, id, f) { var x = eq.find(function (e) { return e.p.id === id; }), o = DT[id] = DT[id] || {}, tr = bt.closest('tr'), nb = document.querySelector('#fx [data-cmd="' + id + '"]');
        o.aberto = !(o.aberto && (o.f || null) === (f || null)); o.f = f || null; if (nb) { nb.setAttribute('aria-expanded', o.aberto ? 'true' : 'false'); nb.classList.toggle('on', o.aberto); }
        document.querySelectorAll('#fx [data-cmf^="' + id + '|"]').forEach(function (a) { a.classList.toggle('on', o.aberto && a.dataset.cmf === id + '|' + f); });
        var ex = document.querySelector('#fx tr[data-cmd-l="' + id + '"]'); if (!o.aberto) { if (ex) ex.remove(); return; }
        if (!ex) { ex = document.createElement('tr'); ex.className = 'rh'; ex.setAttribute('data-cmd-l', id); ex.innerHTML = '<td colspan="6"></td>'; tr.parentNode.insertBefore(ex, tr.nextSibling); }
        mostra(id); if (!o.L) api('POST', 'rpc/ges_comissoes_detalhe', { p_ano: d.getFullYear(), p_mes: d.getMonth() + 1, p_func: x.func }).then(function (r) { o.L = r || []; o.erro = false; if (o.aberto) mostra(id); }).catch(function () { o.L = []; o.erro = true; if (o.aberto) mostra(id); o.L = null; }); };
      document.querySelectorAll('#fx [data-cmd]').forEach(function (bt) { bt.onclick = function () { abreDet(bt, bt.dataset.cmd, null); }; });
      document.querySelectorAll('#fx [data-cmf]').forEach(function (bt) { bt.onclick = function () { var a = bt.dataset.cmf.split('|'); abreDet(bt, a[0], a[1]); }; });
      document.querySelectorAll('#fx [data-cm]').forEach(function (i) { i.oninput = function () { $('cmE').textContent = ''; conta(); }; }); conta();
      $('cmS').onclick = function () { var N = { varejo: { padrao: null, por: {} }, atacado: { padrao: null, por: {} } }, ruim = null;
        document.querySelectorAll('#fx [data-cm]').forEach(function (i) { var v = ler(i.value), g = N[i.dataset.cm === 'v' ? 'varejo' : 'atacado']; if (v == null) return; if (isNaN(v)) { ruim = ruim || i; return; } if (i.dataset.q) g.por[i.dataset.q] = v; else g.padrao = v; });
        if (ruim) { $('cmE').textContent = 'Confira o percentual: use um número de 0 a 100.'; ruim.focus(); return; } N.padrao = N.varejo.padrao; N.por = N.varejo.por;
        pedePin('Salvar os percentuais de comissão do varejo e do atacado.', function (quem, pin, fim) { api('POST', 'rpc/salvar_comissao', { p_pct: N, p_por: quem, p_pin: pin }).then(function (r) { fim(r); if (r === 'ok') { tComissoes(); } }).catch(function () { fim('sem internet'); }); }); };
    }).catch(falha); }
  function MESES_NOME(d) { return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); }

  /* ---------- Corrida de vendas: disputa do dia, da semana e do mês ---------- */
  function periodo(m) { var h = new Date(); h.setHours(0, 0, 0, 0); var de = new Date(h);
    if (m === 'sem') { var w = (h.getDay() + 6) % 7; de = new Date(+h - w * 864e5); } if (m === 'mes') de = new Date(h.getFullYear(), h.getMonth(), 1);
    var ant = m === 'dia' ? [new Date(+h - 7 * 864e5), new Date(+h - 7 * 864e5)] : m === 'sem' ? [new Date(+de - 7 * 864e5), new Date(+de - 864e5)] : [new Date(h.getFullYear(), h.getMonth() - 1, 1), new Date(h.getFullYear(), h.getMonth(), 0)];
    return { de: de, ate: h, ant: ant }; }
  function serie(L, m, de) { var P = {};
    L.forEach(function (v) { var p = pessoa(v[2]); if (GER[p.id] || !EQ.some(function (e) { return e[0] === p.id; })) return; var x;
      if (m === 'dia') { var hm2 = String(v[1] || '12:00').split(':'); x = (+hm2[0] * 60 + (+hm2[1] || 0)); } else { var d = new Date(v[0] + 'T12:00:00'); x = Math.round((d - de) / 864e5); }
      (P[p.id] = P[p.id] || { p: p, pts: [], tot: 0, n: 0 }); P[p.id].tot += +v[3] || 0; P[p.id].n++; P[p.id].pts.push([x, P[p.id].tot]); });
    return Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.tot - a.tot; }); }
  function grafCorrida(S, m, de) {
    var Wd = 760, Hd = 300, pl = 64, pr = 70, pt = 16, pb = 30, x0, x1, lab = [];
    if (m === 'dia') { var agora = new Date(), mn = agora.getHours() * 60 + agora.getMinutes(); x0 = 510; x1 = Math.max(1110, Math.min(1260, mn + 10)); for (var hh = 9; hh * 60 <= x1; hh += 2) lab.push([hh * 60, hh + 'h']); }
    else if (m === 'sem') { x0 = 0; x1 = 5; ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].forEach(function (d, i) { lab.push([i, d]); }); }
    else { x0 = 0; x1 = new Date(de.getFullYear(), de.getMonth() + 1, 0).getDate() - 1; [1, 5, 10, 15, 20, 25, x1 + 1].forEach(function (d) { lab.push([d - 1, String(d)]); }); }
    var mx = Math.max.apply(null, S.map(function (s) { return s.tot; }).concat([1])), top = Math.ceil(mx / (mx > 50000 ? 10000 : mx > 10000 ? 5000 : 1000)) * (mx > 50000 ? 10000 : mx > 10000 ? 5000 : 1000);
    var X = function (x) { return pl + (x - x0) / Math.max(1, x1 - x0) * (Wd - pl - pr); }, Y = function (v) { return pt + (1 - v / top) * (Hd - pt - pb); };
    var o = '<svg viewBox="0 0 ' + Wd + ' ' + Hd + '" style="width:100%;height:auto;display:block">';
    for (var i = 0; i <= 4; i++) { var v = top * i / 4; o += '<line x1="' + pl + '" x2="' + (Wd - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(14,22,40,.07)"/><text x="' + (pl - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end" style="font:600 11px system-ui;fill:#8A95AB">' + (v >= 1000 ? (v / 1000).toLocaleString('pt-BR') + ' mil' : v) + '</text>'; }
    lab.forEach(function (l) { o += '<text x="' + X(l[0]) + '" y="' + (Hd - 8) + '" text-anchor="middle" style="font:600 11px system-ui;fill:#8A95AB">' + l[1] + '</text>'; });
    S.forEach(function (s) { var p = [[x0, 0]].concat(s.pts.map(function (q) { return [q[0], q[1]]; })); var d = 'M' + X(p[0][0]) + ',' + Y(0);
      for (var j = 1; j < p.length; j++) { var a = p[j - 1], b = p[j], cxm = (X(a[0]) + X(b[0])) / 2; d += ' C' + cxm + ',' + Y(a[1]) + ' ' + cxm + ',' + Y(b[1]) + ' ' + X(b[0]) + ',' + Y(b[1]); }
      var u = p[p.length - 1]; o += '<path d="' + d + '" fill="none" stroke="' + s.p.cor + '" stroke-width="3" stroke-linecap="round"/><circle cx="' + X(u[0]) + '" cy="' + Y(u[1]) + '" r="11" fill="' + s.p.cor + '" stroke="#fff" stroke-width="2"/><text x="' + X(u[0]) + '" y="' + (Y(u[1]) + 4) + '" text-anchor="middle" style="font:800 9px system-ui;fill:#fff">' + s.p.nome.slice(0, 2).toUpperCase() + '</text>'; });
    return o + '</svg>'; }
  function tCorrida() {
    F.cm = F.cm || 'dia';
    $('fxTop').innerHTML = '<div class="bar">' + [['dia', 'Hoje'], ['sem', 'Semana'], ['mes', 'Mês']].map(function (x) { return '<button class="ch' + (F.cm === x[0] ? ' on' : '') + '" data-cm="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    document.querySelectorAll('#fx [data-cm]').forEach(function (b) { b.onclick = function () { F.cm = b.dataset.cm; tCorrida(); }; });
    var m = F.cm, pr = periodo(m), hj = new Date();
    Promise.all([api('POST', 'rpc/ges_corrida', { p_de: iso(pr.de), p_ate: iso(pr.ate) }), api('POST', 'rpc/ges_corrida', { p_de: iso(pr.ant[0]), p_ate: iso(pr.ant[1]) }), api('GET', 'nave_config?select=valor&chave=eq.metas')]).then(function (r) {
      var S0 = serie(r[0] || [], m, pr.de), A = {}; serie(r[1] || [], m === 'dia' ? 'sem' : m, pr.ant[0]).forEach(function (x) { A[x.p.id] = x.tot; });
      var MT = (r[2] && r[2][0] && r[2][0].valor) || {}, mk = hj.getFullYear() + '-' + pad(hj.getMonth() + 1), kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {};
      var meta = function (id) { return +(mm[id] != null ? mm[id] : mm.padrao != null ? mm.padrao : 120000); };
      var nomeAnt = m === 'dia' ? SEM[hj.getDay()] + ' passada' : m === 'sem' ? 'semana passada' : 'mês passado';
      var lider = S0[0];
      M('<div class="c w8"><h2>' + (m === 'dia' ? 'Corrida de hoje' : m === 'sem' ? 'Corrida da semana' : 'Corrida do mês') + '</h2><p class="sub">Cada linha é uma atendente somando as vendas ' + (m === 'dia' ? 'ao longo do dia (8h30 às 18h30)' : m === 'sem' ? 'de segunda a sábado' : 'dia a dia') + '. Atualiza com as vendas do SS de hora em hora.</p>' + (S0.length ? grafCorrida(S0, m, pr.de) : '<p class="vz">Ainda sem vendas neste período.</p>') + '</div>' +
        '<div class="c w4"><h2>' + (lider ? '🏆 ' + esc(lider.p.nome) + ' na frente' : 'Ranking') + '</h2><p class="sub">Comparando com ' + nomeAnt + '.</p><table><tbody>' +
        S0.map(function (x, i) { var a = A[x.p.id] || 0, pc = a ? (x.tot / a - 1) * 100 : null, mt = meta(x.p.id);
          return '<tr><td style="width:22px;color:#8A95AB;font-weight:800">' + (i + 1) + '</td><td>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b><br><small style="color:#8A95AB">' + x.n + ' vendas' + (pc == null ? '' : ' · <span class="' + (pc >= 0 ? 'up' : 'dn') + '">' + (pc >= 0 ? '▲' : '▼') + Math.abs(pc).toFixed(0) + '%</span>') + '</small>' +
            (m === 'mes' ? '<div style="height:6px;border-radius:6px;background:rgba(14,22,40,.07);margin-top:5px;overflow:hidden"><i style="display:block;height:100%;width:' + Math.min(100, x.tot / mt * 100) + '%;background:' + x.p.cor + '"></i></div>' : '') + '</td><td class="n"><b>' + R(x.tot) + '</b></td></tr>'; }).join('') + '</tbody></table>' +
        (m === 'mes' ? '<p class="sub" style="margin-top:10px">Barra: quanto já fez da meta do mês (' + R(meta('__')) + ').</p>' : '') + '</div>');
    }).catch(falha);
  }
  /* mini corrida de hoje na Sede (ao lado do prédio) */
  function corridaMini() { var el = document.getElementById('sedeCorrida'); if (!el || el.__t && Date.now() - el.__t < 60000) return; el.__t = Date.now();
    var h = new Date(); api('POST', 'rpc/ges_corrida', { p_de: iso(h), p_ate: iso(h) }).then(function (r) { var S0 = serie(r || [], 'dia', h), mx = (S0[0] && S0[0].tot) || 1;
      el.innerHTML = '<div style="font:12px \'JetBrains Mono\',monospace;letter-spacing:2px;color:#2563EB">CORRIDA DE HOJE</div><div style="font-size:20px;font-weight:800;margin:2px 0 10px">' + (S0[0] ? '🏆 ' + esc(S0[0].p.nome) + ' na frente' : 'Ainda sem vendas hoje') + '</div>' +
        S0.map(function (x) { return '<div style="display:grid;grid-template-columns:28px 1fr auto;gap:8px;align-items:center;margin-top:8px"><span class="av" style="display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;color:#fff;font:800 11px system-ui;background:' + x.p.cor + '">' + esc(x.p.nome.slice(0, 2).toUpperCase()) + '</span><div><div style="font-weight:700;font-size:14px">' + esc(x.p.nome) + ' <small style="color:#8A95AB;font-weight:600">' + x.n + ' vendas</small></div><div style="height:7px;border-radius:7px;background:rgba(14,22,40,.07);margin-top:4px;overflow:hidden"><i style="display:block;height:100%;width:' + (x.tot / mx * 100) + '%;background:' + x.p.cor + ';border-radius:7px"></i></div></div><b style="font-variant-numeric:tabular-nums;font-size:14px">' + R(x.tot) + '</b></div>'; }).join('') +
        '<a href="#fx-corrida" style="display:inline-flex;margin-top:14px;font-weight:750;color:#2563EB;text-decoration:none">Ver a corrida da semana e do mês →</a>'; }).catch(function () { el.__t = 0; }); }
  setInterval(corridaMini, 1000);

  /* ---------- Fluxo de vendas: cada venda do dia, por hora e por atendente ---------- */
  function tFluxo() {
    seletorDia(tFluxo);
    var d0 = +F.d, d1 = d0 + 864e5;
    Promise.all([api('POST', 'rpc/ges_dia', { p_data: iso(F.d) }), regsNave().catch(function () { return []; })]).then(function (r) {
      var D = r[0] || { ss: [] }, NV = (r[1] || []).filter(function (x) { return !x.ex && !x.semPag && +x.data >= d0 && +x.data < d1; });
      var L = (D.ss || []).map(function (v) { return { h: v.hora || '', p: pessoa(v.func), cli: v.cliente || 'Consumidor', valor: +v.valor || 0, os: v.os || '', obs: v.obs || '', num: v.num, f: 'SS' }; })
        .concat(NV.map(function (x) { return { h: hm(x.data), p: pessoa(x.dona), fin: x.fin && x.fin !== x.dona ? pessoa(x.fin) : null, cli: (x.cli && x.cli.nome) || 'Sem nome', valor: +x.total || 0, os: x.os, obs: x.canal === 'atacado' ? 'Atacado' : '', f: 'NAVE', desc: +x.desc || 0 }; }))
        .sort(function (a, b) { return a.h < b.h ? -1 : 1; });
      var tot = L.reduce(function (s, x) { return s + x.valor; }, 0), n = L.length;
      var sp = +D.sem_passada || 0, pct = sp ? (tot / sp - 1) * 100 : null;
      var H = {}; for (var h = 8; h <= 19; h++) H[h] = { n: 0, v: 0 };
      L.forEach(function (x) { var hh = +String(x.h).slice(0, 2); if (H[hh]) { H[hh].n++; H[hh].v += x.valor; } });
      var mx = Math.max.apply(null, Object.keys(H).map(function (k) { return H[k].v; })) || 1;
      var P = {}; L.forEach(function (x) { var k = x.p.id; P[k] = P[k] || { p: x.p, n: 0, v: 0, ini: x.h, fim: x.h }; P[k].n++; P[k].v += x.valor; if (x.h < P[k].ini) P[k].ini = x.h; if (x.h > P[k].fim) P[k].fim = x.h; });
      var PP = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.v - a.v; });
      var h1 = '<div class="c w3 k"><small>Vendido no dia</small><b>' + R(tot) + '</b>' + (pct == null ? '' : '<em class="' + (pct >= 0 ? 'up' : 'dn') + '">' + (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct).toFixed(0) + '%</em> <em>vs. ' + SEM[F.d.getDay()] + ' passada</em>') + '</div>' +
        '<div class="c w3 k"><small>Vendas</small><b>' + n + '</b><em>' + (D.sem_passada_n || 0) + ' na semana passada</em></div>' +
        '<div class="c w3 k"><small>Ticket médio</small><b>' + R(n ? tot / n : 0) + '</b><em>por venda</em></div>' +
        '<div class="c w3 k"><small>Primeira · última venda</small><b>' + (n ? L[0].h + ' · ' + L[n - 1].h : '—') + '</b><em>horário das vendas</em></div>';
      var hb = '<div class="c w8"><h2>Vendas por hora</h2><p class="sub">Quanto foi vendido em cada hora do dia.</p><div class="hb">' + Object.keys(H).map(function (k) { var x = H[k]; return '<div><em>' + (x.v ? (x.v >= 1000 ? (x.v / 1000).toFixed(1).replace('.', ',') + 'k' : Math.round(x.v)) : '') + '</em><u style="height:' + Math.max(x.v ? 4 : 0, x.v / mx * 110) + 'px;' + (x.v ? '' : 'background:rgba(14,22,40,.06);height:4px') + '"></u><small>' + k + 'h</small></div>'; }).join('') + '</div></div>';
      var pp = '<div class="c w4"><h2>Por atendente</h2><p class="sub">Vendas do dia e horário da primeira e da última.</p><table><tbody>' + (PP.length ? PP.map(function (x) { return '<tr><td>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b><br><small style="color:#8A95AB">' + x.n + ' vendas · ' + x.ini + '–' + x.fim + '</small></td><td class="n"><b>' + R(x.v) + '</b></td></tr>'; }).join('') : '<tr><td class="vz">Nenhuma venda.</td></tr>') + '</tbody></table></div>';
      var ls = '<div class="c"><h2>Todas as vendas do dia</h2><p class="sub">Em ordem de horário. “SS” veio do SS Ótica (atualiza de hora em hora); “NAVE” foi feita no app.</p><div style="overflow-x:auto"><table><thead><tr><th>Hora</th><th>Atendente</th><th>Cliente</th><th class="hide-m">OS / obs.</th><th style="text-align:right">Valor</th></tr></thead><tbody>' +
        (L.length ? L.map(function (x) { return '<tr><td>' + esc(x.h) + '</td><td>' + avatar(x.p) + esc(x.p.nome) + (x.fin ? ' <small style="color:#8A95AB">→ ' + esc(x.fin.nome) + '</small>' : '') + '</td><td>' + esc(x.cli) + ' <span class="pl ' + (x.f === 'NAVE' ? 'b' : 'x') + '">' + x.f + '</span></td><td class="hide-m" style="color:#4A5670">' + esc([x.os && 'OS ' + x.os, x.obs].filter(Boolean).join(' · ')) + '</td><td class="n"><b>' + R(x.valor, 1) + '</b></td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nenhuma venda neste dia.</td></tr>') + '</tbody></table></div></div>';
      M(h1 + hb + pp + ls);
    }).catch(falha);
  }

  /* ---------- Horários: quem entrou, quando, pausas e saída ---------- */
  function tHoras() {
    seletorDia(tHoras);
    Promise.all([api('POST', 'rpc/ges_atividade', { p_de: iso(F.d), p_ate: iso(F.d) }), api('POST', 'rpc/ges_dia', { p_data: iso(F.d) })]).then(function (r) {
      var A = (r[0] || []).slice().reverse(), SS = (r[1] && r[1].ss) || [];
      var P = {}; EQ.forEach(function (e) { P[e[0]] = { p: pessoa(e[0]), ev: [], vendas: [] }; });
      A.forEach(function (x) { var p = pessoa(x[1]); if (!P[p.id]) P[p.id] = { p: p, ev: [], vendas: [] }; P[p.id].ev.push(x); });
      SS.forEach(function (v) { var p = pessoa(v.func); if (P[p.id]) P[p.id].vendas.push(v.hora); });
      var X = function (t) { var d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); return Math.max(0, Math.min(100, (m - 480) / (1170 - 480) * 100)); };
      var Xh = function (hh) { var p = String(hh).split(':'); var m = +p[0] * 60 + (+p[1] || 0); return Math.max(0, Math.min(100, (m - 480) / (1170 - 480) * 100)); };
      var linhas = Object.keys(P).map(function (k) { var o = P[k]; if (GER[k] && !o.ev.length) return ''; var ev = o.ev, vd = o.vendas.sort();
        var ent = ev.length ? ev[0][0] : null, sai = ev.length ? ev[ev.length - 1][0] : null, pau = [], ab = null, saiuAp = ev.filter(function (x) { return /saiu do aparelho/.test(x[2]); }).pop();
        ev.forEach(function (x) { if (/saiu para pausa/.test(x[2])) ab = x[0]; if (/voltou da pausa/.test(x[2]) && ab) { pau.push([ab, x[0]]); ab = null; } }); if (ab) pau.push([ab, null]);
        var tp = pau.reduce(function (s, x) { return s + ((x[1] || Date.now()) - x[0]); }, 0);
        var semNada = !ev.length && !vd.length;
        var bar = '<div class="tl">' + (ent ? '<i style="left:' + X(ent) + '%;width:' + Math.max(1, X(saiuAp ? saiuAp[0] : sai) - X(ent)) + '%;background:' + o.p.cor + '33"></i>' : '') +
          pau.map(function (x) { return '<i style="left:' + X(x[0]) + '%;width:' + Math.max(.8, X(x[1] || Date.now()) - X(x[0])) + '%;background:repeating-linear-gradient(45deg,#F59E0B66 0 4px,transparent 4px 8px)"></i>'; }).join('') +
          vd.map(function (h) { return '<s title="venda ' + esc(h) + '" style="left:calc(' + Xh(h) + '% - 3px);background:' + o.p.cor + '"></s>'; }).join('') + '</div>';
        return '<div style="padding:12px 0;border-top:1px solid rgba(14,22,40,.06)"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><span>' + avatar(o.p) + '<b>' + esc(o.p.nome) + '</b></span><span style="font-size:13px;color:#4A5670">' +
          (semNada ? '<span class="pl x">sem registro no dia</span>' : (ent ? 'entrou <b>' + hm(ent) + '</b>' : 'sem PIN registrado') + (vd.length ? ' · 1ª venda <b>' + vd[0] + '</b> · última <b>' + vd[vd.length - 1] + '</b>' : '') + (pau.length ? ' · pausas <b>' + Math.round(tp / 6e4) + ' min</b>' : '') + (saiuAp ? ' · saiu <b>' + hm(saiuAp[0]) + '</b>' : sai && sai !== ent ? ' · última ação <b>' + hm(sai) + '</b>' : '')) +
          '</span></div>' + bar + '</div>'; }).join('');
      M('<div class="c"><h2>Horários do dia</h2><p class="sub">Faixa clara: do primeiro ao último registro no app (PIN). Listras: pausas. Tracinhos: cada venda no SS. Expediente 8h–19h30.</p>' + linhas +
        '<div class="hx"><span>8h</span><span>10h</span><span>12h</span><span>14h</span><span>16h</span><span>18h</span><span>19h30</span></div>' +
        '<p class="sub" style="margin-top:12px">Os registros de PIN, pausa e saída passaram a ser guardados no banco em 14/12/2026. Antes disso aparecem só as últimas ações do aparelho e os horários de venda do SS.</p></div>');
    }).catch(falha);
  }

  /* ---------- Quem mexeu: tudo o que cada pessoa fez, com hora ---------- */
  function tMexeu() {
    $('fxTop').innerHTML = '<div class="bar">' + [['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias']].map(function (x) { return '<button class="ch' + (F.per === x[0] ? ' on' : '') + '" data-per="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    document.querySelectorAll('#fx [data-per]').forEach(function (b) { b.onclick = function () { F.per = b.dataset.per; tMexeu(); }; });
    var h = new Date(); h.setHours(0, 0, 0, 0); var de = F.per === 'hoje' ? h : new Date(+h - (+F.per - 1) * 864e5);
    Promise.all([api('POST', 'rpc/ges_atividade', { p_de: iso(de), p_ate: iso(h) }), regsNave().catch(function () { return []; })]).then(function (r) {
      var L = (r[0] || []).map(function (x) { return { t: +x[0], p: pessoa(x[1]), txt: x[2], tipo: 'app' }; });
      (r[1] || []).forEach(function (o) { (o.eventos || []).forEach(function (e) { if (+e[0] < +de) return; var m = String(e[1]).match(/por (\w+)|· (\w+)$/); L.push({ t: +e[0], p: pessoa(m ? (m[1] || m[2]) : o.dona), txt: e[1], os: o.os, tipo: 'os' }); }); });
      L.sort(function (a, b) { return b.t - a.t; });
      var nomes = {}; L.forEach(function (x) { nomes[x.p.id] = x.p; });
      var fil = L.filter(function (x) { return (!F.quem || x.p.id === F.quem) && (!F.q || norm(x.txt + ' ' + (x.os || '')).includes(norm(F.q))); });
      var cnt = {}; L.forEach(function (x) { cnt[x.p.id] = (cnt[x.p.id] || 0) + 1; });
      var dAnt = '';
      M('<div class="c"><div class="bar" style="margin-bottom:12px"><button class="ch' + (F.quem ? '' : ' on') + '" data-q="">Todos · ' + L.length + '</button>' + Object.keys(nomes).map(function (k) { return '<button class="ch' + (F.quem === k ? ' on' : '') + '" data-q="' + k + '">' + esc(nomes[k].nome) + ' · ' + cnt[k] + '</button>'; }).join('') +
        '<input class="q" id="mxQ" placeholder="Buscar: OS, cliente, desconto, pausa…" value="' + esc(F.q) + '"></div>' +
        (fil.length ? fil.slice(0, 400).map(function (x) { var d = dia(new Date(x.t)), cab = d !== dAnt ? '<div style="margin:14px 0 2px;font-weight:800;color:#4A5670;font-size:13px">' + SEM[new Date(x.t).getDay()] + ' · ' + d + '</div>' : ''; dAnt = d;
          return cab + '<div class="ev"><time>' + hm(x.t) + '</time><div>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b> · ' + esc(x.txt) + (x.os ? ' <span class="pl b">OS ' + esc(x.os) + '</span>' : '') + '</div></div>'; }).join('') : '<p class="vz">Nada registrado neste período.</p>') + '</div>');
      document.querySelectorAll('#fx [data-q]').forEach(function (b) { b.onclick = function () { F.quem = b.dataset.q; tMexeu(); }; });
      var q = $('mxQ'); if (F.qf) { F.qf = 0; q.focus(); q.setSelectionRange(q.value.length, q.value.length); } q.oninput = function () { clearTimeout(F.qt); F.qt = setTimeout(function () { F.q = q.value; F.qf = 1; tMexeu(); }, 350); };
    }).catch(falha);
  }

  /* ---------- OS ---------- */
  var ETAPA = ['Na loja', 'No laboratório', 'Pronta na loja', 'Entregue'];
  function etapaDe(o) { if (o.entregue) return 3; var ev = (o.eventos || []).map(function (e) { return String(e[1]); }); var ult = ev.filter(function (t) { return /enviado ao laboratório|recebido do laboratório|entregue ao cliente/.test(t); }).pop() || '';
    if (/entregue ao cliente/.test(ult)) return 3; if (/recebido do laboratório/.test(ult)) return 2; if (/enviado ao laboratório/.test(ult)) return 1; return 0; }
  function tOS() {
    var fs = [['todas', 'Todas'], ['0', 'Na loja'], ['1', 'No laboratório'], ['2', 'Prontas'], ['atr', 'Atrasadas'], ['3', 'Entregues']];
    $('fxTop').innerHTML = '';
    regsNave().then(function (R0) {
      var L = R0.filter(function (o) { return !o.ex; }).map(function (o) { var et = etapaDe(o), ev = o.eventos || [], ult = ev[ev.length - 1] || [o.data, 'Venda concluída'];
        var desde = ev.filter(function (e) { return /enviado ao laboratório/.test(e[1]); }).pop(); var dias = Math.floor((Date.now() - (desde ? desde[0] : o.data)) / 864e5);
        return { o: o, et: et, ult: ult, dias: dias, atr: et === 1 && dias > 10, p: pessoa(o.dona) }; });
      var c = { todas: L.length, atr: L.filter(function (x) { return x.atr; }).length }; [0, 1, 2, 3].forEach(function (k) { c[k] = L.filter(function (x) { return x.et === k; }).length; });
      var fil = L.filter(function (x) { return F.osf === 'todas' || (F.osf === 'atr' ? x.atr : String(x.et) === F.osf); }).sort(function (a, b) { return +b.o.data - +a.o.data; });
      var cor = ['x', 'y', 'g', 'b'];
      M('<div class="c"><div class="bar" style="margin-bottom:12px">' + fs.map(function (f) { return '<button class="ch' + (F.osf === f[0] ? ' on' : '') + '" data-osf="' + f[0] + '">' + f[1] + ' · ' + c[f[0]] + '</button>'; }).join('') + '</div>' +
        '<div style="overflow-x:auto"><table><thead><tr><th>OS</th><th>Cliente</th><th>Atendente</th><th>Fase</th><th class="hide-m">Última ação (quem mexeu)</th></tr></thead><tbody>' +
        (fil.length ? fil.map(function (x) { return '<tr data-osx="' + esc(x.o.os) + '" style="cursor:pointer"><td><b>' + esc(x.o.os) + '</b><br><small style="color:#8A95AB">' + dia(new Date(+x.o.data)) + '</small></td><td>' + esc((x.o.cli && x.o.cli.nome) || '—') + '</td><td>' + avatar(x.p) + esc(x.p.nome) + '</td><td><span class="pl ' + (x.atr ? 'r' : cor[x.et]) + '">' + ETAPA[x.et] + (x.et === 1 ? ' · ' + x.dias + ' d' : '') + '</span></td><td class="hide-m" style="color:#4A5670">' + hm(x.ult[0]) + ' ' + dia(new Date(x.ult[0])) + ' · ' + esc(x.ult[1]) + '</td></tr>' +
          '<tr data-osd="' + esc(x.o.os) + '" hidden><td colspan="5"><div style="padding:4px 0 8px">' + (x.o.eventos || []).slice().reverse().map(function (e) { return '<div class="ev"><time>' + hm(e[0]) + ' ' + dia(new Date(e[0])) + '</time><div>' + esc(e[1]) + '</div></div>'; }).join('') + '</div></td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nenhuma OS aqui.</td></tr>') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">OS feitas no app NAVE. Toque numa OS para ver tudo o que aconteceu com ela e quem fez. As OS antigas do SS entram aqui quando a cópia do SS passar a atualizar sozinha.</p></div>');
      document.querySelectorAll('#fx [data-osf]').forEach(function (b) { b.onclick = function () { F.osf = b.dataset.osf; tOS(); }; });
      document.querySelectorAll('#fx [data-osx]').forEach(function (tr) { tr.onclick = function () { var d = document.querySelector('#fx [data-osd="' + tr.dataset.osx + '"]'); if (d) d.hidden = !d.hidden; }; });
    }).catch(falha);
  }

  /* ---------- WhatsApp ---------- */
  function tWA() {
    $('fxTop').innerHTML = '';
    M('<div class="c w8"><h2>WhatsApp da loja</h2><p class="sub">O que esta tela vai mostrar quando o WhatsApp estiver ligado à NAVE.</p>' +
      '<table><tbody>' + [['Conversas abertas agora', 'quem está atendendo cada cliente e há quanto tempo'], ['Sem resposta há mais de 2 h', 'alerta em vermelho, com o nome da atendente'], ['Tempo de resposta', 'média do dia por atendente'], ['Encerradas com motivo', 'comprou, só orçamento, sem resposta do cliente…'],
        ['Volta no mesmo dia', 'vai para quem encerrou; em outro dia entra na fila mostrando o último atendimento'], ['Resumo do dia', 'conversas, vendas que vieram do WhatsApp e pendências']].map(function (x) { return '<tr><td><b>' + x[0] + '</b></td><td style="color:#4A5670">' + x[1] + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="c w4"><h2>Para ligar</h2><p class="sub">Depende de uma coisa só.</p><p><span class="pl r">Falta</span> A Rúbia te adiciona como administrador do portfólio de negócios dela no Meta (Gerenciador de Negócios). Depois disso eu ligo o número da loja à NAVE sem tirar o WhatsApp do celular.</p><p style="color:#4A5670;font-size:14px">Enquanto isso, a tela de demonstração está no app das vendas (Mais › WhatsApp).</p></div>');
  }

  /* ---------- Equipe e metas ---------- */
  function tEquipe() {
    $('fxTop').innerHTML = '';
    var h = new Date();
    Promise.all([api('POST', 'rpc/ges_painel', { p_ano: h.getFullYear(), p_mes: h.getMonth() + 1 }), api('GET', 'nave_config?select=valor&chave=eq.metas'), api('POST', 'rpc/ges_dia', { p_data: iso(h) })]).then(function (r) {
      var D = r[0] || {}, MT = (r[1] && r[1][0] && r[1][0].valor) || {}, DIA = (r[2] && r[2].ss) || [];
      var mk = h.getFullYear() + '-' + pad(h.getMonth() + 1), kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {};
      var meta = function (id) { return +(mm[id] != null ? mm[id] : mm.padrao != null ? mm.padrao : 120000); };
      var hoje = {}; DIA.forEach(function (v) { var p = pessoa(v.func); hoje[p.id] = hoje[p.id] || { n: 0, v: 0 }; hoje[p.id].n++; hoje[p.id].v += +v.valor || 0; });
      var L = (D.func || []).map(function (f) { return { p: pessoa(f[0]), v: +f[1], n: f[2] }; }).filter(function (x) { return !GER[x.p.id]; });
      var du = 0, dr = 0, fim = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate(); for (var d = 1; d <= fim; d++) { var dd = new Date(h.getFullYear(), h.getMonth(), d).getDay(); if (dd !== 0) { if (d < h.getDate()) du++; else dr++; } }
      M('<div class="c"><h2>Equipe no mês</h2><p class="sub">Vendas do mês, meta, quanto falta e quanto precisa vender por dia útil até o fim do mês (' + dr + ' dias úteis restantes).</p><div style="overflow-x:auto"><table><thead><tr><th>Atendente</th><th style="text-align:right">Hoje</th><th style="text-align:right">Mês</th><th style="text-align:right" class="hide-m">Vendas</th><th style="text-align:right" class="hide-m">Ticket</th><th>Meta</th><th style="text-align:right">Precisa por dia</th></tr></thead><tbody>' +
        L.map(function (x, i) { var mt = meta(x.p.id), p = Math.min(100, x.v / mt * 100), hj = hoje[x.p.id] || { n: 0, v: 0 }; return '<tr><td>' + (i === 0 ? '🏆 ' : '') + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b></td><td class="n">' + R(hj.v) + '<br><small style="color:#8A95AB">' + hj.n + ' vendas</small></td><td class="n"><b>' + R(x.v) + '</b></td><td class="n hide-m">' + x.n + '</td><td class="n hide-m">' + R(x.n ? x.v / x.n : 0) + '</td>' +
          '<td style="min-width:140px"><div style="height:8px;border-radius:8px;background:rgba(14,22,40,.07);overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:' + p + '%;background:' + x.p.cor + '"></i></div><small style="color:#8A95AB">' + p.toFixed(0) + '% de ' + R(mt) + '</small></td><td class="n">' + (x.v >= mt ? '<span class="pl g">meta batida</span>' : R(dr ? (mt - x.v) / dr : mt - x.v)) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:12px">Para mudar a meta: <a href="#fx-metas">🎯 Metas do mês</a> (com o seu PIN).</p></div>');
    }).catch(falha);
  }

  /* ---------- Atacado ---------- */
  var lerN = function (t) { t = String(t || '').trim(); if (!t) return null; if (/^\d+\.\d{1,2}$/.test(t)) t = t.replace('.', ','); var v = parseFloat(t.replace(/\./g, '').replace(',', '.')); return v > 0 ? Math.round(v * 100) / 100 : NaN; };
  var fmN = function (v) { return v == null || v === '' ? '' : (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var INP = 'min-height:38px;border-radius:10px;border:1px solid rgba(14,22,40,.12);background:#fff;padding:0 10px;font:600 15px inherit;width:110px;text-align:right';
  /* ---------- Atacado: tabela das bolinhas + clientes (boleto e preço especial), salvo aqui com o PIN ---------- */
  function tAtac() {
    F.af = F.af || '';
    M(kCli('kA', 'Clientes de atacado', 'óticas e revendas') + kCli('kR', 'Compraram há pouco', 'nos últimos 90 dias') + kCli('kB', 'Permitidos para boleto', 'liberados pela gerência') + kCli('kD', 'Com desconto combinado', 'em pelo menos uma bolinha') +
      '<div class="c w8"><h2>Clientes de atacado</h2><div class="bar" style="margin:8px 0">' + [['', 'Todos'], ['boleto', 'Permitidos para boleto'], ['desconto', 'Com desconto']].map(function (x) { return '<button type="button" class="ch' + (F.af === x[0] ? ' on' : '') + '" data-af="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div id="lcL"></div></div>' +
      '<div class="c w4" style="align-self:start"><h2>Tabela do atacado</h2><p class="sub">Vale para quem não tem desconto combinado.</p><div id="atT"><p class="vz">Carregando…</p></div></div>');
    document.querySelectorAll('#fx [data-af]').forEach(function (b) { b.onclick = function () { F.af = b.dataset.af; tAtac(); }; });
    listaCli($('lcL'), 'atacado', F.af, function (D) { $('kA').textContent = num(D.atacado); $('kR').textContent = num(D.atac_90); $('kB').textContent = num(D.boleto); $('kD').textContent = num(D.desconto); });
    tabAtac().then(function (T) { if (!$('atT')) return;
      $('atT').innerHTML = '<table><tbody>' + BK.map(function (k) { return '<tr><td>' + bola(k) + k + '</td><td class="n"><input id="atb_' + k + '" aria-label="Preço de tabela da bolinha ' + k + '" inputmode="decimal" value="' + fmN(T[k]) + '" style="' + INP + '"></td></tr>'; }).join('') + '</tbody></table><div style="color:#B42336;font-weight:700;min-height:18px" id="atbErr"></div><button class="btn" id="atbSalva" style="width:100%">Salvar tabela</button>';
      $('atbSalva').onclick = function () { var pr = {}; for (var i = 0; i < BK.length; i++) { var v = lerN($('atb_' + BK[i]).value); if (v == null || isNaN(v)) { $('atbErr').textContent = 'Confira o preço da ' + BK[i] + '.'; $('atb_' + BK[i]).focus(); return; } pr[BK[i]] = v; }
        pedePin('Novos preços do atacado valem para todas as vendas de atacado.', function (quem, pin, fim) { api('POST', 'rpc/salvar_tabela_atacado', { p_precos: pr, p_por: quem, p_pin: pin }).then(function (r) { fim(r); if (r === 'ok') tAtac(); }).catch(function () { fim('sem internet'); }); }); };
    }).catch(function () { if ($('atT')) $('atT').innerHTML = '<p class="vz">Sem internet.</p>'; });
  }
  /* ---------- Metas do mês (mesma regra do app: nave_config 'metas', salvar_meta com o PIN) ---------- */
  function tMetas() { $('fxTop').innerHTML = '';
    var h = new Date(), mk = h.getFullYear() + '-' + pad(h.getMonth() + 1), nm = h.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    api('GET', 'nave_config?select=valor&chave=eq.metas').then(function (r) {
      var MT = (r && r[0] && r[0].valor) || {}, kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {}, deste = MT[mk] || {};
      var base = +(mm.padrao != null ? mm.padrao : 120000), EQ5 = [['juliana', 'Juliana'], ['glaucia', 'Gláucia'], ['sandi', 'Sandy'], ['nicole', 'Nycole'], ['gabriele', 'Gabriele']];
      M('<div class="c w6"><h2>Meta de ' + nm + '</h2><p class="sub">Meta de venda do mês de cada atendente. Aparece para todas na Corrida, com quanto falta. ' + (MT[mk] ? '' : 'Ainda não lançada para este mês: vale a do último mês lançado.') + '</p>' +
        '<label style="display:block;font-weight:700;margin:10px 0 4px">Para todas</label><div style="display:flex;gap:8px"><input id="mtT" inputmode="decimal" value="' + fmN(base) + '" style="' + INP + ';width:160px"><button class="btn" data-mt="">Salvar</button></div>' +
        '<label style="display:block;font-weight:700;margin:16px 0 4px">Diferente para alguém (opcional)</label>' + EQ5.map(function (e) { var v = mm[e[0]]; return '<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span style="width:90px">' + e[1] + '</span><input id="mt_' + e[0] + '" inputmode="decimal" placeholder="igual às outras" value="' + (v != null ? fmN(v) : '') + '" style="' + INP + ';width:160px"><button class="btn" data-mt="' + e[0] + '" style="background:#fff;color:#2563EB;border:1px solid rgba(37,99,235,.3)">Salvar</button></div>'; }).join('') +
        '<p class="sub" style="margin-top:12px">Vale na hora no app das meninas. Para a meta do mês que vem, volte aqui no começo do mês.</p></div>' +
        '<div class="c w6"><h2>Como está agora</h2><table><tbody>' + EQ5.map(function (e) { var v = mm[e[0]] != null ? mm[e[0]] : base; return '<tr><td>' + e[1] + '</td><td class="n"><b>' + R(v) + '</b></td></tr>'; }).join('') + '</tbody></table><p class="sub" style="margin-top:8px">Equipe: <b>' + R(EQ5.reduce(function (a, e) { return a + +(mm[e[0]] != null ? mm[e[0]] : base); }, 0)) + '</b> no mês.' + (deste.por ? ' Lançada por ' + (deste.por === 'mae' ? 'Rúbia' : 'Synnuhê') + '.' : '') + '</p></div>');
      document.querySelectorAll('#fx [data-mt]').forEach(function (b) { b.onclick = function () { var qm = b.dataset.mt || null, inp = $(qm ? 'mt_' + qm : 'mtT'), v = lerN(inp.value); if (v == null || isNaN(v)) { inp.focus(); return; }
        pedePin((qm ? EQ5.find(function (e) { return e[0] === qm; })[1] : 'Todas') + ': ' + R(v, 1) + ' em ' + h.toLocaleDateString('pt-BR', { month: 'long' }) + '.', function (quem, pin, fim) { api('POST', 'rpc/salvar_meta', { p_mes: mk, p_valor: v, p_por: quem, p_pin: pin, p_quem: qm }).then(function (r) { fim(r); if (r === 'ok') tMetas(); }).catch(function () { fim('sem internet'); }); }); }; });
    }).catch(falha);
  }
  /* ---------- Trocar meu PIN (o mesmo PIN vale aqui e no app) ---------- */
  function tPin() { $('fxTop').innerHTML = '';
    var quem = 'pai'; try { quem = sessionStorage.getItem('ges-quem') || 'pai'; } catch (e) {}
    var cp = function (id, t) { return '<label style="display:block;font-weight:700;margin:12px 0 4px">' + t + '</label><input id="' + id + '" type="password" inputmode="numeric" maxlength="4" autocomplete="off" style="' + INP + ';width:140px;letter-spacing:8px;text-align:center">'; };
    M('<div class="c w6"><h2>Trocar o PIN de ' + (quem === 'mae' ? 'Rúbia' : 'Synnuhê') + '</h2><p class="sub">O PIN novo vale na hora aqui na gestão e no app das vendas, em todos os aparelhos. Evite 1111, 1234 ou datas fáceis.</p>' +
      cp('pA', 'PIN atual') + cp('pN', 'PIN novo (4 números)') + cp('pC', 'Repita o PIN novo') + '<div style="font-weight:700;min-height:22px;margin-top:10px" id="pMsg"></div><button class="btn" id="pOk">Trocar PIN</button></div>');
    $('pOk').onclick = function () { var a = $('pA').value, n = $('pN').value, c = $('pC').value, msg = function (t, ok) { $('pMsg').style.color = ok ? '#14965B' : '#D93A4A'; $('pMsg').textContent = t; };
      if (!/^\d{4}$/.test(a) || !/^\d{4}$/.test(n)) return msg('Os PINs têm 4 números.'); if (n !== c) return msg('O PIN novo e a repetição não bateram.'); if (n === a) return msg('O novo tem que ser diferente do atual.');
      if (/^(\d)\1{3}$/.test(n) || '0123456789 9876543210'.indexOf(n) >= 0) return msg('Esse PIN é fácil demais. Escolha outro.');
      msg('Salvando…', 1); api('POST', 'rpc/trocar_pin', { p_id: quem, p_antigo: a, p_novo: n }).then(function (r) {
        var MM = { antigo_errado: 'O PIN atual não confere.', fraco: 'Esse PIN é fácil demais. Escolha outro.', igual: 'O novo tem que ser diferente do atual.', repetido: 'Esse PIN já é de outra pessoa. Escolha outro.' };
        if (r === 'ok') { ['pA', 'pN', 'pC'].forEach(function (i) { $(i).value = ''; }); msg('PIN trocado ✓ A partir de agora use o PIN novo em todos os aparelhos.', 1); } else msg(MM[r] || 'Não trocou. Tente de novo.'); }).catch(function () { msg('Sem internet.'); }); }; }

  /* PIN guardado por 10 minutos depois de um acerto, para não pedir a cada clique */
  var PINC = null;
  function comPin(msg, fn) { if (PINC && Date.now() - PINC.t < 6e5) { fn(PINC.q, PINC.p, function (r) { if (r === 'pin') { PINC = null; comPin(msg, fn); } else if (r !== 'ok') alert(r === 'sem internet' ? 'Sem internet.' : 'Não salvou.'); }); return; }
    pedePin(msg, function (q, p, fim) { fn(q, p, function (r) { if (r === 'ok') PINC = { q: q, p: p, t: Date.now() }; fim(r); }); }); }
  var docF = function (d) { d = String(d || '').replace(/\D/g, ''); return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : d; };
  var dBR = function (x) { if (!x) return '—'; var d = new Date(String(x).slice(0, 10) + 'T12:00:00'); return dia(d) + '/' + String(d.getFullYear()).slice(2); };
  var MESN = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var CATD = ['Aluguel e condomínio', 'Salários e encargos', 'Fornecedores (mercadoria)', 'Laboratório', 'Impostos', 'Água, luz, internet', 'Marketing', 'Cartão e taxas', 'Manutenção', 'Outros'];

  /* ---------- Financeiro (dados reais: recebimentos do SS, notas de compra e contas lançadas aqui) ---------- */
  function tFinanceiro() { $('fxTop').innerHTML = '<button class="btn" id="dpNova">+ Lançar conta a pagar</button>'; $('dpNova').onclick = function () { formD({}); };
    function formD(x) { var b = $('dpF'); if (!b) return; b.hidden = false;
      b.innerHTML = '<h2>' + (x.id ? 'Editar conta' : 'Nova conta a pagar') + '</h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:10px">' +
        '<label>Descrição<input id="dp_descricao" class="q" style="width:100%" value="' + esc(x.descricao || '') + '" placeholder="Ex.: Aluguel dezembro"></label>' +
        '<label>Categoria<select id="dp_categoria" class="q" style="width:100%">' + CATD.map(function (c) { return '<option' + (x.categoria === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
        '<label>Fornecedor / a quem<input id="dp_fornecedor" class="q" style="width:100%" value="' + esc(x.fornecedor || '') + '"></label>' +
        '<label>Valor (R$)<input id="dp_valor" class="q" style="width:100%" inputmode="decimal" value="' + (x.valor ? fmN(x.valor) : '') + '"></label>' +
        '<label>Vencimento<input id="dp_vence" type="date" class="q" style="width:100%" value="' + (x.vence || iso(new Date())) + '"></label>' +
        '<label>Situação<select id="dp_pago" class="q" style="width:100%"><option value="">A pagar</option><option value="1"' + (x.pago ? ' selected' : '') + '>Paga</option></select></label></div>' +
        '<div id="dpErr" style="color:#D93A4A;font-weight:700;min-height:20px;margin-top:8px"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="dpSalva">Salvar</button><button class="btn" id="dpX" style="background:#fff;color:#0E1628;border:1px solid rgba(14,22,40,.12)">Cancelar</button>' + (x.id ? '<button class="btn" id="dpDel" style="background:#fff;color:#D93A4A;border:1px solid rgba(217,58,74,.3)">Excluir</button>' : '') + '</div>';
      b.scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('dpX').onclick = function () { b.hidden = true; };
      var envia = function (p, msg) { comPin(msg, function (q, pin, fim) { api('POST', 'rpc/salvar_despesa', { p: p, p_por: q, p_pin: pin }).then(function (r) { fim(r); if (r === 'ok') tFinanceiro(); }).catch(function () { fim('sem internet'); }); }); };
      if ($('dpDel')) $('dpDel').onclick = function () { envia({ id: x.id, excluir: '1' }, 'Excluir a conta "' + x.descricao + '".'); };
      $('dpSalva').onclick = function () { var v = lerN($('dp_valor').value), d = $('dp_descricao').value.trim(); if (!d) { $('dpErr').textContent = 'Escreva a descrição.'; return; } if (v == null || isNaN(v)) { $('dpErr').textContent = 'Confira o valor.'; return; }
        envia({ id: x.id || '', descricao: d, categoria: $('dp_categoria').value, fornecedor: $('dp_fornecedor').value.trim(), valor: v, vence: $('dp_vence').value, pago: !!$('dp_pago').value }, d + ': ' + R(v, 1) + '.'); }; }
    api('POST', 'rpc/ges_financeiro', {}).then(function (D) { D = D || {};
      var MS = D.meses || [], at = MS[MS.length - 1] || {}, ant = MS[MS.length - 2] || {}, DP = D.despesas || [], hj = iso(new Date());
      var aberto = DP.filter(function (d) { return !d.pago; }), venc = aberto.filter(function (d) { return d.vence < hj; }), somA = aberto.reduce(function (a, d) { return a + +d.valor; }, 0);
      var said = function (m) { return (+m.compras || 0) + (+m.despesas || 0); }, mx = Math.max.apply(null, MS.map(function (m) { return Math.max(+m.entradas || 0, said(m)); }).concat([1]));
      var pct = function (a, b) { return b ? Math.round((a / b - 1) * 100) : null; }, pE = pct(+at.entradas, +ant.entradas);
      M('<div class="c w3 k"><small>Entradas no mês</small><b>' + R(at.entradas) + '</b><em>' + 'recebido nas vendas · mês passado ' + R(ant.entradas) + '</em></div>' +
        '<div class="c w3 k"><small>Compras de mercadoria</small><b>' + R(at.compras) + '</b><em>notas de compra do mês</em></div>' +
        '<div class="c w3 k"><small>Contas lançadas no mês</small><b>' + R(at.despesas) + '</b><em>' + (at.despesas ? 'aluguel, salários, etc.' : 'lance abaixo as contas fixas') + '</em></div>' +
        '<div class="c w3 k"><small>A pagar (em aberto)</small><b' + (venc.length ? ' style="color:#D93A4A"' : '') + '>' + R(somA) + '</b><em>' + aberto.length + ' conta(s)' + (venc.length ? ' · ' + venc.length + ' vencida(s)' : '') + '</em></div>' +
        '<div class="c" id="dpF" hidden></div>' +
        '<div class="c w8"><h2>Contas a pagar</h2><p class="sub">Lance aqui as contas da loja (aluguel, salários, laboratório, impostos…). Toque numa conta para editar ou marcar como paga.</p><div style="overflow-x:auto"><table><thead><tr><th>Vence</th><th>Conta</th><th class="hide-m">Categoria</th><th style="text-align:right">Valor</th><th>Situação</th></tr></thead><tbody>' +
          (DP.length ? DP.map(function (d, i) { var vc = !d.pago && d.vence < hj; return '<tr data-dp="' + i + '" style="cursor:pointer"><td>' + dBR(d.vence) + '</td><td><b>' + esc(d.descricao) + '</b>' + (d.fornecedor ? '<br><small style="color:#8A95AB">' + esc(d.fornecedor) + '</small>' : '') + '</td><td class="hide-m">' + esc(d.categoria || '') + '</td><td class="n"><b>' + R(d.valor, 1) + '</b></td><td>' + (d.pago ? '<span class="pl g">paga</span>' : vc ? '<span class="pl r" style="background:#FDE8EA;color:#B42336">vencida</span>' : '<span class="pl x">a pagar</span>') + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="vz">Nenhuma conta lançada ainda. Toque em “+ Lançar conta a pagar”.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="c w4"><h2>Recebido no mês, por forma</h2><table><tbody>' + ((D.formas_mes || []).map(function (f) { return '<tr><td>' + esc(f.f) + '<br><small style="color:#8A95AB">' + f.n + ' pagamentos</small></td><td class="n"><b>' + R(f.v) + '</b></td></tr>'; }).join('') || '<tr><td class="vz">Nada ainda.</td></tr>') + '</tbody></table></div>' +
        '<div class="c"><h2>Entradas × saídas, mês a mês</h2><p class="sub">Entradas = recebido nas vendas (SS Ótica). Saídas = notas de compra + contas lançadas aqui. Azul entradas, vermelho saídas.</p><div class="hb" style="height:190px">' +
          MS.map(function (m) { var e = +m.entradas || 0, sd = said(m); return '<div title="' + m.m + '"><em>' + (e >= 1000 ? Math.round(e / 1000) + 'k' : '') + '</em><span style="display:flex;gap:2px;align-items:flex-end;height:140px;width:100%;justify-content:center"><u style="height:' + Math.max(2, e / mx * 140) + 'px;width:45%;max-width:16px"></u><u style="height:' + Math.max(2, sd / mx * 140) + 'px;width:45%;max-width:16px;background:#E0364B"></u></span><small>' + MESN[+m.m.slice(5) - 1] + '</small></div>'; }).join('') + '</div></div>' +
        '<div class="c w6"><h2>Boletos (últimos 60 dias)</h2><p class="sub">Vendas pagas com boleto no SS. A confirmação do pagamento no banco ainda não está ligada.</p><div style="overflow-x:auto;max-height:340px"><table><tbody>' + ((D.boletos || []).map(function (b) { return '<tr><td>' + dBR(b.dt) + '</td><td>' + esc(b.cliente || 'Venda ' + b.venda) + '</td><td class="n"><b>' + R(b.valor, 1) + '</b></td></tr>'; }).join('') || '<tr><td class="vz">Nenhum.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="c w6"><h2>Últimas notas de compra</h2><div style="overflow-x:auto;max-height:340px"><table><tbody>' + ((D.compras_ult || []).map(function (n) { return '<tr><td>' + dBR(n.emissao) + '</td><td>' + esc(n.nome) + '<br><small style="color:#8A95AB">NF ' + esc(n.numero || '') + '</small></td><td class="n"><b>' + R(n.valor, 1) + '</b></td></tr>'; }).join('') || '<tr><td class="vz">Nenhuma.</td></tr>') + '</tbody></table></div></div>');
      document.querySelectorAll('#fx [data-dp]').forEach(function (tr) { tr.onclick = function () { formD(DP[+tr.dataset.dp]); }; });
    }).catch(falha);
  }

  /* ---------- Relatório diário da loja (câmeras), 19/12/2026: só abre com o PIN do Synnuhê ou da Rúbia; o PIN fica só na memória por 10 min ---------- */
  var RELP = null;
  function mdHtml(t) { var L = String(t || '').split(/\r?\n/), h = '', lista = false, tab = false;
    var inl = function (x) { return esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1<i>$2</i>'); };
    var fecha = function () { if (lista) { h += '</ul>'; lista = false; } if (tab) { h += '</tbody></table></div>'; tab = false; } };
    L.forEach(function (l) { var x = l.trim();
      if (/^\|.*\|$/.test(x)) { if (/^\|[\s:|-]+\|$/.test(x)) return; if (lista) { h += '</ul>'; lista = false; } if (!tab) { h += '<div style="overflow-x:auto"><table><tbody>'; tab = true; } h += '<tr>' + x.slice(1, -1).split('|').map(function (c) { return '<td>' + inl(c.trim()) + '</td>'; }).join('') + '</tr>'; return; }
      if (tab) { h += '</tbody></table></div>'; tab = false; }
      if (/^[-*•] /.test(x)) { if (!lista) { h += '<ul style="margin:4px 0 8px 18px;padding:0">'; lista = true; } h += '<li style="margin:3px 0">' + inl(x.slice(2)) + '</li>'; return; }
      fecha();
      if (/^### /.test(x)) h += '<h3 style="margin:14px 0 4px;font-size:15px">' + inl(x.slice(4)) + '</h3>';
      else if (/^## /.test(x)) h += '<h2 style="margin:18px 0 6px">' + inl(x.slice(3)) + '</h2>';
      else if (/^# /.test(x)) h += '<h2 style="margin:6px 0 8px;font-size:20px">' + inl(x.slice(2)) + '</h2>';
      else if (x) h += '<p style="margin:6px 0;line-height:1.5">' + inl(x) + '</p>'; });
    fecha(); return h; }
  function tRelatorio(diaSel) { $('fxTop').innerHTML = '';
    var pede = function () { M('<div class="c w6"><h2>🔒 Relatório diário da loja</h2><p class="sub">O relatório das câmeras só abre com o PIN do Synnuhê ou da Rúbia. As vendedoras não têm acesso.</p><button class="btn" id="rlAbre" style="margin-top:8px">Abrir com meu PIN</button></div>');
      $('rlAbre').onclick = function () { pedePin('Para ver o relatório das câmeras.', function (q, p, fim) { carrega(q, p, diaSel, fim); }); }; };
    var carrega = function (q, p, dia, fim) { api('POST', 'rpc/ges_relatorio_loja', { p_por: q, p_pin: p, p_dia: dia || null }).then(function (D) { D = D || {};
        if (D.erro === 'pin') { RELP = null; if (fim) fim('pin'); else pede(); return; } if (D.erro) { if (fim) fim(D.erro); return; }
        RELP = { q: q, p: p, t: Date.now() }; if (fim) fim('ok'); mostra(D); }).catch(function () { if (fim) fim('sem internet'); else falha(); }); };
    var mostra = function (D) { var DS = D.dias || [];
      M('<div class="c w3"><h2>Dias</h2><p class="sub">Toque num dia.</p><div style="display:flex;flex-direction:column;gap:4px;max-height:560px;overflow:auto">' + (DS.length ? DS.map(function (x) { var d = new Date(x.dia + 'T12:00:00'); return '<button data-rd="' + x.dia + '" style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;padding:10px 12px;border-radius:12px;cursor:pointer;font:700 14px Inter,system-ui,sans-serif;' + (x.dia === D.dia ? 'background:#2563EB;color:#fff;border:0' : 'background:#fff;color:#0E1628;border:1px solid rgba(14,22,40,.12)') + '"><span>' + SEM[d.getDay()].slice(0, 3) + ' ' + dia(d) + '</span><span style="font-weight:600;font-size:12px;opacity:.8">' + (x.clientes != null ? x.clientes + ' clientes' : '') + '</span></button>'; }).join('') : '<p class="vz">Ainda não chegou nenhum relatório.</p>') + '</div></div>' +
        '<div class="c w9">' + (D.texto ? '<small style="color:#8A95AB">' + (D.pdf ? 'PDF ' + esc(D.pdf) : esc(D.titulo || '')) + '</small>' + mdHtml(D.texto) : '<p class="vz">Sem relatório para este dia.</p>') + '</div>');
      document.querySelectorAll('#fx [data-rd]').forEach(function (b) { b.onclick = function () { if (RELP && Date.now() - RELP.t < 6e5) carrega(RELP.q, RELP.p, b.dataset.rd); else { RELP = null; diaSel = b.dataset.rd; pede(); } }; });
    };
    if (RELP && Date.now() - RELP.t < 6e5) carrega(RELP.q, RELP.p, diaSel); else pede(); }

  /* ---------- Equipe e permissões ---------- */
  function tAcessos() { $('fxTop').innerHTML = '';
    var h = new Date(); h.setHours(0, 0, 0, 0);
    Promise.all([api('GET', 'pessoas_pin?select=id,atualizado_em'), api('POST', 'rpc/ges_atividade', { p_de: iso(new Date(+h - 29 * 864e5)), p_ate: iso(h) })]).then(function (r) {
      var PP = {}; (r[0] || []).forEach(function (x) { PP[x.id] = x; }); var A = r[1] || [], ult = {}, hoje = {};
      A.forEach(function (x) { var id = pessoa(x[1]).id; if (!ult[id] || +x[0] > ult[id]) ult[id] = +x[0]; if (+x[0] >= +h) hoje[id] = (hoje[id] || 0) + 1; });
      var P = [['pai', 'Synnuhê', 'Gerência · dono'], ['mae', 'Rúbia', 'Gerência · financeiro']].concat(EQ.map(function (e) { return [e[0], e[1], 'Consultora de vendas']; }));
      var qd = function (t) { if (!t) return '—'; var d = new Date(t); return (+d >= +h ? 'hoje ' : dia(d) + ' ') + hm(t); };
      var PER = [['Vender, orçamento, fila da vez', 1, 1], ['Abrir e acompanhar OS', 1, 1], ['Dar desconto acima do normal', 0, 1], ['Cancelar venda', 0, 1], ['Ver a gestão (painel, relatórios, financeiro)', 0, 1], ['Mudar metas, atacado, comissões', 0, 1], ['Trocar o próprio PIN', 1, 1]];
      M('<div class="c w8"><h2>Pessoas</h2><p class="sub">Cada uma entra com o próprio PIN. Tudo o que fazem fica registrado em <a href="#fx-mexeu">Quem mexeu</a>.</p><div style="overflow-x:auto"><table><thead><tr><th>Pessoa</th><th class="hide-m">Papel</th><th>PIN</th><th>Último uso</th><th style="text-align:right">Ações hoje</th></tr></thead><tbody>' +
        P.map(function (x) { var p = PP[x[0]]; return '<tr><td>' + avatar(pessoa(x[0])) + '<b>' + esc(x[1]) + '</b></td><td class="hide-m">' + x[2] + '</td><td>' + (p ? '<span class="pl g">ativo</span><br><small style="color:#8A95AB">trocado ' + (p.atualizado_em ? dBR(p.atualizado_em) : '—') + '</small>' : '<span class="pl x">sem PIN</span>') + '</td><td>' + qd(ult[x[0]]) + '</td><td class="n">' + (hoje[x[0]] || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="sub" style="margin-top:10px">Pessoa nova sem PIN (como a Simone): o PIN é criado no app das vendas, em Mais › Gerência, com o seu PIN. Cada uma troca o próprio PIN em Mais › Trocar meu PIN.</p></div>' +
        '<div class="c w4"><h2>Quem pode o quê</h2><table><thead><tr><th></th><th style="text-align:center">Meninas</th><th style="text-align:center">Gerência</th></tr></thead><tbody>' + PER.map(function (x) { var ic = function (v) { return v ? '<span style="color:#14965B;font-weight:800">✓</span>' : '<span style="color:#B0B8C8">—</span>'; }; return '<tr><td>' + x[0] + '</td><td style="text-align:center">' + ic(x[1]) + '</td><td style="text-align:center">' + ic(x[2]) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="sub" style="margin-top:10px">A gestão só abre com o PIN do Synnuhê ou da Rúbia.</p><a class="btn" href="#fx-pin" style="display:inline-flex;align-items:center;text-decoration:none;margin-top:6px">🔑 Trocar meu PIN</a></div>');
    }).catch(falha);
  }

  /* ---------- Fornecedores e laboratórios (notas de compra e OS do SS) ---------- */
  function tFornecedores() {
    F.fv = F.fv || 'f';
    $('fxTop').innerHTML = '<div class="bar"><button class="ch' + (F.fv === 'f' ? ' on' : '') + '" data-fv="f">Fornecedores de produto</button><button class="ch' + (F.fv === 'l' ? ' on' : '') + '" data-fv="l">Laboratórios</button><input class="q" id="fvQ" placeholder="Buscar" value="' + esc(F.fq || '') + '"></div>';
    document.querySelectorAll('#fx [data-fv]').forEach(function (b) { b.onclick = function () { F.fv = b.dataset.fv; tFornecedores(); }; });
    var D = null, pinta = function () { if (!D) return; var q = norm(F.fq || '');
      if (F.fv === 'l') { var L = (D.labs || []).filter(function (x) { return !q || norm(x.lab).indexOf(q) >= 0; }), mx = Math.max.apply(null, L.map(function (x) { return +x.n12; }).concat([1]));
        M('<div class="c"><h2>Laboratórios</h2><p class="sub">OS mandadas para cada laboratório (pelo SS Ótica). “A entregar” = óculos ainda não entregues ao cliente.</p><div style="overflow-x:auto"><table><thead><tr><th>Laboratório</th><th>OS nos últimos 12 meses</th><th style="text-align:right">A entregar</th><th style="text-align:right" class="hide-m">Total de OS</th></tr></thead><tbody>' +
          (L.map(function (x) { return '<tr><td><b>' + esc(x.lab) + '</b></td><td style="min-width:160px"><div style="display:flex;align-items:center;gap:8px"><div style="flex:1;height:8px;border-radius:8px;background:rgba(14,22,40,.07);overflow:hidden"><i style="display:block;height:100%;width:' + (x.n12 / mx * 100) + '%;background:#2563EB"></i></div><b style="width:44px;text-align:right">' + x.n12 + '</b></div></td><td class="n">' + (x.aent ? '<b style="color:#B7791F">' + x.aent + '</b>' : '0') + '</td><td class="n hide-m">' + x.n + '</td></tr>'; }).join('') || '<tr><td class="vz" colspan="4">Nenhum.</td></tr>') + '</tbody></table></div></div>'); return; }
      var FF = (D.fornec || []).filter(function (x) { return !q || norm(x.nome).indexOf(q) >= 0 || String(x.cnpj || '').indexOf(q.replace(/\D/g, '') || '§') >= 0; }), t12 = FF.reduce(function (a, x) { return a + +x.v12; }, 0);
      M('<div class="c w4 k"><small>Comprado nos últimos 12 meses</small><b>' + R(t12) + '</b><em>' + FF.filter(function (x) { return +x.v12 > 0; }).length + ' fornecedores ativos</em></div><div class="c w8"><h2>Fornecedores de produto</h2><p class="sub">Pelas notas de compra importadas do SS Ótica, do que mais comprou no último ano para o que menos.</p></div>' +
        '<div class="c"><div style="overflow-x:auto"><table><thead><tr><th>Fornecedor</th><th class="hide-m">CNPJ</th><th style="text-align:right">Últimos 12 meses</th><th style="text-align:right" class="hide-m">Total</th><th style="text-align:right" class="hide-m">Notas</th><th>Última compra</th></tr></thead><tbody>' +
        (FF.slice(0, 200).map(function (x) { return '<tr><td><b>' + esc(x.nome) + '</b></td><td class="hide-m">' + esc(docF(x.cnpj)) + '</td><td class="n"><b>' + R(x.v12) + '</b></td><td class="n hide-m">' + R(x.tot) + '</td><td class="n hide-m">' + x.n + '</td><td>' + dBR(x.ult) + '</td></tr>'; }).join('') || '<tr><td class="vz" colspan="6">Nenhum.</td></tr>') + '</tbody></table></div></div>'); };
    $('fvQ').oninput = function () { F.fq = this.value; clearTimeout(F.ft); F.ft = setTimeout(pinta, 200); };
    api('POST', 'rpc/ges_fornecedores', {}).then(function (r) { D = r || {}; pinta(); }).catch(falha);
  }

  /* ---------- Triagem CNPJ: cada empresa é atacado ou varejo ---------- */
  function tTriagem() {
    F.tf = F.tf || 'sem';
    $('fxTop').innerHTML = '<input class="q" id="trQ" placeholder="Buscar empresa ou CNPJ" value="' + esc(F.tq || '') + '">';
    var L = null, pinta = function () { if (!L) return; var q = norm(F.tq || ''), dq = (F.tq || '').replace(/\D/g, '');
      var nA = L.filter(function (x) { return x.tipo === 'atacado'; }).length, nV = L.filter(function (x) { return x.tipo === 'varejo'; }).length, nS = L.length - nA - nV;
      var V = L.filter(function (x) { return (F.tf === 'todas' || (F.tf === 'sem' ? !x.tipo : x.tipo === F.tf)) && (!q || norm(x.nome + ' ' + (x.fantasia || '')).indexOf(q) >= 0 || (dq && String(x.doc).indexOf(dq) >= 0)); });
      M('<div class="c w3 k"><small>Empresas (CNPJ)</small><b>' + L.length + '</b><em>no cadastro do SS</em></div><div class="c w3 k"><small>Atacado</small><b>' + nA + '</b><em>óticas e revendas</em></div><div class="c w3 k"><small>Varejo</small><b>' + nV + '</b><em>empresa comprando para uso</em></div><div class="c w3 k"><small>Sem classificação</small><b>' + nS + '</b><em>' + Math.round((L.length - nS) / Math.max(1, L.length) * 100) + '% feito</em></div>' +
        '<div class="c"><div class="bar" style="margin-bottom:10px">' + [['sem', 'Sem classificação'], ['atacado', 'Atacado'], ['varejo', 'Varejo'], ['todas', 'Todas']].map(function (x) { return '<button class="ch' + (F.tf === x[0] ? ' on' : '') + '" data-tf="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<p class="sub">Comece pelas que mais compraram. O PIN é pedido uma vez e vale por 10 minutos. Empresa com boleto liberado ou preço especial já conta como atacado.</p><div style="overflow-x:auto"><table><thead><tr><th>Empresa</th><th class="hide-m">CNPJ</th><th style="text-align:right">Compras</th><th class="hide-m">Última</th><th>É…</th></tr></thead><tbody>' +
        (V.slice(0, 150).map(function (x) { var bt = function (t, l) { return '<button class="ch' + (x.tipo === t ? ' on' : '') + '" data-tr="' + x.doc + '" data-tt="' + t + '">' + l + '</button>'; }; return '<tr><td><b>' + esc(x.fantasia || x.nome) + '</b>' + (x.fantasia && x.fantasia !== x.nome ? '<br><small style="color:#8A95AB">' + esc(x.nome) + '</small>' : '') + '</td><td class="hide-m">' + esc(docF(x.doc)) + '</td><td class="n"><b>' + R(x.tot) + '</b><br><small style="color:#8A95AB">' + (x.n || 0) + ' compras</small></td><td class="hide-m">' + dBR(x.ult) + '</td><td style="white-space:nowrap">' + bt('atacado', 'Atacado') + ' ' + bt('varejo', 'Varejo') + '</td></tr>'; }).join('') || '<tr><td class="vz" colspan="5">Nenhuma aqui.</td></tr>') + '</tbody></table></div>' + (V.length > 150 ? '<p class="sub">Mostrando 150 de ' + V.length + '. Use a busca.</p>' : '') + '</div>');
      document.querySelectorAll('#fx [data-tf]').forEach(function (b) { b.onclick = function () { F.tf = b.dataset.tf; pinta(); }; });
      document.querySelectorAll('#fx [data-tr]').forEach(function (b) { b.onclick = function () { var x = L.find(function (y) { return y.doc === b.dataset.tr; }), t = x.tipo === b.dataset.tt ? '' : b.dataset.tt;
        comPin((x.fantasia || x.nome) + ': ' + (t || 'sem classificação') + '.', function (q2, pin, fim) { api('POST', 'rpc/salvar_triagem', { p_doc: x.doc, p_tipo: t, p_por: q2, p_pin: pin }).then(function (r) { fim(r); if (r === 'ok') { x.tipo = t || null; pinta(); } }).catch(function () { fim('sem internet'); }); }); }; });
    };
    $('trQ').oninput = function () { F.tq = this.value; clearTimeout(F.tt); F.tt = setTimeout(pinta, 200); };
    api('POST', 'rpc/ges_triagem', {}).then(function (r) { L = r || []; pinta(); }).catch(falha);
  }

  /* ---------- padrão SS: toda tabela ganha Excel e Imprimir ---------- */
  function enfeita() { document.querySelectorAll('#fxM table').forEach(function (tb, i) { var c = tb.closest('.c'); if (!c || c.querySelector('.tbx')) return; var h = c.querySelector('h2');
    var bx = document.createElement('div'); bx.className = 'tbx'; bx.innerHTML = '<button type="button" data-tx="x">⤓ Excel</button><button type="button" data-tx="p">🖨 Imprimir</button>';
    if (h) { h.style.display = 'flex'; h.style.alignItems = 'center'; h.style.gap = '10px'; h.style.flexWrap = 'wrap'; h.appendChild(bx); } else c.insertBefore(bx, c.firstChild);
    bx.querySelector('[data-tx="x"]').onclick = function () { exporta(tb, (h ? h.firstChild.textContent : 'tabela').trim()); };
    bx.querySelector('[data-tx="p"]').onclick = function () { imprime(c, (h ? h.firstChild.textContent : '').trim()); }; }); }
  function exporta(tb, nome) { var L = [].filter.call(tb.querySelectorAll('tr'), function (tr) { return !tr.closest('.rh'); }).map(function (tr) { return [].map.call(tr.querySelectorAll('th,td'), function (td) { var t = td.innerText.replace(/\s+/g, ' ').trim(); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(';'); });
    var b = new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (nome || 'tabela').replace(/[^\wÀ-ú -]/g, '') + ' ' + iso(new Date()) + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function imprime(c, nome) { var w = window.open('', '_blank'); if (!w) { alert('Libere as janelas (pop-up) para imprimir.'); return; } var cl = c.cloneNode(true); cl.querySelectorAll('.tbx,button,input,select').forEach(function (x) { x.remove(); });
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(nome) + '</title><style>body{font:12px -apple-system,Arial,sans-serif;color:#111;margin:24px}h1{font-size:18px;margin:0 0 4px}p.s{color:#666;margin:0 0 14px}table{width:100%;border-collapse:collapse}th,td{padding:5px 6px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}th{background:#f3f4f6}td.n,th.n{text-align:right}small{color:#666}.av{display:none}</style></head><body><h1>Litz Armações · ' + esc(nome) + '</h1><p class="s">Impresso em ' + new Date().toLocaleString('pt-BR') + '</p>' + cl.innerHTML + '<script>setTimeout(function(){print()},300)<\/script></body></html>'); w.document.close(); }

  /* ---------- período (como no SS): hoje, 7 dias, mês, mês passado, escolher ---------- */
  function seletorPer(cb, extra) { var h = new Date(); h.setHours(0, 0, 0, 0);
    if (!F.pd) { F.pd = new Date(h.getFullYear(), h.getMonth(), 1); F.pa = h; F.pk = 'mes'; }
    var P = { hoje: [h, h], d7: [new Date(+h - 6 * 864e5), h], mes: [new Date(h.getFullYear(), h.getMonth(), 1), h], mp: [new Date(h.getFullYear(), h.getMonth() - 1, 1), new Date(h.getFullYear(), h.getMonth(), 0)] };
    $('fxTop').innerHTML = '<div class="bar">' + [['hoje', 'Hoje'], ['d7', '7 dias'], ['mes', 'Este mês'], ['mp', 'Mês passado']].map(function (x) { return '<button class="ch' + (F.pk === x[0] ? ' on' : '') + '" data-pk="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<input type="date" id="pdDe" class="q" style="min-width:0;width:140px" value="' + iso(F.pd) + '"><span style="color:#8A95AB">até</span><input type="date" id="pdAte" class="q" style="min-width:0;width:140px" value="' + iso(F.pa) + '">' + (extra || '') + '</div>';
    document.querySelectorAll('#fx [data-pk]').forEach(function (b) { b.onclick = function () { F.pk = b.dataset.pk; F.pd = P[F.pk][0]; F.pa = P[F.pk][1]; seletorPer(cb, extra); cb(); }; });
    var mud = function () { var a = $('pdDe').value, b = $('pdAte').value; if (!a || !b) return; F.pd = new Date(a + 'T00:00:00'); F.pa = new Date(b + 'T00:00:00'); if (F.pd > F.pa) { var x = F.pd; F.pd = F.pa; F.pa = x; } F.pk = ''; seletorPer(cb, extra); cb(); };
    $('pdDe').onchange = mud; $('pdAte').onchange = mud; }

  /* ---------- Vendas por período (lista do SS, com filtro e totais) ---------- */
  function tVendas() {
    var fz = function () { var q = norm(F.vq || ''), L = (F.vL || []).filter(function (v) { return (!F.vf || pessoa(v.func).id === F.vf) && (!q || norm((v.cliente || '') + ' ' + v.num + ' ' + (v.os || '') + ' ' + (v.obs || '')).indexOf(q) >= 0); });
      var tot = L.reduce(function (a, v) { return a + (+v.valor || 0); }, 0), P = {}; L.forEach(function (v) { var p = pessoa(v.func); P[p.id] = P[p.id] || { p: p, n: 0, v: 0 }; P[p.id].n++; P[p.id].v += +v.valor || 0; });
      var PP = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.v - a.v; });
      M('<div class="c w3 k"><small>Total vendido</small><b>' + R(tot) + '</b><em>' + dBR(iso(F.pd)) + ' a ' + dBR(iso(F.pa)) + '</em></div><div class="c w3 k"><small>Vendas</small><b>' + L.length + '</b><em>no período</em></div><div class="c w3 k"><small>Ticket médio</small><b>' + R(L.length ? tot / L.length : 0) + '</b><em>por venda</em></div><div class="c w3 k"><small>Atendentes</small><b>' + PP.length + '</b><em>que venderam</em></div>' +
        '<div class="c w4"><h2>Por atendente</h2><table><tbody>' + (PP.map(function (x) { return '<tr data-vf="' + x.p.id + '" style="cursor:pointer"><td>' + avatar(x.p) + '<b>' + esc(x.p.nome) + '</b><br><small style="color:#8A95AB">' + x.n + ' vendas</small></td><td class="n"><b>' + R(x.v) + '</b></td></tr>'; }).join('') || '<tr><td class="vz">Nenhuma.</td></tr>') + '</tbody></table>' + (F.vf ? '<p class="sub" style="margin-top:8px"><a href="#" id="vfX">Mostrar todas as atendentes</a></p>' : '<p class="sub" style="margin-top:8px">Toque numa atendente para filtrar.</p>') + '</div>' +
        '<div class="c w8"><h2>Vendas</h2><div style="overflow-x:auto;max-height:70vh"><table><thead><tr><th>Data</th><th>Nº</th><th>Cliente</th><th class="hide-m">Atendente</th><th class="hide-m">Pagamento</th><th class="n" style="text-align:right">Valor</th></tr></thead><tbody>' +
        (L.slice(0, 1500).map(function (v) { return '<tr><td>' + dBR(v.data) + ' <small style="color:#8A95AB">' + esc(v.hora || '') + '</small></td><td>' + v.num + '</td><td>' + esc(v.cliente || 'Consumidor') + (v.os ? '<br><small style="color:#8A95AB">OS ' + esc(v.os) + '</small>' : '') + '</td><td class="hide-m">' + esc(pessoa(v.func).nome) + '</td><td class="hide-m">' + esc(v.pag || '—') + '</td><td class="n"><b>' + R(v.valor, 1) + '</b></td></tr>'; }).join('') || '<tr><td colspan="6" class="vz">Nenhuma venda no período.</td></tr>') +
        '</tbody><tfoot><tr><th colspan="5">Total · ' + L.length + ' vendas</th><th class="n" style="text-align:right">' + R(tot, 1) + '</th></tr></tfoot></table></div><p class="sub" style="margin-top:8px">Vendas do SS Ótica (atualiza de hora em hora).</p></div>');
      document.querySelectorAll('#fx [data-vf]').forEach(function (tr) { tr.onclick = function () { F.vf = F.vf === tr.dataset.vf ? '' : tr.dataset.vf; fz(); }; });
      if ($('vfX')) $('vfX').onclick = function (e) { e.preventDefault(); F.vf = ''; fz(); }; };
    var carrega = function () { $('fxM').innerHTML = '<p class="vz c">Carregando…</p>'; api('POST', 'rpc/ges_vendas', { p_de: iso(F.pd), p_ate: iso(F.pa) }).then(function (r) { F.vL = r || []; fz(); }).catch(falha); };
    seletorPer(carrega, '<input class="q" id="vQ" placeholder="Buscar cliente, nº ou OS" value="' + esc(F.vq || '') + '">');
    var liga = function () { var q = $('vQ'); if (q) q.oninput = function () { F.vq = q.value; clearTimeout(F.vt); F.vt = setTimeout(fz, 200); }; }; liga();
    var cb0 = carrega; carrega = function () { cb0(); setTimeout(liga, 0); }; carrega();
  }

  /* ---------- Ao vivo (nosso, no lugar da tela do kit) ---------- */
  function tVivo() { $('fxTop').innerHTML = '<span class="pl g" style="font-weight:800">● ao vivo · atualiza sozinho</span>';
    var pinta = function () { if (F.tela !== 'vivo') return; var G = window.GES || {}, h = G.hoje || {}, P = h.people || [];
      api('POST', 'rpc/ges_dia', { p_data: iso(new Date()) }).then(function (d) { if (F.tela !== 'vivo') return; var L = (d && d.ss) || [], tot = L.reduce(function (a, v) { return a + (+v.valor || 0); }, 0) + (+h.vendido || 0);
        var stc = { livre: ['Livre', '#14965B', '#E3F6EC'], atend: ['Atendendo', '#2563EB', '#E7EFFF'], pausa: ['Em pausa', '#B7791F', '#FDF3DC'] };
        M('<div class="c w3 k"><small>Vendido hoje</small><b>' + R(tot) + '</b><em>' + (L.length + (+h.nVendas || 0)) + ' vendas</em></div><div class="c w3 k"><small>Na vez agora</small><b>' + esc(h.vez || '—') + '</b><em>próxima a atender</em></div><div class="c w3 k"><small>Atendendo</small><b>' + P.filter(function (p) { return p.st === 'atend'; }).length + '</b><em>clientes na loja</em></div><div class="c w3 k"><small>OS atrasadas</small><b' + (h.atras ? ' style="color:#D93A4A"' : '') + '>' + (h.atras || 0) + '</b><em>no laboratório</em></div>' +
          '<div class="c"><h2>Equipe agora</h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:6px">' + (P.map(function (p, i) { var c = stc[p.st] || stc.livre; return '<div style="border:1px solid rgba(14,22,40,.08);border-radius:16px;padding:12px;background:#fff"><div style="display:flex;align-items:center;gap:8px">' + avatar(pessoa(p.name)) + '<b style="flex:1">' + esc(p.name) + '</b><span style="font-size:12px;font-weight:800;color:' + c[1] + ';background:' + c[2] + ';padding:3px 8px;border-radius:99px">' + c[0] + '</span></div><div style="color:#4A5670;font-size:13px;margin-top:8px;min-height:34px">' + esc(p.note || '') + '</div><div style="display:flex;justify-content:space-between;font-size:12px;color:#8A95AB;margin-top:6px"><span>' + (i + 1) + 'ª na fila' + (p.tag === 'na vez' ? ' · <b style="color:#14965B">na vez</b>' : '') + '</span><span>' + (p.at || 0) + ' atend. · ' + (p.vd || 0) + ' vendas</span></div></div>'; }).join('') || '<p class="vz">Sem informação da loja agora.</p>') + '</div></div>' +
          '<div class="c w8"><h2>Vendas de hoje</h2><div style="overflow-x:auto;max-height:420px"><table><thead><tr><th>Hora</th><th>Atendente</th><th>Cliente</th><th class="n" style="text-align:right">Valor</th></tr></thead><tbody>' + (L.slice().reverse().map(function (v) { return '<tr><td>' + esc(v.hora || '') + '</td><td>' + avatar(pessoa(v.func)) + esc(pessoa(v.func).nome) + '</td><td>' + esc(v.cliente || 'Consumidor') + '</td><td class="n"><b>' + R(v.valor, 1) + '</b></td></tr>'; }).join('') || '<tr><td colspan="4" class="vz">Nenhuma venda ainda hoje.</td></tr>') + '</tbody></table></div><p class="sub" style="margin-top:8px">Vendas do SS (de hora em hora) e do app.</p></div>' +
          '<div class="c w4"><h2>Acontecendo</h2><table><tbody>' + ((h.timeline || []).slice(0, 12).map(function (x) { return '<tr><td style="width:46px;color:#8A95AB">' + esc(x.h) + '</td><td>' + esc(x.t) + '</td></tr>'; }).join('') || '<tr><td class="vz">Nada registrado hoje.</td></tr>') + '</tbody></table></div>');
      }).catch(falha); };
    pinta(); clearInterval(F.vivoT); F.vivoT = setInterval(function () { if (F.tela === 'vivo') pinta(); else clearInterval(F.vivoT); }, 30000);
  }

  /* ---------- Início (como o Painel do SS): números, o que precisa de você, corrida e os módulos ---------- */
  function tInicio() { $('fxTop').innerHTML = '<span style="color:#8A95AB;font-weight:650">' + new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }) + '</span>';
    var h0 = new Date();
    Promise.all([api('POST', 'rpc/ges_dia', { p_data: iso(h0) }), api('GET', 'nave_config?select=valor&chave=eq.metas').catch(function () { return []; }), api('POST', 'rpc/ges_financeiro', {}).catch(function () { return {}; }), regsNave().catch(function () { return []; }), api('GET', 'ia_perguntas_chefe?select=id,quem,pergunta&resposta=is.null&order=criado_em.desc&limit=20').catch(function () { return []; }), api('POST', 'rpc/caixa_ver', {}).catch(function () { return null; }), api('GET', 'eventos?select=os,detalhes,quem,em&acao=eq.nuvem_recusado&em=gte.' + encodeURIComponent(new Date(Date.now() - 7 * 864e5).toISOString()) + '&order=em.desc&limit=20').catch(function () { return []; })]).then(function (r) {
      var CXP = r[5] && r[5].aguardando, PQ = r[4] || [], SP = (r[3] || []).filter(function (x) { return x && x.semPag && !x.perdida && !x.ex; });
      var G = window.GES || {}, h = G.hoje || {}, sd = G.sede || {}, d = r[0] || {}, L = d.ss || [], tot = L.reduce(function (a, v) { return a + (+v.valor || 0); }, 0) + (+h.vendido || 0), sp = +d.sem_passada || 0, pct = sp ? Math.round((tot / sp - 1) * 100) : null;
      var MT = (r[1] && r[1][0] && r[1][0].valor) || {}, mk = h0.getFullYear() + '-' + pad(h0.getMonth() + 1), kk = Object.keys(MT).filter(function (x) { return /^\d{4}-\d{2}$/.test(x) && x <= mk; }).sort().pop(), mm = kk ? MT[kk] : {};
      var meta = EQ.slice(0, 5).reduce(function (a, e) { return a + +(mm[e[0]] != null ? mm[e[0]] : mm.padrao != null ? mm.padrao : 120000); }, 0), mes = +sd.mes_liq || 0;
      var hj = iso(h0), DP = (r[2] && r[2].despesas) || [], venc = DP.filter(function (x) { return !x.pago && x.vence <= hj; });
      var REC = r[6] || [], FP = (r[3] || []).filter(function (x) { return x && !x.ex && !x.semPag && x.fiscal && ((x.fiscal.pend || []).length || x.fiscal.alerta || x.fiscal.erro); });
      var AL = []; if (REC.length) AL.push(['mexeu', '⚠️', 'Registro não salvo no banco (iPad recusou): ' + REC.slice(0, 3).map(function (x) { return esc(x.os || (x.detalhes && x.detalhes.chave) || '?'); }).join(', ') + ' · peça para a funcionária tocar no aviso vermelho e em “Tentar de novo”', REC.length, 'r']);
      if (FP.length) AL.push(['os', '🧾', 'Vendas com item sem código do catálogo (completar o NCM antes da nota): ' + FP.slice(0, 3).map(function (x) { return esc(x.os); }).join(', '), FP.length, 'y']);
      if (h.atras) AL.push(['os', '🔬', 'OS atrasada no laboratório', h.atras, 'r']); if (venc.length) AL.push(['financeiro', '💰', 'Conta a pagar vencendo/vencida', venc.length, 'r']); if (h.prontas) AL.push(['os', '👓', 'Óculos prontos esperando o cliente', h.prontas, 'y']); if (sd.ss_a_entregar_n) AL.push(['os', '📦', 'OS a entregar (SS Ótica)', sd.ss_a_entregar_n, 'y']); if (SP.length) AL.unshift(['os', '⏳', (SP.length === 1 ? 'Venda parada: cliente ainda não pagou' : 'Vendas paradas: cliente ainda não pagou') + ' (' + SP.map(function (x) { return (x.cli && x.cli.nome || 'sem nome').split(' ')[0]; }).slice(0, 3).join(', ') + ')', SP.length, 'r']); if (CXP) AL.unshift(['caixa', '💵', 'Caixa não bateu: ' + esc(pessoa(CXP.por).nome) + ' espera você liberar', 1, 'r']); if (PQ.length) AL.unshift(['ia', '❓', 'Pergunta da equipe: ' + esc(pessoa(PQ[0].quem).nome) + ' · ' + esc(String(PQ[0].pergunta).slice(0, 90)), PQ.length, 'r']); if (sd.receitas_vencendo) AL.push(['receitas', '📇', 'Receitas vencendo (chamar no WhatsApp)', sd.receitas_vencendo, 'y']);
      var P = {}; L.forEach(function (v) { var p = pessoa(v.func); P[p.id] = P[p.id] || { p: p, n: 0, v: 0 }; P[p.id].n++; P[p.id].v += +v.valor || 0; }); var PP = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.v - a.v; }), mx = PP.length ? PP[0].v : 1;
      M('<div class="c w3 k"><small>Vendido hoje</small><b>' + R(tot) + '</b><em class="' + (pct == null ? '' : pct >= 0 ? 'up' : 'dn') + '">' + (pct == null ? L.length + ' vendas' : (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% vs. ' + SEM[h0.getDay()] + ' passada') + '</em></div>' +
        '<div class="c w3 k"><small>Mês até agora</small><b>' + R(mes) + '</b><em>' + h0.toLocaleDateString('pt-BR', { month: 'long' }) + '</em></div>' +
        '<div class="c w3 k"><small>Meta da equipe</small><b>' + (meta ? Math.round(mes / meta * 100) : 0) + '%</b><em>' + R(mes) + ' de ' + R(meta) + '</em></div>' +
        '<div class="c w3 k"><small>Ticket médio hoje</small><b>' + R(L.length ? tot / L.length : 0) + '</b><em>' + L.length + ' vendas</em></div>' +
        '<div class="c w6"><h2>Precisa de você</h2>' + (AL.length ? AL.map(function (a) { return '<a href="#fx-' + a[0] + '" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid rgba(14,22,40,.07);margin-top:6px;text-decoration:none;color:#0E1628"><span style="width:10px;height:10px;border-radius:50%;background:' + (a[4] === 'r' ? '#E0364B' : '#D9A21B') + '"></span><span>' + a[1] + ' ' + a[2] + '</span><b style="margin-left:auto">' + a[3] + '</b><span style="color:#8A95AB">›</span></a>'; }).join('') : '<p class="vz">Tudo em dia ✓</p>') + '</div>' +
        '<div class="c w6"><h2>Corrida de hoje</h2>' + (PP.length ? PP.map(function (x, i) { return '<div style="display:grid;grid-template-columns:28px 1fr auto;gap:8px;align-items:center;margin-top:8px">' + avatar(x.p) + '<div><div style="font-weight:700;font-size:14px">' + (i === 0 ? '🏆 ' : '') + esc(x.p.nome) + ' <small style="color:#8A95AB;font-weight:600">' + x.n + ' vendas</small></div><div style="height:7px;border-radius:7px;background:rgba(14,22,40,.07);margin-top:4px;overflow:hidden"><i style="display:block;height:100%;width:' + (x.v / mx * 100) + '%;background:' + x.p.cor + '"></i></div></div><b>' + R(x.v) + '</b></div>'; }).join('') : '<p class="vz">Nenhuma venda ainda hoje.</p>') + '<a href="#fx-corrida" style="display:inline-flex;margin-top:12px;font-weight:750;color:#2563EB;text-decoration:none">Corrida da semana e do mês →</a></div>' +
        '<div class="c"><h2>Módulos</h2>' + grade(AREAS.map(function (a) { return [hrefT(a[3][0]), a[2], a[1], a[3].map(nomeT).join(' · ')]; })) + '</div>');
    }).catch(falha);
  }

  /* ---------- Tarefas da equipe (15/12/2026): a Rúbia/Synnuhê manda a mensagem do dia para uma vendedora ou para todas.
     Aparece no app delas em "Minhas tarefas", piscando na tela de início, até ela marcar como feita. ---------- */
  /* ---------- Escala 5x2 (16/12/2026): a Rúbia define as folgas do mês (domingo todas folgam + 1 dia por semana de revezamento)
     e a ordem do almoço por dia da semana. Trocas de folga pedidas no app chegam aqui para aprovar; trocas de almoço ficam registradas. ---------- */
  /* 19/12/2026: NOTAS FISCAIS. A emissão é feita pela função do servidor "nfe" (Focus NFe). Aqui a gerência vê cada venda da NAVE,
     a prévia da nota (o que vai sair e o que falta corrigir) e as notas já emitidas. A emissão fica desligada até a Focus e a contadora liberarem. */
  function nfeChama(corpo) {
    return Promise.all([window.NaveNuvem.token(), window.NaveNuvem.chaveApi()]).then(function (a) {
      return fetch(a[1].url + '/functions/v1/nfe', { method: 'POST', headers: { Authorization: 'Bearer ' + a[0], apikey: a[1].chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
        .then(function (r) { return r.json().catch(function () { return { erro: 'resposta' }; }).then(function (j) { j._http = r.status; return j; }); });
    });
  }
  function tNotas() { F.nfP = F.nfP || {};
    if (!$('nfQ')) { $('fxTop').innerHTML = '<input class="q" id="nfQ" placeholder="Buscar OS ou cliente" aria-label="Buscar OS ou cliente">'; $('nfQ').value = F.nfq || ''; $('nfQ').oninput = function () { F.nfq = this.value; clearTimeout(F.nfT); F.nfT = setTimeout(tNotas, 250); }; }
    if (!F.nfFila || Date.now() - F.nfFila > 60000) { F.nfFila = Date.now(); if (window.NaveCupom) window.NaveCupom.fila(true).then(function (r) { if (r && r.processadas && F.tela === 'notas') tNotas(); }); }
    Promise.all([api('GET', 'nave_config?select=valor&chave=eq.fiscal').catch(function () { return []; }), api('GET', 'notas_fiscais?select=ref,os,status,numero,serie,chave,valor,mensagem,ambiente,criado_em,cancelada_em&order=criado_em.desc&limit=100').catch(function () { return []; }),
      regsNave(60)]).then(function (r) {
      if (F.tela !== 'notas') return; var C = (r[0] && r[0][0] && r[0][0].valor) || {}, N = r[1] || [], RG = (r[2] || []).filter(function (x) { return x && !x.ex && x.fiscal; });
      var porOS = {}; N.forEach(function (n) { if (!porOS[n.os]) porOS[n.os] = n; });
      var stN = function (n) { if (!n) return '<span class="pl">sem nota</span>'; var s = n.status; return s === 'autorizado' ? '<span class="pl g">emitida nº ' + (n.numero || '') + '</span>' : s === 'cancelado' ? '<span class="pl x">cancelada</span>' : /erro/.test(s) ? '<span class="pl r">recusada</span>' : '<span class="pl y">' + esc(s) + '</span>'; };
      var pend = RG.filter(function (x) { return (x.fiscal.pend || []).length || x.fiscal.alerta; }).length;
      var qn = norm(F.nfq || '').trim(), RGV = qn ? RG.filter(function (x) { return norm(x.os + ' ' + ((x.cli && x.cli.nome) || '')).indexOf(qn) >= 0; }) : RG;
      var k = function (t, v, s) { return '<div class="c w3 k"><small>' + t + '</small><b>' + v + '</b><em>' + s + '</em></div>'; };
      var h = '<div class="c" style="border:2px solid ' + (C.ativo ? '#1E9E61' : '#E0A300') + '"><h2>' + (C.ativo ? '🟢 Emissão ligada (' + (C.ambiente === 'producao' ? 'valendo' : 'modo de teste') + ')' : '🟡 Emissão ainda desligada') + '</h2><p style="margin:6px 0 0;color:#4A5670">' +
        (C.ativo ? 'As notas saem na entrega dos óculos, pela Focus NFe, série ' + (C.serie || 3) + '.' : 'Falta: conta na Focus NFe com o certificado, autorização e código do cupom (CSC) pela contadora, e as 5 notas de teste. Enquanto isso, use “Prévia” para ver como cada nota vai sair e corrigir o que faltar.') + '</p></div>' +
        (eqMode() ? k('Vendas da NAVE', RG.length, 'com itens para o cupom') : (function () { /* indicador de adequação: % das vendas entregues no mês que têm nota emitida */
          var m0 = new Date(); m0 = new Date(m0.getFullYear(), m0.getMonth(), 1);
          var ent = RG.filter(function (x) { return (x.entregue || x.etapa === 4) && new Date(x.data) >= m0; }), com = ent.filter(function (x) { var n = porOS[x.os]; return n && n.status === 'autorizado' && n.ambiente === 'producao'; }).length; /* nota de teste não conta */
          return k('Entregues com nota no mês', ent.length ? Math.round(com * 100 / ent.length) + '%' : '—', com + ' de ' + ent.length + ' entregues'); })()) + k('Com pendência', pend, 'item sem NCM ou sem código') + k('Notas emitidas', N.filter(function (n) { return n.status === 'autorizado'; }).length, 'últimas 100') + k('Recusadas', N.filter(function (n) { return /erro/.test(n.status); }).length, 'precisam de atenção');
      h += '<div class="c"><h2>Vendas e cupons</h2><p class="sub">“🧾 Cupom” emite, imprime ou manda o cupom no WhatsApp. “Prévia” mostra os itens, os NCM e o que falta antes de emitir.</p><div style="overflow-x:auto"><table class="tpc"><thead><tr><th>OS</th><th class="hide-m">Cliente</th><th style="text-align:right">Total</th><th>Itens</th><th>Nota</th><th></th></tr></thead><tbody>' +
        (RGV.length ? RGV.slice(0, 80).map(function (x) { var p = (x.fiscal.pend || []).length + (x.fiscal.alerta ? 1 : 0), P = F.nfP[x.os];
          return '<tr><td><b>' + esc(x.os) + '</b><br><small style="color:#5B6478">' + dia(new Date(x.data)) + (x.entregue || x.etapa === 4 ? ' · entregue' : '') + '</small></td><td class="hide-m">' + esc((x.cli && x.cli.nome) || '—') + '</td><td class="n">' + R(x.total, 1) + '</td><td>' + (x.fiscal.itens || []).length + (p ? ' <span class="pl y">' + p + ' pendência' + (p > 1 ? 's' : '') + '</span>' : ' <span class="pl g">ok</span>') + '</td><td>' + stN(porOS[x.os]) + '</td><td style="white-space:nowrap"><button type="button" class="ch" data-nfc="' + esc(x.os) + '" style="background:#2563EB;color:#fff;border-color:#2563EB">🧾 Cupom</button> <button type="button" class="ch" data-nfp="' + esc(x.os) + '">' + (P && P.carregando ? '…' : 'Prévia') + '</button></td></tr>' +
            (P && !P.carregando ? '<tr><td colspan="6" style="background:#F6F8FC">' + nfPrevia(P) + '</td></tr>' : ''); }).join('') : '<tr><td colspan="6" class="vz">' + (qn ? 'Nada encontrado para essa busca.' : 'Nenhuma venda da NAVE com itens para a nota ainda (as vendas passam a guardar os itens desde 18/12/2026).') + '</td></tr>') + '</tbody></table></div></div>';
      if (N.length) h += '<div class="c"><h2>Notas emitidas</h2><div style="overflow-x:auto"><table class="tpc"><thead><tr><th>Quando</th><th>OS</th><th>Nota</th><th style="text-align:right">Valor</th><th>Situação</th></tr></thead><tbody>' + N.map(function (n) { return '<tr><td>' + dia(new Date(n.criado_em)) + ' ' + hm(n.criado_em) + '</td><td>' + esc(n.os) + '</td><td>' + (n.numero ? 'nº ' + n.numero + ' série ' + (n.serie || '') : '—') + (n.ambiente !== 'producao' ? ' <small>(teste)</small>' : '') + '</td><td class="n">' + R(n.valor, 1) + '</td><td>' + stN(n) + (n.mensagem ? '<br><small style="color:#5B6478">' + esc(n.mensagem) + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
      M(h);
      document.querySelectorAll('#fx [data-nfc]').forEach(function (b) { b.onclick = function () { var x = RG.find(function (y) { return y.os === b.dataset.nfc; }); if (!x || !window.NaveCupom) return;
        var q = ''; try { q = sessionStorage.getItem('ges-quem') || ''; } catch (e) {}
        window.NaveCupom.abrir({ os: x.os, nome: x.cli && x.cli.nome, cpf: x.cli && x.cli.cpf, tel: x.cli && x.cli.tel, total: x.total, pags: x.pags, quem: q, podeCancelar: true, aoMudar: function () { if (F.tela === 'notas') tNotas(); } }); }; });
      document.querySelectorAll('#fx [data-nfp]').forEach(function (b) { b.onclick = function () { var os = b.dataset.nfp; if (F.nfP[os] && !F.nfP[os].carregando) { delete F.nfP[os]; return tNotas(); }
        F.nfP[os] = { carregando: true }; tNotas(); nfeChama({ acao: 'previa', os: os }).then(function (j) { F.nfP[os] = j; if (F.tela === 'notas') tNotas(); }).catch(function () { F.nfP[os] = { erro: 'rede' }; if (F.tela === 'notas') tNotas(); }); }; });
    });
  }
  function nfPrevia(P) {
    if (P.erro) return '<p class="vz">Não consegui montar a prévia (' + esc(P.erro) + '). Tente de novo.</p>';
    var it = (P.payload && P.payload.items) || [], fp = (P.payload && P.payload.formas_pagamento) || [], NP = { '01': 'Dinheiro', '03': 'Cartão de crédito', '04': 'Cartão de débito', '05': 'Crédito loja (a receber)', '15': 'Boleto', '17': 'PIX', '18': 'Transferência', '99': 'Outros' };
    return (P.problemas && P.problemas.length ? '<div style="margin:4px 0 10px"><b style="color:#C8233A">Precisa corrigir antes de emitir:</b><ul style="margin:4px 0 0 18px">' + P.problemas.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '<p style="margin:4px 0 10px;color:#1E7A4D"><b>✓ Pronta para emitir.</b></p>') +
      (P.avisos && P.avisos.length ? '<div style="margin:0 0 10px"><b style="color:#9A6B00">Olhar:</b><ul style="margin:4px 0 0 18px">' + P.avisos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      (it.length ? '<table class="tpc"><thead><tr><th>#</th><th>Código</th><th>Descrição</th><th>NCM</th><th style="text-align:right">Qtd</th><th style="text-align:right">Valor</th><th style="text-align:right">Desconto</th></tr></thead><tbody>' + it.map(function (x) { return '<tr><td>' + x.numero_item + '</td><td><small>' + esc(x.codigo_produto) + '</small></td><td>' + esc(x.descricao) + '</td><td>' + (x.codigo_ncm ? esc(x.codigo_ncm) : '<span class="pl r">falta</span>') + '</td><td class="n">' + x.quantidade_comercial + '</td><td class="n">' + R(x.valor_bruto, 1) + '</td><td class="n">' + (x.valor_desconto ? R(x.valor_desconto, 1) : '—') + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
      (fp.length ? '<p style="margin:8px 0 0"><b>Pagamento na nota:</b> ' + fp.map(function (x) { return (NP[x.forma_pagamento] || x.forma_pagamento) + ' ' + R(x.valor_pagamento, 1); }).join(' · ') + (P.payload.cpf_destinatario ? ' · com CPF' : ' · sem CPF') + '</p>' : '');
  }
  function tEscala() { var h = new Date(), m0 = new Date(h.getFullYear(), h.getMonth(), 1); if (!F.em) F.em = m0; var d = F.em, mes = d.getFullYear() + '-' + pad(d.getMonth() + 1), ab = F.eab || 'fol';
    var EQV = EQ.slice(), DS = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], HP = ['11:30', '12:30', '13:30', '14:30', '15:30', '16:30'];
    $('fxTop').innerHTML = '<div class="dt"><button id="eA" aria-label="Mês anterior">‹</button><span>' + MESES_NOME(d) + '</span><button id="eP" aria-label="Próximo mês">›</button></div>';
    $('eA').onclick = function () { F.em = new Date(d.getFullYear(), d.getMonth() - 1, 1); F.edr = null; tEscala(); }; $('eP').onclick = function () { F.em = new Date(d.getFullYear(), d.getMonth() + 1, 1); F.edr = null; tEscala(); };
    var ini = mes + '-01', fim = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()), mAnt = new Date(d.getFullYear(), d.getMonth() - 1, 1), mesAnt = mAnt.getFullYear() + '-' + pad(mAnt.getMonth() + 1);
    Promise.all([api('GET', 'escala_folga?select=data,quem&data=gte.' + ini + '&data=lte.' + fim), api('GET', 'escala_almoco?select=*&mes=in.(' + mes + ',' + mesAnt + ')'), api('GET', 'escala_trocas?select=*&order=pedido_em.desc&limit=80')]).then(function (r) {
      if (F.tela !== 'escala' || +F.em !== +d) return; var FOL = r[0] || [], ALM = r[1] || [], TR = r[2] || [], pend = TR.filter(function (t) { return t.status === 'pendente'; });
      if (!F.edr || F.edr.mes !== mes) { F.edr = { mes: mes, fol: {}, alm: {} }; FOL.forEach(function (x) { F.edr.fol[x.data + '|' + x.quem] = 1; });
        for (var w = 1; w <= 6; w++) { var a = ALM.find(function (x) { return x.mes === mes && x.dia_semana === w; }); F.edr.alm[w] = a ? { ordem: a.ordem.slice(), horas: a.horas.slice() } : { ordem: EQV.map(function (e) { return e[0]; }), horas: HP.slice(0, EQV.length), novo: 1 }; } }
      var D = F.edr, dias = []; for (var k = 1; k <= new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); k++) { var dd = new Date(d.getFullYear(), d.getMonth(), k); dias.push(dd); }
      var isoL = function (x) { return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
      var abas = '<div class="c" style="padding:12px 14px"><div class="bar">' + [['fol', '📅 Folgas do mês'], ['alm', '🍽️ Ordem do almoço'], ['tro', '🔁 Pedidos de troca' + (pend.length ? ' (' + pend.length + ')' : '')]].map(function (x) { return '<button type="button" class="ch' + (ab === x[0] ? ' on' : '') + '" data-eab="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>';
      var corpo = '';
      if (ab === 'fol') {
        /* semanas (segunda a sábado): cada vendedora deve ter 1 folga; aviso quando falta ou sobra */
        var sem = {}; dias.forEach(function (x) { if (!x.getDay()) return; var seg = new Date(+x - ((x.getDay() + 6) % 7) * 864e5), ks = isoL(seg); (sem[ks] = sem[ks] || []).push(x); });
        var avisos = []; Object.keys(sem).forEach(function (ks) { var L = sem[ks]; if (L.length < 3) return; EQV.forEach(function (e) { var n = L.filter(function (x) { return D.fol[isoL(x) + '|' + e[0]]; }).length; if (n !== 1) avisos.push('Semana de ' + dia(L[0]) + ': ' + e[1] + (n ? ' com ' + n + ' folgas' : ' sem folga')); }); });
        corpo = '<div class="c"><h2>Folgas de ' + MESES_NOME(d) + '</h2><p class="sub">Domingo todas folgam. Toque na célula para marcar a folga do dia de revezamento (1 por semana para cada uma). Só vale depois de <b>Salvar</b> com o PIN.</p>' +
          '<div style="overflow-x:auto"><table class="esc"><thead><tr><th>Dia</th>' + EQV.map(function (e) { return '<th>' + e[1] + '</th>'; }).join('') + '<th>De folga</th></tr></thead><tbody>' +
          dias.map(function (x) { var iso = isoL(x), dom = !x.getDay(), hoje = isoL(new Date()) === iso;
            if (dom) return '<tr class="dom"><td>' + dia(x) + ' <small>dom</small></td><td colspan="' + (EQV.length + 1) + '">Domingo · todas de folga</td></tr>';
            var n = EQV.filter(function (e) { return D.fol[iso + '|' + e[0]]; }).length;
            return '<tr' + (hoje ? ' class="hj"' : '') + '><td>' + dia(x) + ' <small>' + DS[x.getDay()].slice(0, 3).toLowerCase() + '</small></td>' + EQV.map(function (e) { var on = D.fol[iso + '|' + e[0]]; return '<td><button type="button" class="ef' + (on ? ' on' : '') + '" data-ef="' + iso + '|' + e[0] + '" aria-label="Folga de ' + e[1] + ' em ' + dia(x) + '">' + (on ? 'folga' : '·') + '</button></td>'; }).join('') + '<td class="n">' + (n ? '<b' + (n > 2 ? ' style="color:#D93A4A"' : '') + '>' + n + '</b>' : '—') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' + (avisos.length ? '<div class="eav"><b>Confira:</b><br>' + avisos.slice(0, 14).map(esc).join('<br>') + (avisos.length > 14 ? '<br>… e mais ' + (avisos.length - 14) : '') + '</div>' : '<div class="eav ok">✓ Cada uma tem 1 folga por semana.</div>') +
          '<div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="eSF">Salvar folgas do mês</button><span id="eMsg" style="align-self:center;font-weight:700"></span></div></div>';
      } else if (ab === 'alm') {
        corpo = '<div class="c"><h2>Ordem do almoço · ' + MESES_NOME(d) + '</h2><p class="sub">Para cada dia da semana, a ordem de quem sai e o horário. No dia, quem está de folga sai da lista sozinha. As vendedoras podem trocar o almoço do dia entre elas no app (a colega confirma com o PIN e fica registrado aqui).</p>' +
          '<div class="eal">' + [1, 2, 3, 4, 5, 6].map(function (w) { var A = D.alm[w]; return '<div class="ealc"><h3>' + DS[w] + (A.novo ? ' <small>(sugestão)</small>' : '') + '</h3>' + A.ordem.map(function (id, i) { var p = pessoa(id); return '<div class="ear"><span class="eno">' + (i + 1) + 'º</span>' + avatar(p) + '<b>' + esc(p.nome) + '</b><input class="q" data-eh="' + w + '|' + i + '" value="' + esc(A.horas[i] || HP[i] || '') + '" aria-label="Horário do almoço de ' + esc(p.nome) + ' na ' + DS[w] + '" style="width:72px;min-width:0;text-align:center"><button type="button" class="emv" data-emv="' + w + '|' + i + '|-1" aria-label="Subir"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="emv" data-emv="' + w + '|' + i + '|1" aria-label="Descer"' + (i < A.ordem.length - 1 ? '' : ' disabled') + '>↓</button></div>'; }).join('') + '</div>'; }).join('') + '</div>' +
          '<div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="eSA">Salvar almoço do mês</button>' + (ALM.some(function (x) { return x.mes === mesAnt; }) ? '<button class="ch" id="eCA" type="button">Copiar do mês anterior</button>' : '') + '<span id="eMsg" style="align-self:center;font-weight:700"></span></div></div>';
      } else {
        var lin = function (t) { var dt = function (x) { return x ? dBR(x) : ''; }; return '<tr><td style="white-space:nowrap">' + dBR(t.pedido_em) + ' ' + hm(+new Date(t.pedido_em)) + '</td><td>' + (t.tipo === 'folga' ? '📅 Folga' : '🍽️ Almoço') + '</td><td><b>' + esc(pessoa(t.quem).nome) + '</b> ' + dt(t.data_de) + ' ⇄ <b>' + esc(pessoa(t.com).nome) + '</b> ' + dt(t.data_para) + (t.motivo ? '<br><small style="color:#5B6478">' + esc(t.motivo) + '</small>' : '') + '</td><td>' +
          (t.status === 'pendente' ? '<button class="btn" style="min-height:34px;padding:0 12px" data-edc="' + t.id + '|1">Aprovar</button> <button class="ch" data-edc="' + t.id + '|0">Recusar</button>' : '<span class="pl ' + (t.status === 'aprovada' || t.status === 'feita' ? 'g' : 'x') + '">' + t.status + '</span>' + (t.decidido_por ? '<br><small style="color:#8A95AB">' + esc(pessoa(t.decidido_por).nome) + ' · ' + dBR(t.decidido_em) + '</small>' : '')) + '</td></tr>'; };
        corpo = '<div class="c"><h2>Pedidos de troca de folga' + (pend.length ? ' · ' + pend.length + ' esperando' : '') + '</h2><p class="sub">A vendedora pede no app com antecedência e a colega confirma com o PIN. Ao aprovar, a escala muda sozinha e as duas recebem o aviso em Minhas tarefas.</p><div style="overflow-x:auto"><table><thead><tr><th>Pedido</th><th>Tipo</th><th>Troca</th><th>Situação</th></tr></thead><tbody>' +
          (TR.filter(function (t) { return t.tipo === 'folga'; }).map(lin).join('') || '<tr><td colspan="4" class="vz">Nenhum pedido ainda.</td></tr>') + '</tbody></table></div></div>' +
          '<div class="c"><h2>Trocas de almoço feitas no app</h2><div style="overflow-x:auto"><table><thead><tr><th>Quando</th><th>Tipo</th><th>Troca</th><th>Situação</th></tr></thead><tbody>' + (TR.filter(function (t) { return t.tipo === 'almoco'; }).map(lin).join('') || '<tr><td colspan="4" class="vz">Nenhuma troca de almoço.</td></tr>') + '</tbody></table></div></div>';
      }
      M(abas + corpo);
      document.querySelectorAll('#fx [data-eab]').forEach(function (b) { b.onclick = function () { F.eab = b.dataset.eab; tEscala(); }; });
      document.querySelectorAll('#fx [data-ef]').forEach(function (b) { b.onclick = function () { var k = b.dataset.ef; if (D.fol[k]) delete D.fol[k]; else D.fol[k] = 1; tEscala(); }; });
      document.querySelectorAll('#fx [data-emv]').forEach(function (b) { b.onclick = function () { var a = b.dataset.emv.split('|'), A = D.alm[+a[0]], i = +a[1], j = i + (+a[2]); var t = A.ordem[i]; A.ordem[i] = A.ordem[j]; A.ordem[j] = t; tEscala(); }; });
      document.querySelectorAll('#fx [data-eh]').forEach(function (i) { i.oninput = function () { var a = i.dataset.eh.split('|'); D.alm[+a[0]].horas[+a[1]] = i.value.trim(); }; });
      var msg = function (t, ok) { var m = $('eMsg'); if (m) { m.textContent = t; m.style.color = ok ? '#059669' : '#D93A4A'; } };
      if ($('eSF')) $('eSF').onclick = function () { var L = Object.keys(D.fol).map(function (k) { var a = k.split('|'); return { data: a[0], quem: a[1] }; });
        comPin('Salvar as folgas de ' + MESES_NOME(d) + '.', function (q, pin, fimP) { api('POST', 'rpc/escala_salvar_folgas', { p_mes: mes, p_folgas: L, p_por: q, p_pin: pin }).then(function (r) { fimP(r); if (r === 'ok') { msg('✓ Folgas salvas', 1); } }).catch(function () { fimP('sem internet'); }); }); };
      if ($('eSA')) $('eSA').onclick = function () { var L = [1, 2, 3, 4, 5, 6].map(function (w) { return { dia_semana: w, ordem: D.alm[w].ordem, horas: D.alm[w].horas.slice(0, D.alm[w].ordem.length) }; });
        comPin('Salvar a ordem do almoço de ' + MESES_NOME(d) + '.', function (q, pin, fimP) { api('POST', 'rpc/escala_salvar_almoco', { p_mes: mes, p_dias: L, p_por: q, p_pin: pin }).then(function (r) { fimP(r); if (r === 'ok') { [1, 2, 3, 4, 5, 6].forEach(function (w) { delete D.alm[w].novo; }); msg('✓ Almoço salvo', 1); } }).catch(function () { fimP('sem internet'); }); }); };
      if ($('eCA')) $('eCA').onclick = function () { [1, 2, 3, 4, 5, 6].forEach(function (w) { var a = ALM.find(function (x) { return x.mes === mesAnt && x.dia_semana === w; }); if (a) D.alm[w] = { ordem: a.ordem.slice(), horas: a.horas.slice(), novo: 1 }; }); tEscala(); };
      document.querySelectorAll('#fx [data-edc]').forEach(function (b) { b.onclick = function () { var a = b.dataset.edc.split('|'), ok = a[1] === '1', resp = ok ? '' : (prompt('Quer dizer o motivo? (opcional)') || '');
        comPin((ok ? 'Aprovar' : 'Recusar') + ' a troca de folga.', function (q, pin, fimP) { api('POST', 'rpc/escala_decidir', { p_id: +a[0], p_ok: ok, p_resposta: resp, p_por: q, p_pin: pin }).then(function (r) { fimP(r === 'já decidido' ? 'ok' : r); if (r === 'ok' || r === 'já decidido') { F.edr = null; tEscala(); } }).catch(function () { fimP('sem internet'); }); }); }; });
    }).catch(falha); }
  function tTarefas() { $('fxTop').innerHTML = '';
    var quem = 'mae'; try { quem = sessionStorage.getItem('ges-quem') || 'mae'; } catch (e) {} var de = quem === 'pai' ? 'Synnuhê' : 'Rúbia';
    F.tp = F.tp || {};
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0); var d7 = new Date(+hoje - 6 * 864e5);
    api('GET', 'ia_lembretes?select=id,quem,texto,feito,feito_em,criado_em&texto=like.Recado%20da%20chefia*&criado_em=gte.' + encodeURIComponent(d7.toISOString()) + '&order=criado_em.desc&limit=300').then(function (L) { L = L || [];
      var grupos = {}; L.forEach(function (x) { var m = /^Recado da chefia\s*\(([^)]+)\)\s*:?\s*([\s\S]*)$/.exec(x.texto || '') || [0, 'Chefia', x.texto]; var k = m[2] + '|' + String(x.criado_em).slice(0, 16); (grupos[k] = grupos[k] || { txt: m[2], de: m[1], em: x.criado_em, p: [] }).p.push(x); });
      var G = Object.keys(grupos).map(function (k) { return grupos[k]; }).sort(function (a, b) { return a.em < b.em ? 1 : -1; });
      var EQV = EQ.filter(function (e) { return e[0] !== 'simone'; });
      var chip = function (id, nome) { return '<button type="button" class="ch' + (F.tp[id] ? ' on' : '') + '" data-tp="' + id + '">' + nome + '</button>'; };
      var dd = function (t) { var x = new Date(t); return (+x >= +hoje ? 'hoje ' : dia(x) + ' ') + hm(+x); };
      M('<div class="c w6"><h2>Mandar tarefa</h2><p class="sub">A mensagem aparece no app da vendedora em <b>📋 Minhas tarefas</b>, piscando na tela de início, até ela marcar como feita.</p>' +
        '<div class="bar" style="margin:10px 0">' + chip('todas', 'Todas') + EQV.map(function (e) { return chip(e[0], e[1]); }).join('') + '</div>' +
        '<textarea id="tpTxt" rows="4" placeholder="Ex.: Hoje ligar para as receitas vencendo da semana e oferecer a promoção em dobro." style="width:100%;box-sizing:border-box;border-radius:14px;border:1px solid rgba(14,22,40,.12);padding:12px;font:15px -apple-system,system-ui;resize:vertical">' + esc(F.tpTxt || '') + '</textarea>' +
        '<div id="tpErr" style="color:#D93A4A;font-weight:700;min-height:20px;margin-top:6px"></div><button class="btn" id="tpEnv">Mandar como ' + de + '</button></div>' +
        '<div class="c w6"><h2>Hoje, por vendedora</h2><table><tbody>' + EQV.map(function (e) { var M2 = L.filter(function (x) { return x.quem === e[0] && +new Date(x.criado_em) >= +hoje; }), f = M2.filter(function (x) { return x.feito; }).length;
          return '<tr><td>' + avatar(pessoa(e[0])) + '<b>' + e[1] + '</b></td><td>' + (M2.length ? (f === M2.length ? '<span class="pl g">tudo feito</span>' : '<span class="pl x" style="background:#FFF4D6;color:#93650B">' + (M2.length - f) + ' a fazer</span>') : '<small style="color:#8A95AB">nenhuma mensagem hoje</small>') + '</td><td class="n">' + M2.length + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="c"><h2>Mandadas nos últimos 7 dias</h2><div style="overflow-x:auto"><table><thead><tr><th>Quando</th><th>Tarefa</th><th>Para</th></tr></thead><tbody>' +
        (G.length ? G.map(function (g) { return '<tr><td style="white-space:nowrap">' + dd(g.em) + '<br><small style="color:#8A95AB">' + esc(g.de) + '</small></td><td>' + esc(g.txt) + '</td><td>' + g.p.map(function (x) { var pp = pessoa(x.quem); return '<span style="display:inline-flex;align-items:center;gap:4px;margin:2px 8px 2px 0;font-size:13px">' + (x.feito ? '✅' : '⏳') + ' ' + esc(pp.nome) + (x.feito ? ' <small style="color:#8A95AB">' + hm(+new Date(x.feito_em)) + '</small>' : '') + '</span>'; }).join('') + '</td></tr>'; }).join('') : '<tr><td colspan="3" class="vz">Nenhuma tarefa mandada ainda.</td></tr>') + '</tbody></table></div></div>');
      document.querySelectorAll('#fx [data-tp]').forEach(function (b) { b.onclick = function () { var id = b.dataset.tp; if (id === 'todas') { var on = !F.tp.todas; F.tp = {}; if (on) { F.tp.todas = 1; EQV.forEach(function (e) { F.tp[e[0]] = 1; }); } } else { F.tp[id] = !F.tp[id]; delete F.tp.todas; } F.tpTxt = $('tpTxt').value; tTarefas(); }; });
      $('tpTxt').oninput = function () { F.tpTxt = this.value; };
      $('tpEnv').onclick = function () { var t = $('tpTxt').value.trim(), para = EQV.map(function (e) { return e[0]; }).filter(function (id) { return F.tp[id]; });
        if (!para.length) { $('tpErr').textContent = 'Escolha para quem (ou Todas).'; return; } if (!t) { $('tpErr').textContent = 'Escreva a tarefa.'; $('tpTxt').focus(); return; }
        $('tpErr').textContent = ''; $('tpEnv').disabled = true; var agora = new Date().toISOString();
        api('POST', 'ia_lembretes', para.map(function (q) { return { quem: q, texto: ('Recado da chefia (' + de + '): ' + t).slice(0, 500), quando: agora }; })).then(function () { F.tpTxt = ''; F.tp = {}; tTarefas(); }).catch(function (e) { $('tpEnv').disabled = false; $('tpErr').textContent = 'Não mandou: ' + (e && e.message || 'sem internet'); }); };
    }).catch(falha);
  }
})();
