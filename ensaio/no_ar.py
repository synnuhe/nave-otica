"""ENSAIO: abre o app oficial como um visitante, sem login e sem gravar nada."""
import sys, socket, ssl, datetime
from playwright.sync_api import sync_playwright
U = 'https://app.navelitz.com.br/'; falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + str(m), flush=True); falhas += 0 if c else 1
with socket.create_connection(('app.navelitz.com.br', 443), 20) as s, ssl.create_default_context().wrap_socket(s, server_hostname='app.navelitz.com.br') as t:
    f = t.getpeercert(); v = datetime.datetime.strptime(f['notAfter'], '%b %d %H:%M:%S %Y %Z'); print('certificado:', f['issuer'][1], 'vence', v); ok((v - datetime.datetime.utcnow()).days > 14, 'certificado com folga')
with sync_playwright() as p:
    for nome in ('chromium', 'webkit'):
        b = getattr(p, nome).launch(); c = b.new_context(); g = c.new_page(); erros = []; g.on('pageerror', lambda e: erros.append(str(e)))
        for cam, teste in (('', "typeof TODOS!=='undefined' && typeof iniciaSess==='function' && typeof entrou==='function'"), ('gestao/', "typeof GESFX!=='undefined'"), ('gestao/painel/', 'document.body.innerText.length>20')):
            r = g.goto(U + cam, wait_until='load'); g.wait_for_timeout(5000); ok(r.status == 200 and g.evaluate(teste) and not erros, '%s /%s abre, funções presentes, erros de tela: %s' % (nome, cam, erros)); erros.clear()
        r = c.request.get('http://app.navelitz.com.br/', max_redirects=0); ok(r.status in (301, 308) and r.headers.get('location', '').startswith('https://'), '%s http vira https' % nome)
        if nome == 'chromium':
            g.goto(U); g.evaluate('navigator.serviceWorker.ready.then(()=>1)'); g.reload(); g.wait_for_timeout(4000); ok(g.evaluate('!!navigator.serviceWorker.controller'), 'guardador para uso sem internet ativo')
            c.set_offline(True); g.reload(); g.wait_for_timeout(3000); ok(g.evaluate("typeof TODOS!=='undefined' && document.body.innerText.includes('PIN')"), 'com a internet desligada, o app ainda abre')
        b.close()
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
