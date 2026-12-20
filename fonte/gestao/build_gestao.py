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
# ---- IA da equipe: botão no cartão da funcionária (13/12/2026) ----
H['body'] = troca(H['body'], '<button type="button" onClick="{{goFila}}" style="padding: 14px;', '<button type="button" onClick="{{abreIA}}" style="padding: 14px; border-radius: 16px; border: 1px solid #00B0F0; background: #E1F4FC; color: #005A7D; font-size: 15px; font-weight: 700">🤖 Conversas com a IA · dúvidas · ensinar</button> <button type="button" onClick="{{goFila}}" style="padding: 14px;', onde='Main IA')
H['script'] = troca(H['script'], "closeSel: () => this.setState({ sel: null }),", "closeSel: () => this.setState({ sel: null }), abreIA: () => { const nm = s.sel && s.sel.name; this.setState({ sel: null }); if (window.GESIA) window.GESIA.abrir(nm); },", onde='Main IA')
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
# ---- Sede: prédio (do kit) + planta do Gemini, com botão Prédio | Planta ----
db = D['body']; ia = db.index('<main'); ia = db.index('>', ia) + 1; iz = db.rindex('</main>')
D['body'] = (db[:ia] + '\n<div style="flex: 1 1 100%; display: flex; gap: 8px; flex-wrap: wrap"><button type="button" onClick="{{verPredio}}" style="{{tgP}}">🏢 Prédio</button><button type="button" onClick="{{verPlanta}}" style="{{tgL}}">🚶 Salas (bonequinho)</button><button type="button" onClick="{{verMapa}}" style="{{tgM}}">🧠 Cérebro</button><button type="button" onClick="{{verGrafo}}" style="{{tgG}}">🧬 Rede neural</button></div>\n'
  + '<div id="sedeMapa" data-keep="1" style="{{dsM}}"></div>\n<div id="sedePlanta" data-keep="1" style="{{dsL}}"></div>\n<div id="sedeGrafo" data-keep="1" style="{{dsG}}"></div>\n'
  + '<sc-if value="{{vistaPredio}}" hint-placeholder-val="{{ true }}">' + db[ia:iz] + '</sc-if>\n' + db[iz:])
sc = D['script']
sc = troca(sc, "    return Object.assign({}, C, { roomPolys,", """    const vista = s.vista || (function () { try { return localStorage.getItem('ges-vista') || 'mapa'; } catch (e) { return 'predio'; } })();
    const verV = (v) => () => { try { localStorage.setItem('ges-vista', v); } catch (e) {} this.setState({ vista: v }); };
    const tg = (on) => 'min-height: 42px; padding: 0 18px; border-radius: 12px; font-size: 14px; font-weight: 700; cursor: pointer; ' + (on ? 'border: 1px solid rgba(37,99,235,.35); background: #FFFFFF; color: #0E1628; box-shadow: 0 2px 8px rgba(37,99,235,.14)' : 'border: 1px solid rgba(14,22,40,.08); background: rgba(255,255,255,.55); color: #4A5670');
    return Object.assign({}, C, { vistaPredio: vista === 'predio', vistaPlanta: vista === 'planta', vistaMapa: vista === 'mapa', verPredio: verV('predio'), verPlanta: verV('planta'), verMapa: verV('mapa'), tgP: tg(vista === 'predio'), tgL: tg(vista === 'planta'), tgM: tg(vista === 'mapa'), dsM: 'width: 100%;' + (vista === 'mapa' ? '' : ' display: none'), dsL: 'width: 100%;' + (vista === 'planta' ? '' : ' display: none'), dsG: 'width: 100%;' + (vista === 'grafo' ? '' : ' display: none'), verGrafo: verV('grafo'), tgG: tg(vista === 'grafo'), roomPolys,""", onde='Sede vista')
# prédio noturno (só no tema escuro)
CLARO = True  # 14/12/2026: Rubia pediu a Gestão clara, em vidro (como o Painel)
for a2, b2 in ([] if CLARO else [("'#F6F9FA'", "'#13254D'"), ("'#DCE5E8'", "'#0D1B3D'"), ("'#EEF3F4'", "'#1B3263'"), ("'#D9E2E5'", "'#162A55'"), ("'#D5DEE1'", "'#2B4A86'"), ("'#C6D1D5'", "'#2B4A86'"),
               ("'#6FA9A6'", "'#1FB6D9'"), ("'#5C9693'", "'#178CB0'"), ("'#7FB8B3'", "'#F2C230'"), ("'#6AA29D'", "'#C99A1C'"), ("'#4D8582'", "'#0F6E8C'"), ("'#1E3F3C'", "'#0A2A44'"),
               ("'#2F5E5B'", "'#0F2E5C'"), ("'#244B48'", "'#0A2147'"), ("'#C9D1D4'", "'#0E1C3C'"), ("'#B3BCC0'", "'#1C3366'"), ("'#8E989D'", "'#08142E'"),
               ("'#EEF2F3'", "'#13254D'"), ("'#DDE5E8'", "'#1B3263'"), ("'#E3EAED'", "'#1B3263'"), ("'#CBD6DA'", "'#0D1B3D'"),
               ("fill: '#FFFFFF', stroke", "fill: '#1E386C', stroke"), ("box(x, y, 0, 90, 50, 38, '#FFFFFF'", "box(x, y, 0, 90, 50, 38, '#1E386C'"), ("'#FFFFFF', '#2B4A86');", "'#1E386C', '#2B4A86');"),
               ("background: rgba(255,255,255,' + (sel ? '.98' : '.86') + '); border: ' + (sel ? '2px solid #FFD030' : '1px solid rgba(255,255,255,.9)') + '; box-shadow: 0 6px 14px rgba(11,46,43,.18)",
                "background: rgba(6,16,40,' + (sel ? '.96' : '.84') + '); border: ' + (sel ? '2px solid #FFD030' : '1px solid rgba(34,229,255,.45)') + '; box-shadow: 0 0 16px rgba(34,229,255,.22), inset 0 0 12px rgba(34,229,255,.08)"),
               ("'Financeiro.dc.html', '#0B2E2B'", "'Financeiro.dc.html', '#3DFF9A'"), ("'Acesso.dc.html', '#101418', 0]", "'Acesso.dc.html', '#B49BFF', 0]"), ("'Triagem.dc.html', '#101418', 0]", "'Triagem.dc.html', '#FFB020', 0]")]):
    if a2 not in sc: raise SystemExit('[prédio] não achei ' + a2)
    sc = sc.replace(a2, b2)
D['script'] = sc

# ---- tema NAVE: o mesmo visual do app das vendas (azul-noite, vidro, ciano, amarelo Litz) ----
GL = 'rgba(255,255,255,.045)'; LN = 'rgba(120,170,255,.24)'; MU = '#9DB0D0'; INK = '#EAF1FF'; CY = '#22E5FF'
MAPA = {'background': {'#FFFFFF': GL, '#FFF': GL, '#F8FAFB': GL, '#101418': 'rgba(34,229,255,.16)', '#ECEEF2': 'transparent', '#E6F5FB': 'rgba(34,229,255,.08)', '#E1F4FC': 'rgba(34,229,255,.08)',
   '#EEF1F4': 'rgba(255,255,255,.06)', '#F4F6F8': 'rgba(255,255,255,.06)', '#E7ECEF': 'rgba(255,255,255,.06)', '#FFE58A': 'rgba(255,208,48,.16)', '#FFF3C4': 'rgba(255,208,48,.12)',
   '#FDE6E6': 'rgba(255,84,112,.14)', '#00B0F0': CY, '#C9D1D8': 'rgba(157,176,208,.35)', '#9AA6B0': 'rgba(157,176,208,.45)', '#6B7782': 'rgba(157,176,208,.55)', '#1F262D': 'rgba(255,255,255,.08)', '#8FCCC5': 'rgba(7,20,49,.55)'},
 'color': {'#4A5560': MU, '#5B6670': MU, '#6B7782': MU, '#3B4650': MU, '#9AA6B0': MU, '#C9D1D8': MU, '#26313A': '#C9D6EE', '#101418': INK, '#0B2E2B': INK, '#2D4A47': MU, '#0F4F4A': CY,
   '#00739E': CY, '#0088BB': CY, '#005A7D': CY, '#00A3DE': CY, '#00B0F0': CY, '#5A4500': '#FFD030', '#8E1F1F': '#FF8A9E'},
 'border': {'#E1E6EA': LN, '#D5DCE2': LN, '#EEF1F4': LN, '#DCE3E8': LN, '#C9DCE5': LN, '#D3E6EE': LN, '#C9D1D8': LN, '#B9D3DE': LN, '#B9C3CB': LN, '#8FD3EE': LN, '#3A444D': LN, '#101418': LN, '#00A3DE': CY, '#00B0F0': CY}}
CRU = {'#E1F4FC': 'rgba(34,229,255,.12)', '#E6F5FB': 'rgba(34,229,255,.08)', '#FFF3C4': 'rgba(255,208,48,.14)', '#FFE58A': 'rgba(255,208,48,.18)', '#FDE6E6': 'rgba(255,84,112,.16)',
       '#EEF1F4': 'rgba(255,255,255,.07)', '#F4F6F8': 'rgba(255,255,255,.06)', '#E7ECEF': 'rgba(255,255,255,.06)',
       '#005A7D': CY, '#5A4500': '#FFD030', '#8E1F1F': '#FF8A9E', '#3B4650': MU, '#4A5560': MU, 'rgba(255,255,255,.86)': 'rgba(7,20,49,.82)'}
def amarelo(t):  # texto escuro continua escuro em cima do amarelo
    return re.sub(r'(["\'])([^"\'\n]*?background:\s*#FFD030[^"\'\n]*?)\1', lambda m: m.group(1) + m.group(2).replace('color: #101418', 'color: #04122B') + m.group(1), t)
def tema(t):
    t = amarelo(t)
    def f(m):
        prop = m.group(1); base = 'border' if prop.startswith('border') else ('background' if prop.startswith('background') else prop)
        return m.group(0)[:m.start(2) - m.start(0)] + MAPA.get(base, {}).get(m.group(2).upper(), m.group(2))
    t = re.sub(r'(background(?:-color)?|color|border(?:-top|-bottom|-left|-right)?)\s*:\s*(?:[^;"\'#{}]*?)(#[0-9A-Fa-f]{6}|#[0-9A-Fa-f]{3})\b', f, t)
    for k0, v0 in CRU.items(): t = re.sub(re.escape(k0), v0, t, flags=re.I) if k0.startswith('#') else t.replace(k0, v0)
    return t.replace('background: rgba(255,255,255,.7)', 'background: rgba(7,20,49,.75)').replace('background: rgba(255,255,255,.75)', 'background: rgba(7,20,49,.8)')
FUNDO = ('html{background:#03060F}body{margin:0;color:#EAF1FF;background:radial-gradient(1100px 520px at 15% -8%,rgba(30,90,220,.40),transparent 60%),radial-gradient(900px 500px at 100% 0,rgba(34,229,255,.10),transparent 60%),linear-gradient(180deg,#03060F,#071431 900px,#050B1E);min-height:100vh}'
         'body:before{content:"";position:fixed;inset:0;pointer-events:none;background-image:linear-gradient(rgba(70,130,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(70,130,255,.07) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:linear-gradient(#000,transparent 80%);mask-image:linear-gradient(#000,transparent 80%)}'
         '#app{position:relative}button{color:#EAF1FF}input,textarea,select{color:#EAF1FF;background:rgba(255,255,255,.05)}::placeholder{color:#6C7FA3}')
VIDRO = 'rgba(255,255,255,.62)'
CLARO_CSS = ('html{background:#EEF2FA}body{margin:0!important;color:#0E1628;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif!important;'
  'background:radial-gradient(900px 600px at 8% -8%,#DCE8FF 0,transparent 60%),radial-gradient(700px 520px at 100% 0,#F4E7FF 0,transparent 60%),radial-gradient(800px 600px at 60% 110%,#E2F4F1 0,transparent 60%),#EEF2FA!important;background-attachment:fixed!important;min-height:100vh}'
  '#app>div,#app>div>div{font-family:inherit!important}'
  '[style*="rgba(255,255,255,.62)"]{backdrop-filter:saturate(1.7) blur(22px);-webkit-backdrop-filter:saturate(1.7) blur(22px);box-shadow:0 1px 1px rgba(20,30,60,.04),0 10px 30px rgba(30,50,110,.10)}'
  '[style*="border: 1px solid #E1E6EA"]{border-color:rgba(255,255,255,.9)!important}')
def tema_claro(t):
    t = t.replace('background: #ECEEF2', 'background: transparent').replace('background: #E6F5FB; border-bottom: 1px solid #D3E6EE', 'background: rgba(255,255,255,.45); border-bottom: 1px solid rgba(14,22,40,.07)')
    t = re.sub(r'(<(?:section|div)[^>]*?style="[^"]*?)background: #FFFFFF; border: 1px solid #E1E6EA; border-radius: (2[2-8]px)', lambda m: m.group(1) + 'background: ' + VIDRO + '; border: 1px solid #E1E6EA; border-radius: ' + m.group(2), t)
    return t
for k, v in S.items():
    if CLARO:
        for c in ('body', 'script'): v[c] = tema_claro(v[c])
        v['css'] = v['css'] + '\n' + CLARO_CSS
    else:
        for c in ('body', 'css', 'script'): v[c] = tema(v[c])
        v['css'] = v['css'].replace('body{margin:0;background:transparent}', FUNDO)
# ---- motor: valores globais, redesenho e início depois da entrada ----
resto = troca(resto, "try { vals = current.inst.renderVals(); }", "try { vals = current.inst.renderVals(); if (window.__gesGlobais) { var gg = window.__gesGlobais(current.name); for (var kk in gg) if (!(kk in vals)) vals[kk] = gg[kk]; } }", onde='motor')
resto = troca(resto, "    patchChildren(el, v.children);\n  }", "    if (!('data-keep' in v.attrs)) patchChildren(el, v.children);\n  }", onde='motor')
resto = troca(resto, "return el.nodeType === 1 && el.__tag === v.tag && !!el.__svg === !!v.svg;", "return el.nodeType === 1 && el.__tag === v.tag && !!el.__svg === !!v.svg && !!(el.__attrs && 'data-keep' in el.__attrs) === ('data-keep' in v.attrs);", onde='motor')
resto = troca(resto, "    patchChildren(app, out);\n", "    patchChildren(app, out);\n    if (window.__gesDepois) try { window.__gesDepois(current.name); } catch (e) { console.error(e); }\n", onde='motor')
resto = troca(resto, "  go(fromHash(), false);\n})();", "  window.__naveRender = render; window.__naveStart = function () { go(fromHash(), false); };\n})();", onde='motor')
cab = cab.replace('<title>NAVE Gestão · protótipo navegável</title>', '<title>NAVE Gestão</title>\n<meta name="robots" content="noindex">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="icon" href="icone-192.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="NAVE Gestão">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">\n<meta name="theme-color" content="#FFFFFF">')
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
ges += '\n' + open(os.path.join(R, 'ia.js'), encoding='utf8').read()
# 19/12/2026: cupom fiscal (mesma tela do app) + gerador de QR do app para imprimir o cupom
_v = open(os.path.join(RAIZ, 'fonte', 'src', 'venda.src.html'), encoding='utf8').read()
_i = _v.find('var NAVEQR=(function(){'); _j = _v.find('return function(txt,px)', _i); _k = _v.find('})();', _j) + 5
if _i < 0 or _j < 0: raise SystemExit('venda.src.html: gerador de QR não achado')
ges += '\n' + _v[_i:_k] + '\nwindow.NAVEQR = NAVEQR;\n' + open(os.path.join(RAIZ, 'fonte', 'src', 'cupom.js'), encoding='utf8').read()
logo = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(RAIZ, 'fonte', 'publico', 'logo-litz.png'), 'rb').read()).decode()
ges += '\nwindow.__LOGO_LITZ = ' + json.dumps(logo) + ';\n' + open(os.path.join(R, 'fluxo.js'), encoding='utf8').read()
ges += '\n' + open(os.path.join(R, 'mapa.js'), encoding='utf8').read()
ges += '\n' + open(os.path.join(R, 'grafo.js'), encoding='utf8').read()
# ---- 14/12/2026: o nosso fluxo dentro do kit do Vini (menu, salas do prédio e da planta) ----
NAV_VELHO = '[["Sede.dc.html", "Sede"], ["Main.dc.html", "Hoje"], ["Mes.dc.html", "Mês"], ["Triagem.dc.html", "Triagem CNPJ"], ["#fx-clientes", "Clientes"], ["#fx-estoque", "Estoque"], ["Financeiro.dc.html", "Financeiro"], ["Fornecedores.dc.html", "Fornecedores"], ["Acesso.dc.html", "Equipe e auditoria"]]'
NAV_NOVO = json.dumps([["Sede.dc.html", "Sede"], ["#fx-painel", "Painel"], ["#fx-clientes", "Clientes"], ["#fx-produtos", "Produtos"], ["#fx-os", "Ordem de serviço"], ["Main.dc.html", "Vendas"], ["#fx-relatorios", "Relatórios"], ["#fx-financeiro", "Financeiro"], ["#fx-estoque", "Estoque"], ["#fx-patrimonio", "Controle patrimonial"], ["#fx-comissoes", "Gestão de comissões"], ["#fx-cadastros", "Cadastros"]], ensure_ascii=False)
for k, v in S.items():
    sc = v['script']
    if NAV_VELHO in sc:
        sc = sc.replace(NAV_VELHO, NAV_NOVO).replace("this.common('Equipe e auditoria')", "this.common('Permissões')").replace("(label === 'Hoje' ?", "(label === 'Vendas' ?")
    v['script'] = sc
    v['body'] = v['body'].replace('display: flex; gap: 24px; overflow-x: auto', 'display: flex; gap: 22px; overflow-x: auto; scrollbar-width: none')
if CLARO:
    for k, v in S.items():
        v['body'] = re.sub(r'<div style="max-width: 1360px; margin: 0 auto; padding: 14px clamp\(16px, 4vw, 40px\) 0; font-size: 13px; color: #4A5560">\{\{scopeText\}\}</div>', '', v['body'])
        v['css'] += '[aria-label="Escopo dos números"]{display:none!important}'
    D = S['Sede.dc.html']; b = D['body']
    b = b.replace('<span style="padding: 8px 14px; border-radius: 999px; background: rgba(255,255,255,.7); font-size: 13px; font-weight: 600; color: #0B2E2B">Arraste uma sala para outro andar</span>', '<span style="padding: 8px 14px; border-radius: 999px; background: rgba(255,255,255,.7); font-size: 13px; font-weight: 600; color: #0B2E2B">Toque numa sala para abrir</span>')
    i1 = b.index('<div style="font-family: \'JetBrains Mono\', monospace; font-size: 12px; letter-spacing: 2px; color: #00739E">TUTORIAL')
    i2 = b.index('Clique numa sala para entrar na tela dela.</div>', i1) + len('Clique numa sala para entrar na tela dela.</div>')
    D['body'] = b[:i1] + '<div id="sedeCorrida" data-keep="1"></div>' + b[i2:]
D = S['Sede.dc.html']; sc = D['script']
for nome3, alvo in [('Diretoria', '#fx-painel'), ('Auditoria', '#fx-mexeu'), ('Biblioteca', '#fx-ia'), ('Sala de metas', '#fx-corrida'), ('Atacado', '#fx-atac'), ('Expedição', '#fx-os'), ('Laboratório', '#fx-os'), ('Caixa', '#fx-fluxo'), ('Clientes', '#fx-clientes'), ('Estoque', '#fx-estoque')]:
    sc, n3 = re.subn(r"(\['" + nome3 + r"', (?:[^\[\]]|\[[^\[\]]*\])*?, )'[A-Za-z]+\.dc\.html'", lambda m: m.group(1) + "'" + alvo + "'", sc, count=1)
    if n3 != 1: raise SystemExit('[salas] não achei ' + nome3)
D['script'] = sc
saida = cab + json.dumps(S, ensure_ascii=False) + resto
saida = saida.replace('ENTERPRISE', 'GESTÃO').replace('Sede · NAVE Enterprise', 'Empresa · Litz Armações')
saida = saida.replace('</body>', '<script>\n' + nuv + '\n</script>\n<script>\n' + ges + '\n</script>\n</body>', 1)
os.makedirs(os.path.join(RAIZ, 'gestao'), exist_ok=True)
# 16/12/2026 (regra do Synnuhê): confere a sintaxe de todo o JavaScript antes de gravar; com erro, não grava nem publica
import subprocess, tempfile, shutil as _sh
if not _sh.which('node'): raise SystemExit('ERRO: node não encontrado — sem ele não dá para conferir a sintaxe da Gestão. NÃO publique.')  # auditoria 20/12/2026: antes pulava em silêncio
if True:
    for _i, _js in enumerate(re.findall(r'<script>(.*?)</script>', saida, re.S)):
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf8') as _f: _f.write(_js)
        _r = subprocess.run(['node', '--check', _f.name], capture_output=True, text=True)
        if _r.returncode: raise SystemExit('ERRO DE SINTAXE no script %d da Gestão — NÃO publique:\n%s' % (_i, _r.stderr[:1500]))
# 19/12/2026: no celular a tela não amplia sozinha (toque duplo / pinça)
saida = saida.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">', 1)
if 'maximum-scale=1' not in saida: raise SystemExit('viewport não trocado')
open(os.path.join(RAIZ, 'gestao', 'index.html'), 'w', encoding='utf8').write(saida)
import shutil
for _f in ('apple-touch-icon.png', 'icone-192.png', 'icone-512.png'): shutil.copy(os.path.join(RAIZ, 'fonte', 'gestao', 'pwa', _f), os.path.join(RAIZ, 'gestao', _f))
# 20/12/2026: pdf.js (visualizador dos relatórios da Litz Cam), copiado de fonte/gestao/pdfjs
os.makedirs(os.path.join(RAIZ, 'gestao', 'pdfjs'), exist_ok=True)
for _f in ('pdf.min.mjs', 'pdf.worker.min.mjs', 'LICENSE'): shutil.copy(os.path.join(RAIZ, 'fonte', 'gestao', 'pdfjs', _f), os.path.join(RAIZ, 'gestao', 'pdfjs', _f))
open(os.path.join(RAIZ, 'gestao', 'manifest.webmanifest'), 'w', encoding='utf8').write(json.dumps({'name': 'NAVE Gestão', 'short_name': 'NAVE Gestão', 'start_url': './', 'scope': './', 'display': 'standalone', 'background_color': '#FFFFFF', 'theme_color': '#FFFFFF', 'icons': [{'src': 'icone-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'}, {'src': 'icone-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}]}, ensure_ascii=False, indent=1))
print('ok gestao/index.html', round(len(saida.encode()) / 1024), 'KB')
