"""Auditoria 21/12/2026 — nome de cliente com código HTML/JS (dado fictício) não pode virar código na tela.
Um nome assim podia ser digitado, importado ou chegar do WhatsApp e rodar no aparelho da gerência (onde fica a sessão).
Rodar: python3 testes/xss_nomes.py"""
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
MAL = '<img src=x onerror="window.__xss=(window.__xss||0)+1">Cliente Teste'
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block')
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    pg = ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500)
    alvo = pg.evaluate("""m => { S.regs=[]; seedExemplo(); const r=S.regs.find(x=>x.fichas&&x.fichas.length&&x.etapa<4)||S.regs[0];
      r.cli.nome=m; (r.fichas||[]).forEach(f=>f.cliente=m); S.sess=EQUIPE[0]; S.pessoa=EQUIPE[0]; return r.os; }""", MAL)
    telas = []
    for nome, js in (('lista de OS', 'show("os"); renderOS();'), ('detalhe da OS', 'abrirOS(%s);' % json.dumps(alvo)),
                     ('clientes', 'try{show("cli");renderCli&&renderCli();}catch(e){}'), ('faltas', 'try{document.body.insertAdjacentHTML("beforeend", "<div id=tx>"+faltasOS(S.regs.find(r=>r.os===%s)).map(x=>x.sub).join()+"</div>")}catch(e){}' % json.dumps(alvo))):
        try: pg.evaluate(js); pg.wait_for_timeout(400); telas.append(nome)
        except Exception as e: print('   (tela %s não abriu: %s)' % (nome, str(e)[:80]))
    n = pg.evaluate('window.__xss||0')
    ok(n == 0, 'nome de cliente com código não executa em: %s (execuções: %d)' % (', '.join(telas), n))
    ok(pg.evaluate("document.body.innerHTML.includes('&lt;img src=x')"), 'o nome aparece como texto (escapado), não some')
    ok(not erros, 'sem pageerror %s' % erros[:3])
    nav.close()
srv.shutdown(); print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
