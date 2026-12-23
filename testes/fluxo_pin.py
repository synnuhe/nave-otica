"""Fase 2 da auditoria (21/12/2026) — fluxo do PIN nas telas reais do app e da Gestão, com o Supabase SIMULADO dentro do
navegador (nenhum pedido sai para a internet nem para o banco real). PINs e pessoas fictícios.
Cenários: banco novo (PIN no servidor), PIN errado/bloqueado, sem internet depois de entrar on-line, gerência sem internet,
banco antigo (modo de antes), Gestão com sessão de gerência. Rodar: python3 testes/fluxo_pin.py"""
import http.server, threading, functools, os, sys, json, hashlib, re
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://localhost:%d/' % srv.server_address[1]; falhas = 0
PINS = {'1470': ('juliana', 'funcionaria'), '2580': ('pai', 'gerencia'), '8520': ('glaucia', 'funcionaria')}
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1

class Banco:
    def __init__(s, v2=True): s.v2 = v2; s.pedidos = []; s.bloqueia = False
    def rota(s, route):
        req = route.request; u = req.url
        if u.startswith(base): return route.continue_()
        if 'supabase.co' not in u: return route.abort()
        h = req.headers; s.pedidos.append((req.method, u, {k: v for k, v in h.items() if k.startswith('x-nave')}))
        cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]
        def resp(obj, st=200): return route.fulfill(status=st, content_type='application/json', body=json.dumps(obj), headers={'access-control-allow-origin': '*'})
        if req.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
        if cam == '/rest/v1/rpc/pin_entrar':
            if not s.v2: return resp({'code': 'PGRST202', 'message': 'Could not find the function public.pin_entrar'}, 404)
            b = json.loads(req.post_data or '{}')
            if s.bloqueia: return resp({'erro': 'bloqueado', 'minutos': 15})
            p = PINS.get(b.get('p_pin'))
            if not p or (b.get('p_quem') and b['p_quem'] != p[0]): return resp({'erro': 'pin'})
            return resp({'ok': True, 'token': 'tk-' + p[0], 'quem': p[0], 'perfil': p[1], 'expira_em': '2099-01-01T00:00:00Z'})
        if cam == '/rest/v1/rpc/pin_conferir':
            if not s.v2: return resp({'code': 'PGRST202', 'message': 'Could not find the function'}, 404)
            b = json.loads(req.post_data or '{}'); p = PINS.get(b.get('p_pin'))
            return resp({'ok': True, 'quem': p[0], 'perfil': p[1]} if p and p[0] == b.get('p_quem') else {'erro': 'pin'})
        if cam == '/rest/v1/rpc/sessao_quem': return resp(h.get('x-nave-sessao', '').replace('tk-', '') or None)
        if cam == '/rest/v1/rpc/pin_sair': return resp(True)
        if cam == '/rest/v1/pessoas_pin':
            if s.v2: return resp({'code': '42501', 'message': 'permission denied for table pessoas_pin'}, 403)
            return resp([{'id': q, 'sal': 'ab', 'hash': hashlib.sha256(('ab:' + p).encode()).hexdigest()} for p, (q, _) in PINS.items()])
        if cam == '/rest/v1/rpc/proxima_os': return resp(7)
        if cam.startswith('/rest/v1/rpc/ges_'):
            if s.v2 and h.get('x-nave-sessao') != 'tk-pai': return resp({'code': '42501', 'message': 'so_gerencia'}, 403)
            return resp({})
        if cam.startswith('/rest/v1/rpc/'): return resp(None)
        if req.method == 'GET': return resp([])
        return resp(None, 201)

def novo(nav, banco, offline=False):
    ctx = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block'); ctx.route('**/*', banco.rota)
    ctx.add_init_script("localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));")
    pg = ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e))); return ctx, pg, erros

def digita(pg, pin):
    pg.evaluate("abreEntrada()"); pg.click('#enBt')
    for d in pin: pg.click('#enKp button[data-k="%s"]' % d)
    pg.wait_for_timeout(400)
    try: pg.wait_for_function("document.getElementById('enMsg').textContent !== 'Conferindo…'", timeout=8000)
    except Exception: pass
    pg.wait_for_timeout(300)

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # ---------------- banco novo
    B = Banco(v2=True); ctx, pg, erros = novo(nav, B)
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500)
    pg.evaluate("localStorage.setItem('nave_pinh', JSON.stringify({pai:['ab','resumo-antigo']})); PINH={pai:['ab','resumo-antigo']};")
    digita(pg, '0000'); ok('incorreto' in pg.inner_text('#enMsg').lower() and pg.evaluate('!S.sess'), 'banco novo: PIN errado recusado pelo servidor (%s)' % pg.inner_text('#enMsg'))
    digita(pg, '1470'); ok(pg.evaluate("S.sess&&S.sess[0]") == 'juliana', 'banco novo: PIN da Juliana → servidor diz quem é → entrou')
    ok(pg.evaluate("localStorage.getItem('nave_pinh')") is None and pg.evaluate("Object.keys(PINH).length") == 0, 'banco novo: resumos antigos dos PINs apagados do aparelho')
    off = json.loads(pg.evaluate("localStorage.getItem('nave-pin-off')") or '{}')
    ok(list(off) == ['juliana'] and len(off['juliana'][1]) == 2, 'só o verificador da própria funcionária fica no aparelho, e só 8 bits dele (PBKDF2)')
    pg.evaluate("NaveNuvem.sincronizar()"); pg.wait_for_timeout(800)
    ok(any(x[2].get('x-nave-sessao') == 'tk-juliana' for x in B.pedidos if '/rest/v1/registros' in x[1]), 'pedidos ao banco levam a sessão da Juliana')
    # colega confirma com o PIN dela (ex.: troca de almoço) no aparelho da Juliana: a sessão continua da Juliana
    pg.evaluate("window.__conf=null; pedirPin(pessoa('glaucia'),'Confirmar','Digite seu PIN',p=>{window.__conf=p[0];})")
    for d in '8520': pg.click('#shKp button[data-k="%s"]' % d)
    pg.wait_for_timeout(1000)
    ok(pg.evaluate('window.__conf') == 'glaucia' and pg.evaluate('NaveNuvem.sessaoPin().quem') == 'juliana' and any('/rpc/pin_conferir' in x[1] for x in B.pedidos),
       'colega confirma com o PIN dela e a sessão do aparelho continua da Juliana')
    pg.evaluate("sairSess()"); pg.wait_for_timeout(300)
    ok(pg.evaluate("!NaveNuvem.sessaoPin()") and any('/rpc/pin_sair' in x[1] for x in B.pedidos), 'Sair: avisa o servidor e apaga a sessão')
    B.bloqueia = True; digita(pg, '1470'); ok('bloqueado' in pg.inner_text('#enMsg'), 'bloqueio do servidor aparece para a funcionária (%s)' % pg.inner_text('#enMsg')); B.bloqueia = False
    # sem internet
    ctx.set_offline(True); pg.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})")
    digita(pg, '1470'); ok(pg.evaluate("S.sess&&S.sess[0]") == 'juliana', 'sem internet: Juliana entra (já tinha entrado on-line neste aparelho)')
    pg.evaluate("sairSess()"); digita(pg, '2580'); ok(pg.evaluate('!S.sess') and 'gerência' in pg.inner_text('#enMsg'), 'sem internet: PIN da gerência NÃO entra (%s)' % pg.inner_text('#enMsg'))
    # força bruta no aparelho sem internet: 5 erros travam a entrada sem internet (sem achar 0000..; usa PINs cujo verificador não bate)
    errados = pg.evaluate("""async()=>{const L=[];for(let i=0;i<200&&L.length<6;i++){const p=String(i).padStart(4,'0');let bate=false;for(const q in PINOFF){const h=PINOFF[q];if((await pinDeriva(q,p,h[0])).slice(0,h[1].length)===h[1])bate=true;}if(!bate)L.push(p);}return L;}""")
    pg.evaluate("sairSess(); localStorage.removeItem('nave-pin-off-erros')")
    digita(pg, errados[5]); ok(pg.evaluate('!S.sess'), 'sem internet: PIN que não confere não entra (cerca de 1 em 256 por pessoa guardada passaria: só operações comuns)')
    pg.evaluate("localStorage.removeItem('nave-pin-off-erros')")
    for p_ in errados[:5] + errados[:3]:   # (se o navegador de teste perder uma digitação, repete até contar 5 erros)
        if (json.loads(pg.evaluate("localStorage.getItem('nave-pin-off-erros')") or '{}').get('n') or 0) >= 5: break
        digita(pg, p_)
    if os.environ.get('DEPURA'): print('   antes:', pg.evaluate("localStorage.getItem('nave-pin-off-erros')"), pg.evaluate('S.sess&&S.sess[0]'), pg.evaluate('pinOffTravado()'), pg.evaluate('Date.now()'))
    digita(pg, '1470')
    if os.environ.get('DEPURA'): print('   depois:', pg.evaluate("localStorage.getItem('nave-pin-off-erros')"), pg.evaluate('S.sess&&S.sess[0]'), repr(pg.inner_text('#enMsg')))
    ok(pg.evaluate('!S.sess') and 'aguarde 15 minutos' in pg.inner_text('#enMsg'), 'sem internet: 5 erros travam a entrada sem internet por 15 min, até com o PIN certo (%s)' % pg.inner_text('#enMsg'))
    pg.evaluate("localStorage.removeItem('nave-pin-off-erros')")
    ctx.set_offline(False); pg.evaluate("Object.defineProperty(navigator,'onLine',{get:()=>true,configurable:true})")
    digita(pg, '2580'); ok(pg.evaluate("S.sess&&S.sess[0]") == 'pai' and pg.evaluate("NaveNuvem.sessaoPin().perfil") == 'gerencia', 'on-line: Synnuhê entra com sessão de gerência')
    off = json.loads(pg.evaluate("localStorage.getItem('nave-pin-off')") or '{}'); ok('pai' not in off, 'o PIN da gerência nunca fica guardado no aparelho')
    pg.evaluate("GER_TOQUE = Date.now() - 16*60e3"); pg.wait_for_timeout(31000)
    ok(pg.evaluate('!S.sess') and pg.evaluate('!NaveNuvem.sessaoPin()'), 'gerência parada 15 min no aparelho da loja → sai sozinha e a sessão cai no servidor')
    pg.screenshot(path=os.path.join(RAIZ, 'testes', 'captura-pin-gerencia.png'))
    ok(not erros, 'app sem pageerror %s' % erros[:3]); ctx.close()
    # ---------------- banco antigo (antes da migração): tudo como antes
    # 23/12/2026: trocar de pessoa tocando no nome (sem Sair) troca também a sessão do servidor; antes o servidor continuava com a anterior
    B = Banco(); ctx, pg, erros = novo(nav, B); pg.goto(base + 'index.html'); pg.wait_for_timeout(1200); digita(pg, '1470'); pg.wait_for_timeout(700)
    def troca(js, pin):
        pg.evaluate(js); pg.wait_for_timeout(200)
        for d in pin: pg.click('#shKp button[data-k="%s"]' % d)
        pg.wait_for_timeout(1200); return pg.evaluate("[S.sess&&S.sess[0], (NaveNuvem.sessaoPin()||{}).quem]")
    q = troca("comoPessoa('glaucia',()=>{})", '8520'); ok(q == ['glaucia', 'glaucia'], 'tocou no nome da colega e digitou o PIN: tela e servidor na mesma pessoa %s' % q)
    q = troca("document.getElementById('btTrocar').onclick();document.querySelector('#shLista [data-id=\"juliana\"]').click()", '1470'); ok(q == ['juliana', 'juliana'], 'botão Trocar pessoa: idem %s' % q)
    pg.evaluate("novaVenda(EQUIPE[0])"); pg.wait_for_timeout(600); pg.evaluate("document.getElementById('nome').value='CLIENTE EXEMPLO'")
    q = troca("document.getElementById('btPassar').onclick();document.querySelector('#shLista [data-id=\"glaucia\"]').click()", '8520'); ok(q == ['glaucia', 'glaucia'], 'botão Passar venda: idem %s' % q)
    t = pg.evaluate("(async()=>{NaveNuvem.api=async()=>({erro:'so_a_propria'});MT.d=null;const b=document.createElement('div');b.id='mtBox';document.querySelectorAll('#mtBox').forEach(x=>x.remove());document.body.appendChild(b);mtTela();await new Promise(r=>setTimeout(r,300));return b.textContent})()")
    ok('Sair' in t and 'internet' not in t, 'servidor recusou as metas: o app não diz mais "sem internet" (%s)' % t); ok(not erros, 'troca de pessoa: zero pageerror %s' % erros); ctx.close()
    B = Banco(v2=False); ctx, pg, erros = novo(nav, B)
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500); pg.evaluate("carregaPins()"); pg.wait_for_timeout(500)
    digita(pg, '1470'); ok(pg.evaluate("S.sess&&S.sess[0]") == 'juliana', 'banco antigo: entra com PIN do jeito de antes (resumos locais)')
    ok(not any(k for x in B.pedidos for k in x[2]), 'banco antigo: nenhum cabeçalho novo enviado')
    ok(not erros, 'app (banco antigo) sem pageerror %s' % erros[:3]); ctx.close()
    # ---------------- Gestão
    B = Banco(v2=True); ctx, pg, erros = novo(nav, B)
    pg.goto(base + 'gestao/index.html'); pg.wait_for_timeout(2000)
    pg.evaluate("localStorage.setItem('nave-servidor-v2','1')"); pg.reload(); pg.wait_for_timeout(2000)
    for d in '0000': pg.click('#gesGate [data-k="%s"]' % d)
    pg.wait_for_timeout(800); ok('incorreto' in pg.inner_text('#gesGate').lower(), 'Gestão: PIN errado recusado pelo servidor')
    for d in '2580': pg.click('#gesGate [data-k="%s"]' % d)
    pg.wait_for_timeout(2500); ok(pg.query_selector('#gesGate') is None, 'Gestão: Synnuhê entra com sessão de gerência')
    ges = [x for x in B.pedidos if '/rpc/ges_' in x[1]]
    print('   ', [(x[1].split('/rpc/')[1][:30], x[2].get('x-nave-sessao')) for x in ges])
    ok(ges and all(x[2].get('x-nave-sessao') == 'tk-pai' for x in ges), 'Gestão: chamadas ges_* levam a sessão de gerência (%d)' % len(ges))
    ok(pg.evaluate("sessionStorage.getItem('nave-sessao-pin-gestao')") and not pg.evaluate("localStorage.getItem('nave-sessao-pin-gestao')"), 'Gestão: sessão só na aba (sessionStorage)')
    pg.screenshot(path=os.path.join(RAIZ, 'testes', 'captura-gestao-sessao.png'))
    ok(not erros, 'Gestão sem pageerror %s' % erros[:3]); ctx.close()
    # ---------------- Painel
    B = Banco(v2=True); ctx, pg, erros = novo(nav, B)
    ctx.add_init_script("localStorage.setItem('nave-servidor-v2','1')")
    pg.goto(base + 'gestao/painel/index.html'); pg.wait_for_timeout(1500)
    for d in '2580': pg.click('#gate [data-k="%s"]' % d)
    pg.wait_for_timeout(1500); ok(pg.query_selector('#gate') is None, 'Painel: entra com PIN conferido no servidor')
    ok(not erros, 'Painel sem pageerror %s' % erros[:3]); ctx.close()
    nav.close()
srv.shutdown(); print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
