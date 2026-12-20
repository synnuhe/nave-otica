"""Auditoria 20/12/2026 — teste de carga das páginas geradas (regra do CLAUDE.md, passo 2).
Abre o app e a Gestão num Chrome sem cabeça, SEM acesso ao banco real (todo pedido ao Supabase é bloqueado),
e confere: zero pageerror e as funções principais existindo. Rodar: python3 testes/carga_paginas.py"""
import http.server, threading, functools, os, sys, time
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://localhost:%d/' % srv.server_address[1]
falhas = 0
def bloqueia(route):
    u = route.request.url
    if u.startswith(base) or u.startswith('data:') or u.startswith('blob:'): return route.continue_()
    return route.abort()  # nada sai para a internet nem para o banco real
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    for pagina, funcoes in (('index.html', ['TODOS', 'iniciaSess', 'entrou']), ('gestao/index.html', ['GESFX'])):
        ctx = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block'); ctx.route('**/*', bloqueia)
        pg = ctx.new_page(); erros = []
        pg.on('pageerror', lambda e, erros=erros: erros.append(str(e)))
        t0 = time.time(); pg.goto(base + pagina, wait_until='load', timeout=60000); pg.wait_for_timeout(2500); dt = time.time() - t0
        faltam = [f for f in funcoes if not pg.evaluate('typeof ' + f + " !== 'undefined'")]
        mem = pg.evaluate('performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : -1')
        print('%-20s carga %.1fs · heap %s MB · pageerror %d · faltando %s' % (pagina, dt, mem, len(erros), faltam or '-'))
        for e in erros[:5]: print('   pageerror:', e[:300])
        if erros or faltam: falhas += 1
        pg.screenshot(path=os.path.join(RAIZ, 'testes', 'captura-' + pagina.replace('/', '-') + '.png'))
        ctx.close()
    nav.close()
srv.shutdown()
print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
