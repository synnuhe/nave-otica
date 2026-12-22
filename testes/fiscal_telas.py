"""Homologação fiscal 22/12/2026 — telas do app e da Gestão com o servidor SIMULADO (nada sai para a internet). Dados fictícios.
OS mostra a situação real do cupom (FIS-056), aviso de venda alterada (FIS-057), ZIP de XML do mês (FIS-034).
Rodar: python3 testes/fiscal_telas.py"""
import http.server, threading, functools, os, sys, json, re, io, zipfile
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://localhost:%d/' % srv.server_address[1]; falhas = 0; CAP = os.environ.get('CAPTURAS')
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
PINS = {'1470': ('juliana', 'funcionaria'), '2580': ('pai', 'gerencia')}
SRV = {'nota': None, 'mudou': None, 'pag': 0}; PED = []
def nota(st, n=7): return {'ref': 'x', 'os': 'X', 'status': st, 'numero': n, 'serie': 3, 'ambiente': 'homologacao', 'valor': 100, 'criado_em': '2026-12-22T15:00:00Z', 'chave': 'NFe' + '4' * 44, 'payload': {'items': [], 'formas_pagamento': []}, 'resposta': {}}
def rota(route):
    q = route.request; u = q.url
    if u.startswith(base) or u.startswith('blob:') or u.startswith('data:'): return route.continue_()
    if 'supabase.co' not in u: return route.abort()
    r = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers={'access-control-allow-origin': '*'})
    if q.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
    cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; b = json.loads(q.post_data or '{}') if q.method == 'POST' else {}
    PED.append((q.method, cam, b))
    if cam == '/functions/v1/nfe':
        if b['acao'] == 'status': return r({'ativo': True, 'ambiente': 'homologacao', 'nota': SRV['nota'], 'venda_mudou': SRV['mudou']})
        if b['acao'] == 'xml_mes':
            if q.headers.get('x-nave-sessao') != 'tk-pai': return r({'erro': 'gerencia', 'msg': 'Só a gerência baixa os XML do mês.'}, 403)
            if not b.get('apos'): return r({'ambiente': 'homologacao', 'notas': [{'numero': 1, 'os': 'A', 'chave': 'NFe1111', 'xml': '<a>ção</a>', 'xml_cancelamento': '<c/>'}], 'faltando': [], 'proximo': 100})
            return r({'ambiente': 'homologacao', 'notas': [{'numero': 2, 'os': 'B', 'chave': 'NFe2222', 'xml': '<b/>', 'xml_cancelamento': None}], 'faltando': [{'numero': 3, 'os': 'C', 'falta': 'nota'}], 'proximo': None})
        return r({'ok': True, 'processadas': 0})
    if cam in ('/rest/v1/rpc/pin_entrar', '/rest/v1/rpc/pin_conferir'):
        p = PINS.get(b.get('p_pin')); return r({'ok': True, 'token': 'tk-' + p[0], 'quem': p[0], 'perfil': p[1], 'expira_em': '2099-01-01T00:00:00Z'} if p else {'erro': 'pin'})
    if cam == '/rest/v1/rpc/sessao_quem': return r(q.headers.get('x-nave-sessao', '').replace('tk-', '') or None)
    if cam == '/rest/v1/rpc/proxima_os': return r(7)
    if cam == '/rest/v1/nave_config': return r([{'valor': {'ativo': True, 'ambiente': 'homologacao', 'serie': 3}}])
    if cam.startswith('/rest/v1/rpc/ges_'): return r({})
    if cam.startswith('/rest/v1/rpc/'): return r(None)
    return r([]) if q.method == 'GET' else r(None, 201)
def novo(nav):
    c = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block', accept_downloads=True); c.route('**/*', rota)
    c.add_init_script("localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));")
    p = c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x))); return p, e
def foto(p, n, alvo=None):
    if CAP: (p.query_selector(alvo) if alvo else p).screenshot(path=os.path.join(CAP, n + '.png'))
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg, er = novo(nav); pg.goto(base + 'index.html'); pg.wait_for_timeout(1500)
    pg.evaluate("abreEntrada()"); pg.click('#enBt')
    for d in '1470': pg.click('#enKp button[data-k="%s"]' % d)
    pg.wait_for_timeout(1500)
    osn = pg.evaluate("""() => { S.regs=[]; seedExemplo(); const r=S.regs[0]; r.ex=false; r.semPag=false; r.etapa=4; r.entregue=true; r.cli.nome='CLIENTE FICTICIO'; r.total=100;
      r.fiscal={v:1,total:100,itens:[{n:1,tipo:'armacao',desc:'Teste',qtd:1,vUnit:100,vBruto:100,vDesc:0,vLiq:100,cad:'loja',ncm:'90031100'}]}; r.cupom={numero:7,serie:3,amb:'homologacao'}; return r.os; }""")
    def abre():
        pg.evaluate("os => { CUPT[os]=0; abrirOS(os); }", osn); pg.wait_for_timeout(900)
        return pg.evaluate("() => { const b=document.getElementById('fCupom'), s=b.closest('.sec'); return [s.querySelector('.tag').textContent, b.textContent, s.querySelector('.tag').className]; }")
    abre()  # a própria tela da OS completa campos na 1ª abertura; compara a partir daí
    antes = pg.evaluate("os=>JSON.stringify(S.regs.find(r=>r.os===os))", osn)
    SRV['nota'] = nota('cancelado'); t = abre(); ok('cancelado' in t[0] and 'Emitir' in t[1], 'cupom cancelado pela Gestão: a OS mostra %s' % t); pg.evaluate("document.getElementById('fCupom').scrollIntoView({block:'center'})"); foto(pg, 'os-cupom-cancelado')
    SRV['nota'] = nota('autorizado', 9); t = abre(); ok('nº 9' in t[0] and 'cancelado' not in t[0] and 'Ver' in t[1], 'cupom emitido em outro lugar: a OS mostra %s' % t)
    SRV['nota'] = None; t = abre(); ok('emitir' in t[0], 'servidor sem nota: a OS mostra %s' % t)
    ok(pg.evaluate("os=>JSON.stringify(S.regs.find(r=>r.os===os))", osn) == antes, 'conferir o cupom não altera a OS (sem risco de conflito de versão)')
    n = len([x for x in PED if x[1] == '/functions/v1/nfe' and x[2]['acao'] == 'status']); pg.evaluate("os=>{abrirOS(os);abrirOS(os);}", osn); pg.wait_for_timeout(400)
    ok(len([x for x in PED if x[1] == '/functions/v1/nfe' and x[2]['acao'] == 'status']) == n, 'abrir a mesma OS de novo em menos de 1 min não repete a consulta')
    SRV['nota'] = nota('autorizado', 9); SRV['mudou'] = {'nota': 100, 'venda': 120}; pg.evaluate("os=>abrirCupom(S.regs.find(r=>r.os===os))", osn); pg.wait_for_selector('#cfM .ok')
    tx = pg.inner_text('#cfM'); ok('alterada depois deste cupom' in tx and '120,00' in tx, 'venda alterada depois da nota: aviso na tela do cupom'); foto(pg, 'aviso-venda-alterada')
    ok(not er, 'app sem pageerror %s' % er[:3])
    for pin, ger in (('2580', True), ('1470', False)):
        g, eg = novo(nav); g.goto(base + 'gestao/index.html'); g.wait_for_selector('#gesGate', timeout=15000)
        for sel in ("#gPai" if ger else "[data-eq=juliana]",):
            g.click(sel)
        for d in pin: g.click('#gesGate [data-k="%s"]' % d)
        g.wait_for_timeout(1500); g.evaluate("GESFX.abre('notas')"); g.wait_for_timeout(2000)
        if os.environ.get('DEP'): print(g.inner_text('body')[:600], eg)
        if ger:
            ok(g.query_selector('#nfXml') is not None, 'Gestão: gerência vê "XML do mês"')
            with g.expect_download() as dl: g.click('#nfXml')
            z = zipfile.ZipFile(dl.value.path()); ok(z.testzip() is None and sorted(z.namelist()) == ['1111-cancelamento.xml', '1111-nfe.xml', '2222-nfe.xml', 'FALTANDO.txt'] and z.read('1111-nfe.xml').decode() == '<a>ção</a>', 'ZIP íntegro, com as 2 páginas, o cancelamento e a lista do que falta: %s' % z.namelist())
            ok(dl.value.suggested_filename.endswith('-TESTE.zip'), 'nome do arquivo avisa que é teste: ' + dl.value.suggested_filename); g.wait_for_timeout(300); ok('faltam 1' in g.inner_text('#nfXmlM'), 'tela avisa que falta XML: ' + g.inner_text('#nfXmlM')); foto(g, 'gestao-xml-do-mes')
        else: ok(g.query_selector('#nfXml') is None and g.query_selector('#gesGate') is None, 'Gestão: funcionária não vê "XML do mês"')
        ok(not eg, 'Gestão sem pageerror %s' % eg[:3])
    nav.close()
srv.shutdown(); print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
