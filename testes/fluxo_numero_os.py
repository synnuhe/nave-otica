"""Auditoria 20/12/2026 — fluxo mexido: número da OS ao começar uma venda (dados fictícios, banco bloqueado).
Com número reservado: OS normal (ex.: OSJU0042). Sem reserva (sem internet): número provisório com a marca do aparelho."""
import http.server, threading, functools, os, sys, json
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://localhost:%d/' % srv.server_address[1]; falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block')
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    pg = ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500)
    pref = pg.evaluate('EQUIPE[0][3]')
    pg.evaluate("p => localStorage.setItem('nave-nuvem-reserva', JSON.stringify({[p]:[42]}))", pref)
    os1 = pg.evaluate('novaVenda(EQUIPE[0]); S.os')
    ok(os1 == 'OS%s0042' % pref, 'com reserva: %s' % os1)
    ok(pg.evaluate('novaVenda(EQUIPE[0]); S.os') == os1, 'venda vazia devolve o número para a próxima')
    pg.fill('#nome', 'CLIENTE EXEMPLO'); pg.wait_for_timeout(300)
    os2 = pg.evaluate('novaVenda(EQUIPE[0]); S.os')
    apar = pg.evaluate('NaveNuvem.status().aparelho')
    ok(os2 == 'OS%s0043-P%s' % (pref, apar[-3:].upper()), 'sem reserva: %s (aparelho %s)' % (os2, apar))
    # impacto do sufixo: leitura do QR da ficha (remove só "-A<n>" de assistência) — aparelho com final parecido com assistência
    pg.evaluate("localStorage.setItem('nave-nuvem-aparelho', JSON.stringify('ap-xxa12'))"); pg.reload(); pg.wait_for_timeout(1500)
    os3 = pg.evaluate('novaVenda(EQUIPE[0]); S.os')
    lido = pg.evaluate("c => String(c).trim().toUpperCase().replace(/^NAVE:/,'').replace(/-A\\d+$/,'')", os3)
    ok(lido == os3, 'QR da ficha de OS provisória (%s) é lido como a própria OS (%s), não como outra' % (os3, lido))
    lidoA = pg.evaluate("c => String(c).trim().toUpperCase().replace(/^NAVE:/,'').replace(/-A\\d+$/,'')", os3 + 'ZA-A1')
    ok(lidoA == os3 + 'ZA', 'assistência da ficha provisória continua sendo reconhecida (%s)' % lidoA)
    ok(bool(__import__('re').match(r'^[A-Z0-9-]{3,40}$', os3)), 'número provisório passa na validação da nota fiscal (%s)' % os3)
    ok(not erros, 'sem pageerror %s' % erros[:3])
    pg.screenshot(path=os.path.join(RAIZ, 'testes', 'captura-fluxo-numero-os.png'))
    nav.close()
srv.shutdown(); print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
