"""GES-003 (31/12/2026): nenhuma OS em aberto some, de qualquer idade, no app e na Gestão. Tudo FICTÍCIO; nada sai para a internet.
No portão usa um servidor simulado (2.400 OS, a mais antiga com 400 dias). Com VOLUME_API=http://… usa um PostgREST de verdade (testes/volume/LEIA.md) e mede os tempos.
Rodar: python3 testes/os_sem_limite.py   ·   CAPTURAS=pasta grava as telas"""
import hashlib, http.server, threading, functools, os, sys, json, re, time, urllib.parse, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(RAIZ, 'testes', 'volume'))
from gera_os import gera, foto as fotof
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.environ.get('RAIZ_APP', RAIZ))); srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start(); base = 'http://localhost:%d/' % srv.server_address[1]
CAP = os.environ.get('CAPTURAS'); API = os.environ.get('VOLUME_API'); JWT = os.environ.get('VOLUME_JWT', ''); DIA = 86400000; AG = int(time.time() * 1000); falhas = 0; med = {}
def ok(c, m):
    global falhas; print(('ok   ' if c else 'FALHOU: ') + str(m)[:400], flush=True); falhas += 0 if c else 1
PINS = {'1470': ('juliana', 'funcionaria'), '2580': ('pai', 'gerencia')}; T = {'velho': False, 'rede': True}; REG = {}; PED = []
lim = lambda t: ''.join({'á': 'a', 'â': 'a', 'ã': 'a', 'é': 'e', 'ê': 'e', 'í': 'i', 'ó': 'o', 'õ': 'o', 'ô': 'o', 'ú': 'u', 'ç': 'c', 'ñ': 'n'}.get(x, x) for x in str(t or '').lower())
def calc(d):
    fs = d['fichas']; f = 4 if d.get('cancelada') else min(x['st'] for x in fs) if fs else 3
    ab = f != 4 and (f < 3 or bool(d.get('semPag')) or d['total'] - sum(p['valor'] for p in d['pags']) > .01 or any(x.get('ass') and not x['ass'][-1].get('tEnt') for x in fs)); dig = lambda t: re.sub(r'\D', '', t or '')
    return {'fase': f, 'aberta': ab, 'busca': lim(' '.join([d['os'], *d['sub'], d['cli']['nome'], d['cli']['tel'], dig(d['cli']['tel']), d['cli']['cpf'], dig(d['cli']['cpf'])]))}
def anda(v, f):
    if isinstance(v, str): return f(v)
    if isinstance(v, list): return [anda(x, f) for x in v]
    return {k: anda(x, f) for k, x in v.items()} if isinstance(v, dict) else v
cod = lambda x: 'idb:h%s_%d' % (hashlib.md5(x.encode()).hexdigest(), len(x))
leve = lambda d: anda(d, lambda x: cod(x) if x.startswith('data:image') and len(x) > 2000 else x)
def fotos_de(d): L = {}; anda(d, lambda x: L.__setitem__(cod(x), x) if x.startswith('data:image') and len(x) > 2000 else None); return L
def poe(o, d, por=None): F_ = fotos_de(REG[o]['dados']) if o in REG else {}; d = anda(d, lambda x: F_.get(x, x)); REG[o] = {'os': o, 'dados': d, 'versao': REG.get(o, {}).get('versao', 0) + 1, 'atualizado_em': por or time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime()) + '.%03d+00:00' % (time.time() * 1000 % 1000), 'versao_base': None, 'c': calc(d)}
def lista_reg(u):
    p = urllib.parse.parse_qs(urllib.parse.urlparse(u).query); L = list(REG.values()); f = ' '.join(p.get('or', []) + p.get('and', []))
    so_leve = 'os_leve' in u
    if ('os_aberta' in f or 'os_data' in f or so_leve) and T['velho']: return 400, {'code': '42703', 'message': 'column does not exist'}
    m = re.search(r'os_data\.gte\.(\d+)', f);
    if m: L = [x for x in L if x['c']['aberta'] or x['dados'].get('data', 0) >= int(m[1])]
    if 'os' in p: L = [x for x in L if x['os'] == p['os'][0][3:]]
    if 'atualizado_em' in p: L = [x for x in L if x['atualizado_em'] > p['atualizado_em'][0][3:].replace('Z', '')]
    m = re.search(r'atualizado_em\.gt\."([^"]+)".*?os\.gt\."([^"]+)"', f)
    if m: L = [x for x in L if (x['atualizado_em'], x['os']) > (m[1], m[2])]
    L.sort(key=lambda x: (x['atualizado_em'], x['os']), reverse='desc' in p.get('order', [''])[0]); return 200, [{k: (leve(v) if so_leve and k == 'dados' else v) for k, v in x.items() if k != 'c'} for x in L[:min(1000, int(p.get('limit', ['1000'])[0]))]]
def filtra(b, tira_abertas):
    q = lim((b.get('p_busca') or '').strip()); L = [x for x in REG.values() if (not q or q in x['c']['busca'] or x['dados'].get('dona') in (b.get('p_donas') or [])) and (not b.get('p_dona') or x['dados'].get('dona') == b['p_dona'])]
    return sorted([x for x in L if not tira_abertas or (not x['c']['aberta'] and x['dados'].get('data', 0) < b['p_corte'])], key=lambda x: (-x['dados'].get('data', 0), x['os']))
def pagina(L, b):
    if b.get('p_apos_data'): i = next(i for i, x in enumerate(L) if x['os'] == b['p_apos_os']); L = L[i + 1:]
    n = b.get('p_limite') or 50; return L[:n], len(L) > n
def rpc(nome, b):
    if T['velho']: return 404, {'code': 'PGRST202'}
    if nome == 'os_historico':
        L = filtra(b, True); c = lambda f: sum(1 for x in L if f(x)); n = None if b.get('p_apos_data') else {'entregue': c(lambda x: x['c']['fase'] == 3), 'nf': c(lambda x: x['c']['fase'] != 4 and not x['dados'].get('nf')), 'cancelada': c(lambda x: x['c']['fase'] == 4)}
        a = b.get('p_aba'); P, m = pagina([x for x in L if a is None or (a == 'entregue' and x['c']['fase'] == 3) or (a == 'nf' and x['c']['fase'] != 4 and not x['dados'].get('nf')) or (a == 'cancelada' and x['c']['fase'] == 4)], b); return 200, {'n': n, 'mais': m, 'itens': [{k: v for k, v in x['dados'].items() if k not in ('fotos', 'recFotos', 'rasc')} for x in P]}
    if nome == 'os_fotos': F_ = fotos_de(REG[b['p_os']]['dados']); return 200, {k: v for k, v in F_.items() if k in b['p_refs']}
    if nome == 'os_vendido': o = {}; [o.__setitem__(x['dados']['dona'], o.get(x['dados']['dona'], 0) + x['dados']['total']) for x in REG.values() if b['p_de'] <= x['dados'].get('data', 0) < b['p_ate'] and not x['dados'].get('semPag')]; return 200, o
    if nome == 'ges_os_lista':
        L = filtra(b, False); f = b['p_fase']; n = {}; [n.__setitem__(str(x['c']['fase']), n.get(str(x['c']['fase']), 0) + 1) for x in L]; pe = [x for x in L if x['c']['fase'] == 3 and x['c']['aberta']]
        P, m = pagina(pe if f == 'pend' else [x for x in L if (x['c']['fase'] != 4 if f == 'todas' else str(x['c']['fase']) == f)], b); return 200, {'n': n, 'atr': 0, 'pend': len(pe), 'mais': m, 'itens': [{'os': x['os'], 'data': x['dados'].get('data', 0), 'cli': (x['dados'].get('cli') or {}).get('nome'), 'dona': x['dados'].get('dona'), 'fase': x['c']['fase'], 'desde': x['dados'].get('data', 0), 'eventos': x['dados'].get('eventos', [])} for x in P]}
    if nome == 'ges_os_resumo': return 200, {'n': 3, 'vendido': 600, 'recebido': 300, 'por': {'juliana': 3}, 'atras': 1, 'prontas': 0, 'lab': [{'os': 'OSJU0001HO1', 'cli': 'Cliente <b>x</b>', 'prod': 'Lente', 'dona': 'juliana', 'data': AG - 90 * DIA, 'st': 1, 'dias': 90}], 'sempag_n': 2, 'sempag': ['Ana <i>', None], 'fiscal_n': 4, 'fiscal': ['OSJU0003'], 'abertas': 9}
    if nome in ('ges_os_dia', 'ges_os_eventos'): return 200, []
    if nome == 'ges_os_notas': x = REG[max(REG, key=lambda o: REG[o]['dados'].get('data', 0))]; d = x['dados']; return 200, {'n': {'vendas': 98000, 'pend': 12, 'entregues': 40, 'com': 10, 'emitidas': 5000, 'recusadas': 2}, 'mais': True, 'itens': [{'os': x['os'], 'data': d['data'], 'entregue': True, 'cli': d['cli'], 'total': d['total'], 'pags': d['pags'], 'fiscal': {'itens': [{}], 'pend': []}, 'nota': {'status': 'autorizado', 'numero': 77, 'ambiente': 'producao'}}]}
    return None
def rota(rt):
    q = rt.request; u = q.url
    if u.startswith((base, 'blob:', 'data:')): return rt.continue_()
    if 'supabase.co' not in u or not T['rede']: return rt.abort()
    h = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}; r = lambda o, s=200: rt.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers=h)
    if q.method == 'OPTIONS': return rt.fulfill(status=200, headers=h)
    cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; b = json.loads(q.post_data or 'null') if q.method == 'POST' else None; PED.append((q.method, cam, b)); nome = cam.split('/')[-1]
    if API and (cam in ('/rest/v1/registros', '/rest/v1/registros_hist', '/rest/v1/notas_fiscais') or re.search(r'/rpc/(ges_os_|os_)', cam)):
        t = time.time(); z = urllib.request.Request(API + u.split('/rest/v1', 1)[1], data=q.post_data.encode() if q.post_data else None, method=q.method, headers={'Authorization': 'Bearer ' + JWT, 'Content-Type': 'application/json', **({'Prefer': q.headers['prefer']} if 'prefer' in q.headers else {})})
        try:
            with urllib.request.urlopen(z, timeout=60) as x: c, s = x.read(), x.status
        except urllib.error.HTTPError as e: c, s = e.read(), e.code
        med.setdefault('api ' + nome, []).append((round((time.time() - t) * 1000), len(c))); return rt.fulfill(status=s, content_type='application/json', body=c, headers=h)
    if cam == '/rest/v1/registros':
        if q.method == 'POST':
            a = REG.get(b['os']); 
            if b.get('versao_base') is not None and (a or {}).get('versao', 0) != b['versao_base']: return r({'message': 'conflito_versao'}, 409)
            poe(b['os'], b['dados']); return r([{'versao': REG[b['os']]['versao']}], 201)
        s, o = lista_reg(u); return r(o, s)
    if '/rpc/' in cam and (nome.startswith('os_') or nome.startswith('ges_os_')): s, o = rpc(nome, b); return r(o, s)
    if nome in ('pin_entrar', 'pin_conferir'): p = PINS.get(b.get('p_pin')); return r({'ok': True, 'token': 'tk-' + p[0], 'quem': p[0], 'perfil': p[1], 'expira_em': '2099-01-01T00:00:00Z'} if p else {'erro': 'pin'})
    if nome == 'sessao_quem': return r(q.headers.get('x-nave-sessao', '').replace('tk-', '') or None)
    if nome == 'proxima_os': return r(700000)
    if nome == 'ges_atividade': return r([])
    if nome == 'ges_dia': return r({'ss': []})
    if nome.startswith('ges_'): return r({})
    if '/rpc/' in cam: return r(None)
    return r([]) if q.method == 'GET' else r(None, 201)
FTE = lambda p: p.evaluate("[...document.querySelectorAll('#osd .fotos img')].map(i=>[i.src.length,i.complete&&i.naturalWidth>0])")
def novo(nav, larg=390):
    c = nav.new_context(viewport={'width': larg, 'height': 844 if larg < 600 else 1000}, service_workers='block'); c.route('**/*', rota)
    c.add_init_script("if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));")
    p = c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x))); return p, e
def foto(p, n):
    if CAP: p.wait_for_timeout(400); p.screenshot(path=os.path.join(CAP, n + '.png'))
def carregou(p, seg=240):
    t = time.time(); p.wait_for_function("window.NaveNuvem && NaveNuvem.status().pronto && !NaveNuvem._S.sinc.carga && !NaveNuvem._S.sincP", timeout=seg * 1000, polling=200); return time.time() - t
def entra(p, pin='1470'): p.evaluate("abreEntrada()"); p.click('#enBt'); p.keyboard.type(pin); p.wait_for_timeout(1500); p.evaluate("try{fechaSheet()}catch(e){}")
def aba(p, n): p.evaluate("n=>{S.osEtapa=n;abrirPasta('os');renderOS();}", n); p.wait_for_timeout(900)
conta = lambda p, n: int(p.evaluate("n=>{const b=document.querySelector('#etabs [data-et=\"'+n+'\"] b');return b?+b.textContent:0;}", n))
if not API:
    for o, d in gera(2400, AG): poe(o, d, time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime(max(e[0] for e in d['eventos']) / 1000)) + '.000+00:00')
    # três casos de propósito, com 400 dias: parada no laboratório, entregue mas não paga, concluída (só no banco)
    import random; RF = random.Random(3)
    for i, (st, pg, nome) in enumerate(((1, 500, 'ANTIGA NO LABORATORIO'), (3, 100, 'ANTIGA A RECEBER'), (3, 500, 'ANTIGA CONCLUIDA'))):
        d = next(d for o, d in gera(40, AG, 30 + i) if d['grau'] and not d.get('cancelada') and len(d['fichas']) == 1); d = json.loads(json.dumps(d)); o = 'OSJU90%02d' % i; sub = o + 'HO1'
        d.update(os=o, sub=[sub], data=AG - 400 * DIA, total=500, pags=[{'meio': 'Pix', 'valor': pg}], etapa=4 if st == 3 else 1, eventos=[[AG - 400 * DIA, 'Venda concluída por Juliana']], nf=True, fotos=[fotof(RF, 'rosto')], recFotos=[fotof(RF, 'receita')], semPag=False, perdida=False); d['cli']['nome'] = nome; d['fichas'][0].update(os=o, sub=sub, st=st, cliente=nome); d['fichas'][0].pop('ass', None)
        if st == 3: d['entregue'] = True; d['fichas'][0]['tEnt'] = AG - 390 * DIA
        poe(o, d, time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime((AG - 390 * DIA) / 1000)) + '.000+00:00')
    BASE_ = {'fichas': [], 'pags': [], 'total': 0, 'sub': [], 'cli': {'nome': '', 'tel': '', 'cpf': ''}, 'os': '', 'data': 0, 'dona': '', 'nf': False, 'eventos': []}
    for o, d in (('OSVOL00001', {'os': 'OSVOL00001', 'teste': True, 'total': 101}), ('OSHM0001', {'v': 'B', 'total': 100}), ('OSHB01', {'os': 'OSHB01', 'pags': [{'meio': 'Dinheiro', 'valor': 9.9}], 'total': 9.9})): poe(o, dict(BASE_, **dict(d, os=o)), '2025-01-01T00:00:00.000+00:00'); REG[o]['dados'] = d  # registros incompletos, como os do banco de homologação
    AB = {o for o, x in REG.items() if x['c']['aberta']}; CORTE = None
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--js-flags=--expose-gc', '--enable-precise-memory-info'])
    if API: exec(open(os.path.join(RAIZ, 'testes', 'volume', 'mede_telas.py'), encoding='utf-8').read()); sys.exit(1 if falhas else 0)
    p, er = novo(nav); p.goto(base + 'index.html'); carregou(p); entra(p); p.wait_for_timeout(500); CORTE = p.evaluate("NaveNuvem.corteOS()")
    tem = set(p.evaluate("S.regs.map(r=>r.os)")); ok(AB <= tem, 'aparelho novo recebe TODAS as %d OS em aberto, inclusive as de 400 dias (%d OS no aparelho, %d no banco)' % (len(AB), len(tem), len(REG)))
    ok('OSJU9002' not in tem and len(tem) < len(REG), 'concluída antiga não ocupa o aparelho')
    for i, nome in enumerate(('na loja', 'no laboratório', 'pronta para arrumar')):
        alvo = sum(1 for x in REG.values() if x['c']['fase'] == i); aba(p, i); n = conta(p, i); vistos = 0
        while p.query_selector('#osMaisB'): p.evaluate("document.getElementById('osMaisB').click()"); p.wait_for_timeout(120)
        vistos = p.evaluate("document.querySelectorAll('#oslist [data-os]').length"); ok(n == vistos == alvo, 'aba %s: contagem %d, na lista %d, no banco %d' % (nome, n, vistos, alvo))
    aba(p, 1); ok(p.evaluate("document.querySelector('#oslist [data-os]').dataset.os") == 'OSJU9000', 'parada há 400 dias no laboratório é a primeira da aba'); foto(p, 'app-laboratorio')
    aba(p, 4); alvo = sum(1 for x in REG.values() if x['c']['fase'] == 3); p.wait_for_timeout(600); ok(conta(p, 4) == alvo, 'Entregue conta aparelho + banco: %d de %d' % (conta(p, 4), alvo)); p.evaluate("document.getElementById('osMaisB').scrollIntoView({block:'center'})"); foto(p, 'app-entregues-mostrar-mais')
    for _ in range(60):
        if not p.query_selector('#osMaisB'): break
        p.evaluate("document.getElementById('osMaisB').click()"); p.wait_for_timeout(250)
    L = p.evaluate("[...document.querySelectorAll('#oslist [data-os]')].map(b=>b.dataset.os)"); ok(len(L) == len(set(L)) == alvo, 'Mostrar mais vai até a última, sem repetir (%d)' % len(L))
    # a tela da OS completa campos que a OS fictícia não tem (como já fazia): grava completa antes, para medir só a abertura
    d = REG['OSJU9002']['dados']; REG['OSJU9002']['dados'] = p.evaluate("d=>{sinc(d);return d}", d)
    # fotos sob demanda
    baixou = lambda: [x[2] for x in PED if x[1].endswith('/os_fotos')]
    ok(not baixou() and not p.evaluate("JSON.stringify(S.regs).includes('data:image')") and p.evaluate("FOTOS.size") == 0, 'sincronizar e navegar nas listas não baixa nenhuma foto')
    FO = REG['OSJU9000']['dados']; p.evaluate("abrirOS('OSJU9000')"); ok('Carregando foto' in p.inner_text('#osd'), 'ao abrir a OS: aviso “Carregando foto…”'); p.wait_for_timeout(1500)
    ok(sorted(x[0] for x in FTE(p)) == sorted(map(len, FO['fotos'] + FO['recFotos'])) and all(x[1] for x in FTE(p)) and len(baixou()) == 1 and len(baixou()[0]['p_refs']) == 2, 'abrir a OS baixa só as 2 fotos dela, inteiras, num pedido só'); p.evaluate("document.querySelector('#osd .fotos').scrollIntoView()"); foto(p, 'app-os-com-fotos')
    v0 = REG['OSJU9000']['versao']; p.evaluate("(()=>{const r=S.regs.find(r=>r.os==='OSJU9000');ev2(r,'teste de edição');grava();})()"); p.wait_for_timeout(1500); env = [x[2] for x in PED if x[0] == 'POST' and x[1].endswith('/registros') and x[2]['os'] == 'OSJU9000']
    ok(REG['OSJU9000']['versao'] == v0 + 1 and REG['OSJU9000']['dados']['fotos'] == FO['fotos'] and REG['OSJU9000']['dados']['recFotos'] == FO['recFotos'] and len(json.dumps(env[-1])) < 20000, 'editar a OS não sobe as fotos de novo (%d KB) e o banco continua com elas' % (len(json.dumps(env[-1])) // 1024))
    NF = fotof(RF, 'rosto'); p.evaluate("u=>{const r=S.regs.find(r=>r.os==='OSJU9000');r.fotos.push(u);grava();}", NF); p.wait_for_timeout(1800); ok(REG['OSJU9000']['dados']['fotos'] == FO['fotos'] + [NF], 'foto nova sobe inteira, as antigas ficam')
    p.evaluate("NaveNuvem.sincronizar()"); p.wait_for_timeout(800); aba(p, 1); p.evaluate("fotosSolta()"); ok(p.evaluate("[FOTOS.size,JSON.stringify(S.regs).includes('data:image')]") == [0, False], 'saindo da OS, as fotos saem da memória'); n0 = len(baixou()); v1 = REG['OSJU9000']['versao']
    p.evaluate("grava();abrirOS('OSJU9000')"); p.wait_for_timeout(1000); ok(len(baixou()) == n0 and len(FTE(p)) == 3 and all(x[1] for x in FTE(p)) and REG['OSJU9000']['versao'] == v1, 'abrir de novo usa a cópia do aparelho, sem baixar e sem regravar')
    T['rede'] = False; aba(p, 4); p.evaluate("abrirOS('OSJU9001')"); p.wait_for_timeout(1500); ok('Foto não carregou' in p.inner_text('#osd') and 'ANTIGA A RECEBER' in p.inner_text('#osd'), 'sem internet: a OS abre e avisa que a foto não carregou'); foto(p, 'app-foto-sem-internet')
    p.evaluate("(()=>{const r=S.regs.find(r=>r.os==='OSJU9001');ev2(r,'editada sem internet');grava();})()"); T['rede'] = True; p.evaluate("NaveNuvem.sincronizar()"); p.wait_for_timeout(2500); d = REG['OSJU9001']['dados']; ok('editada sem internet' in json.dumps(d, ensure_ascii=False) and d['fotos'][0].startswith('data:image') and d['recFotos'][0].startswith('data:image'), 'OS editada sem internet e sem ter aberto a foto: sobe depois e a foto continua no banco')
    p.click('#osd [data-ftx]'); p.wait_for_timeout(1500); ok(len(FTE(p)) == 2, 'voltou a internet: tocar na foto carrega'); aba(p, 4)
    p.fill('#osq', 'antiga concluida'); p.wait_for_timeout(1300); ok(p.evaluate("[...document.querySelectorAll('#oslist [data-os]')].map(b=>b.dataset.os)") == ['OSJU9002'], 'a busca acha a concluída antiga, que está só no banco'); foto(p, 'app-busca-antiga')
    p.click('#oslist [data-os="OSJU9002"]'); p.wait_for_timeout(1200); ok(p.evaluate("[S.osAberta,(S.regs.find(r=>r.os==='OSJU9002')||{}).fotos?.length,NaveNuvem._S.versoes.OSJU9002]") == ['OSJU9002', 1, 1] and 'ANTIGA CONCLUIDA' in p.inner_text('#osd'), 'abre completa, com foto e versão %s' % p.evaluate("[S.osAberta,(S.regs.find(r=>r.os==='OSJU9002')||{}).fotos?.length,NaveNuvem._S.versoes.OSJU9002]")); foto(p, 'app-os-antiga-aberta')
    ok(REG['OSJU9002']['versao'] == 1, 'só abrir não regrava a OS'); p.evaluate("(()=>{const r=S.regs.find(r=>r.os==='OSJU9002');r.fichas[0].ass=[{n:1,t:Date.now(),tEnt:null}];r.fichas[0].st=0;r.fichas[0].tEnt=null;sinc(r);grava();})()"); p.wait_for_timeout(1500)
    ok(REG['OSJU9002']['versao'] == 2 and REG['OSJU9002']['c']['aberta'] and len(REG['OSJU9002']['dados']['fotos']) == 1 and not p.evaluate("NaveNuvem.recusados().length"), 'reaberta em assistência: gravada sem conflito, sem perder a foto, volta a ser pendência')
    p.evaluate("$('osq').value=''"); poe('OSJU9002', dict(REG['OSJU9002']['dados'], fichas=[dict(REG['OSJU9002']['dados']['fichas'][0], st=3, tEnt=AG, ass=[])], etapa=4)); p.evaluate("NaveNuvem.sincronizar()"); p.wait_for_timeout(1200); ok(p.evaluate("(S.regs.find(r=>r.os==='OSJU9002')||{}).etapa") == 4, 'mudança feita em outro aparelho numa OS antiga chega a este')
    ok(not er and {'OSVOL00001', 'OSHM0001'} <= tem, 'registro incompleto não derruba as telas'); vel = next(o for o, x in REG.items() if not x['c']['aberta'] and x['c']['fase'] == 3 and x['dados'].get('data', 9e15) < CORTE and o not in tem and x['dados']['sub'] and o != 'OSJU9002'); p.evaluate("c=>processaQR('NAVE:'+c)", REG[vel]['dados']['sub'][0]); p.wait_for_timeout(1500); ok(vel in p.inner_text('#sheet') and 'não encontrada' not in p.inner_text('#sheet'), 'QR de óculos antigo encontra a OS no banco'); p.evaluate("fechaSheet()")
    cn = next(x for o, x in REG.items() if not x['c']['aberta'] and x['c']['fase'] == 3 and x['dados'].get('data', 9e15) < CORTE and o not in tem and o != vel); p.evaluate("abrirPasta('cli')") if p.evaluate("!!document.querySelector('.tabbar [data-tab=cli]')") else p.evaluate("document.querySelector('.tabbar [data-tab^=cl]').click()"); p.fill('#cliq', cn['dados']['cli']['nome']); p.wait_for_timeout(1500); ok(cn['dados']['cli']['nome'] in p.inner_text('#clilist'), 'cliente só com compra antiga aparece na busca de clientes')
    p.evaluate("([n,t])=>[...document.querySelectorAll('#clilist [data-ck]')].find(b=>b.dataset.ck===norm(n)+'|'+t).click()", [cn['dados']['cli']['nome'], cn['dados']['cli']['tel']]); p.wait_for_timeout(900); ok(cn['os'] in p.inner_text('#clid'), 'ficha do cliente mostra a compra antiga: ' + p.inner_text('#clid')[:150])
    ok(p.evaluate("(()=>{campeaMesPassado();return 1})()") and (p.wait_for_timeout(700) or True) and any(x[1].endswith('os_vendido') for x in PED), 'troféu do mês passado soma no banco')
    T['rede'] = False; p.evaluate("NaveNuvem.sincronizar()"); p.wait_for_timeout(500); aba(p, 1); ok(conta(p, 1) == sum(1 for x in REG.values() if x['c']['fase'] == 1), 'sem internet: as em aberto continuam todas na tela'); p.evaluate("$('osq').value='antiga'"); aba(p, 4); p.wait_for_timeout(700); ok('Sem conexão' in p.inner_text('#oslist'), 'sem internet: avisa que as antigas podem estar incompletas'); T['rede'] = True
    p.evaluate("$('osq').value=''"); p.reload(); carregou(p); p.wait_for_timeout(1500); ok(AB - {'OSJU9002'} <= set(p.evaluate("S.regs.map(r=>r.os)")), 'fechar e abrir o app: todas as em aberto continuam'); ok(not er, 'app sem erro %s' % er[:3]); p.context.close()
    T['velho'] = True; v, ev = novo(nav); v.goto(base + 'index.html'); v.wait_for_function('n=>S.regs.length===n', arg=len(REG), timeout=200000, polling=500); ok(set(v.evaluate("S.regs.map(r=>r.os)")) == set(REG), 'banco ainda sem a mudança: o app baixa tudo, como antes'); entra(v); aba(v, 4); ok(conta(v, 4) == sum(1 for x in REG.values() if x['c']['fase'] == 3) and not ev, 'e conta certo %s' % ev[:2]); v.context.close(); T['velho'] = False
    g, eg = novo(nav, 1280); g.goto(base + 'gestao/index.html'); g.wait_for_selector('#gesGate', timeout=15000); g.click('#gPai'); [g.click('#gesGate [data-k="%s"]' % x) for x in '2580']; g.wait_for_timeout(2500)
    vai = lambda h: (g.evaluate("h=>GESFX.abre(h)", h[4:]), g.wait_for_timeout(2200)); vai('#fx-os'); tx = g.inner_text('#fxM'); n3 = sum(1 for x in REG.values() if x['c']['fase'] == 3)
    ok('No laboratório · %d' % sum(1 for x in REG.values() if x['c']['fase'] == 1) in tx and 'Entregues · %s' % format(n3, ',').replace(',', '.') in tx and 'Mostrar mais' in tx, 'Gestão › OS: contagens de todas as OS e botão Mostrar mais'); foto(g, 'gestao-os')
    g.click('#osMais'); g.wait_for_timeout(900); ok(g.evaluate("document.querySelectorAll('#osL [data-osx]').length") == 100, 'Gestão › OS: segunda página soma à primeira'); g.click('[data-osf="pend"]'); g.wait_for_timeout(900); ok('ANTIGA A RECEBER' in g.inner_text('#osL') or g.query_selector('#osMais'), 'Gestão › OS: entregue sem pagar aparece em “Entregues com pendência”')
    g.click('[data-osf="todas"]'); g.wait_for_timeout(500); g.fill('#osQ', 'antiga no lab'); g.wait_for_timeout(1200); ok(g.evaluate("document.querySelectorAll('#osL [data-osx]').length") == 1 and g.evaluate("document.activeElement.id") == 'osQ', 'Gestão › OS: pesquisa acha a de 400 dias sem perder o cursor'); g.click('#osL [data-osx]'); ok('Venda concluída' in g.inner_text('#osL'), 'Gestão › OS: tocar abre o histórico'); foto(g, 'gestao-os-busca')
    vai('#fx-inicio'); g.wait_for_timeout(2500); tx = g.inner_text('#fxM'); ok('Vendas paradas' in tx and 'Ana, sem' in tx and 'OSJU0003' in tx and 'OS atrasada no laboratório' in tx, 'Gestão › Início: avisos vêm da conta do banco'); foto(g, 'gestao-inicio')
    vai('#fx-notas'); tx = g.inner_text('#fxM'); ok('25%' in tx and '10 de 40' in tx and 'emitida nº 77' in tx and '5.000' in tx, 'Gestão › Notas: indicadores de todas as notas'); foto(g, 'gestao-notas'); vai('#fx-fluxo'); vai('#fx-mexeu'); ok('Nada registrado' in g.inner_text('#fxM'), 'Gestão › Fluxo e Quem mexeu abrem: ' + g.inner_text('#fxM')[:120])
    ok(not eg, 'Gestão sem erro %s' % eg[:3]); nav.close()
print('\n%s' % ('TUDO CERTO' if not falhas else '%d FALHA(S)' % falhas)); sys.exit(1 if falhas else 0)
