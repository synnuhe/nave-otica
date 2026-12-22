"""Venda cancelada (22/12/2026): a OS nasce ao abrir a venda; se não for concluída vira "venda cancelada", guardada e sem contar como venda.
Também fotografa a venda no computador (1440 x 900). Servidor SIMULADO, dados fictícios. Rodar: python3 testes/venda_cancelada.py"""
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
CAT = [{'ref': a, 'descricao': b, 'preco': c, 'un': d, 'grupo': 'Acessórios'} for a, b, c, d in [
    ('15', 'Estojo Injetado Sortido', 2.5, 'UN'), ('138', 'Sacola', 3.5, 'PC'), ('46', 'Estojo Receituario/solar Ziper', 5.5, 'UN'), ('76', 'Cordao Corrente 0015', 12.9, 'UN'),
    ('05', 'Limpa Lentes', 5, 'UN'), ('FLANMIC', 'Flanela Microfibra C/100', 49.9, 'PT'), ('FLAPOL', 'Flanela Poliester C/100', 24.9, 'KIT'), ('03', 'Topper Silicone', 6, 'UN'),
    ('475', 'Estojo Saquinho Courino', 1.8, 'PC'), ('119', 'Estojo Receituario Courino', 3, 'PC'), ('31', 'Kit Limpa Lentes', 6.9, 'UN'), ('09', 'Plaqueta C/50 Pares', 25, 'PAR'),
    ('02', 'Cordão Nylon/tecido', 4.5, 'DZ'), ('80', 'Estojo Tnt', 0.5, 'UN'), ('1380', 'Item parecido', 1, 'UN')]]
PINS = {'1470': ('juliana', 'funcionaria'), '2580': ('pai', 'gerencia')}
SRV = {'nota': None, 'mudou': None, 'pag': 0}; PED = []; SEQ = [6]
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
    if cam == '/rest/v1/rpc/ss_acessorios': return r(CAT)
    if cam == '/rest/v1/rpc/proxima_os': SEQ[0] += 1; return r(SEQ[0])
    if cam == '/rest/v1/nave_config': return r([{'valor': {'ativo': True, 'ambiente': 'homologacao', 'serie': 3}}])
    if cam.startswith('/rest/v1/rpc/ges_'): return r({})
    if cam.startswith('/rest/v1/rpc/'): return r(None)
    return r([]) if q.method == 'GET' else r(None, 201)
def novo(nav, w=1440, h=900):
    c = nav.new_context(viewport={'width': w, 'height': h}, service_workers='block', accept_downloads=True); c.route('**/*', rota)
    c.add_init_script("localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));")
    p = c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x))); return p, e
def foto(p, n, alvo=None):
    if CAP: (p.query_selector(alvo) if alvo else p).screenshot(path=os.path.join(CAP, n + '.png'))
def entra(pg):
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500); pg.evaluate("abreEntrada()"); pg.click('#enBt'); pg.keyboard.type('1470'); pg.wait_for_timeout(1200)
def nova(pg):
    pg.evaluate("show('fila');novaVenda(S.sess)"); pg.wait_for_timeout(600); return pg.evaluate("S.os")
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg, er = novo(nav); entra(pg); o1 = nova(pg)
    pg.fill('#nome', 'CLIENTE EXEMPLO'); pg.click('[data-cat="acessorios"]'); pg.wait_for_timeout(700); pg.evaluate("$('hint').classList.add('off')")
    foto(pg, 'pc-1-inicio'); pg.evaluate("ir('acessorios',false)"); pg.fill('#acQ', 'sacola'); pg.wait_for_timeout(900); foto(pg, 'pc-2-busca')
    pg.click('#acRes [data-acref="138"]'); pg.fill('[data-acq="0"]', '25'); pg.fill('#acQ', 'estojo'); pg.wait_for_timeout(150); pg.click('#acRes [data-acref="15"]'); pg.fill('[data-acq="1"]', '10'); pg.wait_for_timeout(300)
    ok('ir para o pagamento' in pg.inner_text('#sec-acessorios .segue'), 'botão claro para ir ao pagamento'); pg.evaluate("document.querySelector('#sec-acessorios').scrollIntoView({block:'center'})"); pg.wait_for_timeout(700); foto(pg, 'pc-3-escolhidos')
    pg.click('#sec-acessorios .segue'); pg.wait_for_timeout(1500); ok(pg.evaluate("$('sec-pagamento').getBoundingClientRect().top") < 400, 'o botão leva ao pagamento'); pg.click('[data-pg="Pix"]'); pg.click('#pgAdd'); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#fim').scrollIntoView({block:'center'})"); pg.wait_for_timeout(700); foto(pg, 'pc-4-pagamento')
    ok(pg.inner_text('#fim') == 'Concluir venda' and pg.evaluate("S.regs.filter(r=>!r.ex).length") == 0, 'antes de concluir não existe venda registrada'); pg.evaluate("confirmaDesistir()"); ok('Tem pagamento registrado' in pg.inner_text('#sheet'), 'com dinheiro registrado não deixa desistir'); pg.evaluate("fechaSheet()")
    pg.click('#fim'); pg.wait_for_timeout(1200); pg.evaluate("document.querySelector('#feito').scrollIntoView({block:'center'})"); pg.wait_for_timeout(700); foto(pg, 'pc-5-final'); ok(pg.evaluate("[S.regs[0].os,!!S.regs[0].cancelada]") == [o1, False], 'concluída: a OS fica valendo')
    # desistência
    o2 = nova(pg); ok(o2 != o1, 'cada venda com o seu número (%s, %s)' % (o1, o2)); pg.fill('#nome', 'OUTRO EXEMPLO'); pg.click('[data-cat="armacoes"]'); pg.click('[data-arm="3"][data-amodo="loja"]'); pg.click('[data-arm="3"][data-dot="preta"]'); pg.wait_for_timeout(300)
    pg.evaluate("confirmaDesistir()"); pg.click('text=Sim, desistir'); pg.wait_for_timeout(700); r = pg.evaluate("JSON.parse(JSON.stringify(S.regs.find(r=>r.os==='%s')||{}))" % o2)
    ok(r.get('cancelada') and r['total'] == 159.9 and r['cli']['nome'] == 'OUTRO EXEMPLO' and r['dona'] == 'juliana' and 'cliente não quis' in r['semPagMotivo'], 'desistiu: guardada como cancelada, com cliente, item, valor e motivo')
    # lente com sub-OS, parada 7 dias
    o3 = nova(pg); pg.fill('#nome', 'TERCEIRO EXEMPLO'); pg.click('[data-cat="grau"]'); pg.wait_for_timeout(300); pg.evaluate("(()=>{const l=LENTES.find(o=>o.fab==='HO'&&o.preco>500);S.lens[0].sel=l;S.lens[0].q='HO ';render();})()"); pg.wait_for_timeout(300)
    sub = pg.evaluate("planoCodigos().atual"); ok(sub == [o3 + 'HO1'], 'sub-OS nasce no meio da venda: ' + str(sub)); pg.evaluate("show('fila')"); ok(pg.evaluate("expiraVendas()") == 0 and pg.evaluate("S.os") == o3, 'venda recente não é cancelada')
    pg.evaluate("S.toque=Date.now()-8*864e5"); n = pg.evaluate("expiraVendas()"); r = pg.evaluate("JSON.parse(JSON.stringify(S.regs.find(r=>r.os==='%s')||{}))" % o3)
    ok(n == 1 and r.get('canceladaAuto') and r['sub'] == sub and pg.evaluate("S.os") is None and pg.evaluate("S.tela") == 'fila' and pg.evaluate("S.sess[0]") == 'juliana', '7 dias parada: cancelada sozinha, com a sub-OS guardada')
    o4 = nova(pg); pg.fill('#nome', 'PAGOU SINAL'); pg.click('[data-cat="acessorios"]'); pg.wait_for_timeout(300); pg.fill('#acQ', '138'); pg.press('#acQ', 'Enter'); pg.click('[data-pg="Dinheiro"]'); pg.click('#pgAdd'); pg.evaluate("show('fila');S.toque=Date.now()-99*864e5"); ok(pg.evaluate("expiraVendas()") == 0 and (pg.evaluate("S.os") == o4 or pg.evaluate("!!S.salvas['%s']" % o4)), 'venda com dinheiro registrado nunca é cancelada sozinha')
    pg.evaluate("S.salvas={};S.os=null"); pg.evaluate("S.aba='os';S.osEtapa=9;show('os');renderOS()"); pg.wait_for_timeout(500)
    ok(pg.locator('#oslist [data-os]').count() == 2 and pg.evaluate("pendencias().enviar") == 0, 'aba "Vendas canceladas" mostra as duas e elas não entram nas pendências'); foto(pg, 'pc-6-canceladas')
    ok(pg.evaluate("S.regs.filter(r=>!r.ex&&!r.semPag).reduce((t,r)=>t+r.total,0)") == 112.5, 'só a venda concluída soma no faturamento')
    pg.evaluate("abrirOS('%s')" % o3); pg.wait_for_timeout(500); foto(pg, 'pc-7-cancelada-aberta'); t = pg.inner_text('#osd'); ok('venda cancelada' in t and o3 + 'HO1' in t and 'TERCEIRO' in t, 'cancelada abre com tudo o que tinha')
    pg.click('#cxRetoma'); pg.wait_for_timeout(500)
    if pg.is_visible('#sheet'): print('     pede:', pg.inner_text('#shTit')); pg.click('#sheet >> text=Juliana') if pg.locator('#sheet >> text=Juliana').count() and not pg.is_visible('#shKp') else None; pg.wait_for_timeout(300); pg.keyboard.type('1470') if pg.is_visible('#shKp') else None; pg.wait_for_timeout(1300)
    x = pg.evaluate("[S.os,val('nome'),!!S.lens[0].sel,S.regs.find(r=>r.os==='%s').retomada]" % o3); ok(x[0] != o3 and x[0].startswith('OSJU') and x[1:] == ['TERCEIRO EXEMPLO', True, x[0]], 'cliente voltou: venda nova já preenchida (%s) e a antiga continua guardada' % x[0])
    ok(len([1 for m, c, b in PED if c == '/rest/v1/registros' and m == 'POST' and 'cancelada' in json.dumps(b)]) >= 1 or any('cancelada' in json.dumps(b) for m, c, b in PED), 'cancelada vai para o banco')
    ok(not er, 'zero pageerror ' + str(er)); nav.close()
srv.shutdown(); print('TUDO OK' if not falhas else '%d falha(s)' % falhas); sys.exit(1 if falhas else 0)
