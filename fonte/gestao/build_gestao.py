"""Monta app.navelitz.com.br/gestao/ a partir do protótipo do kit (NAVE-Gestao-prototipo.html)
com dados reais (histórico SS Ótica + NAVE) e entrada pela gerência.  python fonte/gestao/build_gestao.py"""
import json, os, re
R = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(R, '..', '..'))
h = open(os.path.join(R, 'prototipo-vini.html'), encoding='utf8').read()
i = h.index('window.__NAVE_SCREENS__=') + len('window.__NAVE_SCREENS__=')
S, fim = json.JSONDecoder().raw_decode(h[i:]); cab = h[:i]; resto = h[i + fim:]
def troca(txt, a, b, n=1, onde=''):
    c = txt.count(a)
    if c != n: raise SystemExit(f'[{onde}] esperado {n}x, achei {c}x: {a[:70]!r}')
    return txt.replace(a, b)
# ---- em todas as telas: selo, usuário e "Sair" ----
for k, v in S.items():
    v['body'] = v['body'].replace('>Dados de exemplo<', '>{{__badge}}<').replace('>SY<', '>{{__ini}}<').replace('<span style="font-size: 15px; font-weight: 700">Synnuhê</span>', '<span style="font-size: 15px; font-weight: 700">{{__nome}}</span>')
S['Main.dc.html']['body'] = troca(S['Main.dc.html']['body'], 'Synnuhê · Admin', '{{__nome}} · Gerência', onde='Main')
# ---- Mês ----
M = S['Mes.dc.html']; b = M['body']
b = troca(b, '''<div style="font-family: 'JetBrains Mono', monospace; font-size: 12px; letter-spacing: 2px; color: #00B0F0">DEZEMBRO 2026 · ATÉ HOJE</div>''',
  '''<div style="display: flex; align-items: center; gap: 10px"><button type="button" onClick="{{mesAnt}}" aria-label="Mês anterior" style="width: 34px; height: 34px; border-radius: 10px; border: 1px solid #3B4650; background: transparent; color: #FFFFFF; font-size: 18px">‹</button><div style="font-family: 'JetBrains Mono', monospace; font-size: 12px; letter-spacing: 2px; color: #00B0F0">{{topLabel}}</div><button type="button" onClick="{{mesProx}}" aria-label="Próximo mês" style="width: 34px; height: 34px; border-radius: 10px; border: 1px solid #3B4650; background: transparent; color: #FFFFFF; font-size: 18px; {{mesProxStyle}}">›</button></div>''', onde='Mes')
b = troca(b, 'Até hoje: R$ 88.300 <span style="color: #9AA6B0; font-weight: 600">· mesmo período do mês passado: R$ 81.700</span> <span style="color: #FFD030">(+8,1%)</span>',
  '{{topValor}} <span style="color: #9AA6B0; font-weight: 600">{{topComp}}</span> <span style="color: #FFD030">{{topPct}}</span>', onde='Mes')
b = troca(b, 'Fonte: visão vendas_unificadas (NAVE + SS Ótica)', '{{fonte}}', onde='Mes')
b = troca(b, 'Sinal de R$ 2.100 recebido em novembro para vendas fechadas em dezembro: aparece separado para não confundir o caixa.', '{{sinalTxt}}', onde='Mes')
b = troca(b, 'Dezembro, de 2019 a 2026', '{{anosTit}}', onde='Mes')
b = troca(b, '2026 é parcial (1 a 11/12). Vendas antigas aparecem como SS-V, sem mudar o número original.', '{{parcialTxt}}', onde='Mes')
b = troca(b, '#00B0F0"></span>2026</span>', '#00B0F0"></span>Mês</span>', onde='Mes')
b = troca(b, '#C9D1D8"></span>2025</span>', '#C9D1D8"></span>Mesmo mês do ano anterior</span>', onde='Mes')
M['body'] = b
sc = M['script']; j = sc.index('  renderVals() {')
M['script'] = sc[:j] + open(os.path.join(R, 'mes.renderVals.js'), encoding='utf8').read()
# ---- Hoje ----
H = S['Main.dc.html']; sc = H['script']
sc = troca(sc, "    const total = D.reduce(", """    const GH = window.GES && GES.hoje; const fmtR = (x) => 'R$ ' + Math.round(+x || 0).toLocaleString('pt-BR');
    if (GH) {
      if (GH.people.length) D[0].people = GH.people;
      D[1].people = [{ i: 'LE', name: 'Laboratório', role: 'Lentes encomendadas (NAVE)', st: GH.atras ? 'alerta' : 'livre', note: GH.atras + ' OS há mais de 10 dias no laboratório', tag: '—', at: GH.atras, vd: 0, meta: '—' },
        { i: 'RT', name: 'Pronto p/ retirada', role: 'Avisar o cliente', st: 'livre', note: GH.prontas + ' prontos na NAVE · ' + ((GES.sede && GES.sede.ss_a_entregar_n) || 0) + ' OS do SS Ótica a entregar', tag: '—', at: GH.prontas, vd: 0, meta: '—' }];
      D[2].people = [{ i: 'CX', name: 'Caixa', role: 'Recebido hoje na NAVE', st: 'livre', note: fmtR(GH.recebido) + ' recebidos hoje', tag: '—', at: GH.nVendas, vd: GH.nVendas, meta: '—' }];
      D.length = 3;
    }
    const total = D.reduce(""", onde='Main')
for nome in ['fila', 'lab', 'kpis', 'timeline', 'hoje']:
    sc = troca(sc, f'    const {nome} = ', f'    let {nome} = ', onde='Main')
sc = troca(sc, "    const sel = s.sel ?", """    if (GH) {
      fila = GH.fila.map((f) => ({ ...f, chipStyle: chip(f.k) }));
      lab = GH.lab.map((o) => ({ ...o, chipStyle: chip(o.k) }));
      kpis = [{ label: 'Clientes na loja agora', value: String(GH.clientesAgora), sub: 'é a vez de: ' + GH.vez }, { label: 'Atendimentos hoje', value: String(GH.atendimentos), sub: 'crédito de quem iniciou' }, { label: 'Vendas fechadas', value: String(GH.nVendas), sub: GH.teste ? 'vendas de teste (antes do lançamento)' : 'NAVE · hoje' }, { label: 'Vendido hoje', value: fmtR(GH.vendido), sub: 'recebido ' + fmtR(GH.recebido) }];
      timeline = GH.timeline.length ? GH.timeline : [{ h: '—', t: 'Nenhum movimento na fila hoje.' }];
      hoje = [hk('Vendido hoje', fmtR(GH.vendido), GH.teste ? 'vendas de teste · conta de verdade no lançamento' : 'NAVE · hoje', go('org'), true), hk('Vendas · recebido', GH.nVendas + ' · ' + fmtR(GH.recebido), 'faturado ' + fmtR(GH.vendido), go('org')), hk('Clientes na loja agora', String(GH.clientesAgora), 'é a vez de: ' + GH.vez, go('fila')), hk('OS atrasadas', String(GH.atras), 'mais de 10 dias no laboratório', go('lab')), hk('Prontas · a entregar', GH.prontas + ' · ' + ((GES.sede && GES.sede.ss_a_entregar_n) || 0), 'NAVE · OS do SS Ótica', go('lab'))];
    }
    const sel = s.sel ?""", onde='Main')
sc = troca(sc, "view: 'lab', badge: '3' }", "view: 'lab', badge: String(GH ? GH.atras + GH.prontas : 0) }", onde='Main')
sc = troca(sc, "    return {\n      clock: pad(n.getDate())", "    return { __atras: GH ? GH.atras : 0, __alerta1: GH && GH.lab[0] ? GH.lab[0].os + ': ' + GH.lab[0].status : 'Nenhuma OS atrasada',\n      clock: pad(n.getDate())", onde='Main')
H['script'] = sc
b = H['body']
b = troca(b, '3 OS atrasadas', '{{__atras}} OS atrasadas', n=b.count('3 OS atrasadas'), onde='Main')
b = troca(b, 'V-1039: data prometida do laboratório vencida', '{{__alerta1}}', onde='Main')
b = troca(b, 'OS atrasadas · <b>3</b>', 'OS atrasadas · <b>{{__atras}}</b>', onde='Main')
H['body'] = b
# ---- Sede: status das salas com números reais ----
D = S['Sede.dc.html']; sc = D['script']
sc = troca(sc, "    const ROOMS = {", """    const GS = (window.GES && GES.sede) || {}, GH = (window.GES && GES.hoje) || null; const fmtR = (x) => 'R$ ' + Math.round(+x || 0).toLocaleString('pt-BR');
    const pctMes = GS.mes_ant_liq ? ((GS.mes_liq / GS.mes_ant_liq - 1) * 100) : null;
    const ROOMS = {""", onde='Sede')
for a, bb in [("'38 receitas vencendo'", "(GS.receitas_vencendo != null ? GS.receitas_vencendo + ' receitas vencendo' : '…')"),
              ("'Mês · +8,1%'", "(pctMes == null ? 'Mês' : 'Mês · ' + (pctMes >= 0 ? '+' : '−') + Math.abs(pctMes).toFixed(1).replace('.', ',') + '%')"),
              ("'3 OS atrasadas'", "(GH ? GH.atras + ' OS atrasadas' : '…')"),
              ("'23 abaixo do mínimo'", "(GS.catalogo ? GS.catalogo.toLocaleString('pt-BR') + ' no catálogo' : '…')"),
              ("'2 atendendo agora'", "(GH ? GH.clientesAgora + ' atendendo agora' : '…')"),
              ("['Caixa', '1 pagando', 'Main", "['Caixa', (GH ? fmtR(GH.recebido) + ' hoje' : '…'), 'Main"),
              ("['Atacado', 'Triagem CNPJ'", "['Atacado', (GS.cnpj ? GS.cnpj + ' CNPJ para triar' : 'Triagem CNPJ')")]:
    sc = troca(sc, a, bb, onde='Sede')
D['script'] = sc
# ---- Sede: a planta do Gemini (imagem do Synnuhê) com o bonequinho, no lugar do prédio isométrico ----
db = D['body']; ia = db.index('<main'); ia = db.index('>', ia) + 1; iz = db.rindex('</main>')
D['body'] = db[:ia] + '\n<div id="sedePlanta" data-keep="1" style="width: 100%"></div>\n' + db[iz:]
# ---- motor: valores globais, redesenho e início depois da entrada ----
resto = troca(resto, "try { vals = current.inst.renderVals(); }", "try { vals = current.inst.renderVals(); if (window.__gesGlobais) { var gg = window.__gesGlobais(current.name); for (var kk in gg) if (!(kk in vals)) vals[kk] = gg[kk]; } }", onde='motor')
resto = troca(resto, "    patchChildren(el, v.children);\n  }", "    if (!('data-keep' in v.attrs)) patchChildren(el, v.children);\n  }", onde='motor')
resto = troca(resto, "return el.nodeType === 1 && el.__tag === v.tag && !!el.__svg === !!v.svg;", "return el.nodeType === 1 && el.__tag === v.tag && !!el.__svg === !!v.svg && !!(el.__attrs && 'data-keep' in el.__attrs) === ('data-keep' in v.attrs);", onde='motor')
resto = troca(resto, "    patchChildren(app, out);\n", "    patchChildren(app, out);\n    if (window.__gesDepois) try { window.__gesDepois(current.name); } catch (e) { console.error(e); }\n", onde='motor')
resto = troca(resto, "  go(fromHash(), false);\n})();", "  window.__naveRender = render; window.__naveStart = function () { go(fromHash(), false); };\n})();", onde='motor')
cab = cab.replace('<title>NAVE Gestão · protótipo navegável</title>', '<title>NAVE Gestão · Litz</title>\n<meta name="robots" content="noindex">')
nuv = open(os.path.join(RAIZ, 'fonte', 'src', 'nave-nuvem.js'), encoding='utf8').read()
a = "guardarSessao(await auth('token?grant_type=password', { email: email, password: senha })); avisar(); sincronizar();"
if a not in nuv: raise SystemExit('nave-nuvem.js mudou: conferir o login da gestão')
nuv = nuv.replace(a, "guardarSessao(await auth('token?grant_type=password', { email: email, password: senha })); avisar();")
ges = open(os.path.join(R, 'gestao.src.js'), encoding='utf8').read()
import base64
img = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(RAIZ, 'gestao', 'sede-litz.webp'), 'rb').read()).decode()
sede = open(os.path.join(R, 'sede.js'), encoding='utf8').read()
if 'src="sede-litz.webp"' not in sede: raise SystemExit('sede.js: imagem')
ges += '\n' + sede.replace('src="sede-litz.webp"', 'src="' + img + '"')
saida = cab + json.dumps(S, ensure_ascii=False) + resto
saida = saida.replace('</body>', '<script>\n' + nuv + '\n</script>\n<script>\n' + ges + '\n</script>\n</body>', 1)
os.makedirs(os.path.join(RAIZ, 'gestao'), exist_ok=True)
open(os.path.join(RAIZ, 'gestao', 'index.html'), 'w', encoding='utf8').write(saida)
print('ok gestao/index.html', round(len(saida.encode()) / 1024), 'KB')
