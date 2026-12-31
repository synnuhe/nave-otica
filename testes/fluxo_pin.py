"""Fase 2 da auditoria (21/12/2026) — fluxo do PIN nas telas reais do app e da Gestão, com o Supabase SIMULADO dentro do
navegador (nenhum pedido sai para a internet nem para o banco real). PINs e pessoas fictícios.
Cenários: banco novo (PIN no servidor), PIN errado/bloqueado, sem internet depois de entrar on-line, gerência sem internet,
banco antigo (modo de antes), Gestão com sessão de gerência. Rodar: python3 testes/fluxo_pin.py"""
import http.server, threading, functools, os, sys, json, hashlib, re, urllib.parse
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
    # 23/12/2026: o verificador guardado tem só 8 bits, então 1 PIN qualquer em ~256 bate com o de uma funcionária e abre COMO ELA (decisão de 21/12). O sorteio fazia este teste
    # reprovar ao acaso (GitHub, 23/12, 19h). Agora os DOIS casos são testados sempre, com o sorteio escolhido: a gerência nunca entra, nem na coincidência.
    # 28/12/2026: só a Juliana guardada durante os dois casos. Com mais alguém guardado, o sorteio DELA ainda podia reprovar ao acaso (medido: 2 em 400, sempre por coincidência).
    outros = pg.evaluate("(()=>{const o={};Object.keys(PINOFF).forEach(k=>{if(k!=='juliana'){o[k]=PINOFF[k];delete PINOFF[k]}});return o})()")
    for coincide in (False, True):
        pg.evaluate("sairSess(); localStorage.removeItem('nave-pin-off-erros')")
        pg.evaluate("""async(c)=>{for(;;){const s=hex(crypto.getRandomValues(new Uint8Array(12))),j=(await pinDeriva('juliana','1470',s)).slice(0,PINOFF_BITS),g=(await pinDeriva('juliana','2580',s)).slice(0,PINOFF_BITS);if((j===g)===c){PINOFF.juliana=[s,j];localStorage.setItem('nave-pin-off',JSON.stringify(PINOFF));return;}}}""", coincide)
        digita(pg, '2580'); quem = pg.evaluate("S.sess&&S.sess[0]"); ger = pg.evaluate("!!S.ger||!!NaveNuvem.sessaoPin()")
        if coincide: ok(quem == 'juliana' and not ger, 'sem internet, coincidência do verificador: abre só como a funcionária, sem nenhum poder de gerência (%s)' % quem)
        else: ok(quem is None and 'gerência' in pg.inner_text('#enMsg'), 'sem internet: PIN da gerência NÃO entra (%s)' % pg.inner_text('#enMsg'))
    pg.evaluate("o=>{Object.assign(PINOFF,o);localStorage.setItem('nave-pin-off',JSON.stringify(PINOFF))}", outros)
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
    pg.evaluate("GER_TOQUE = Date.now() - 4*60e3"); pg.wait_for_timeout(16000); ok(pg.evaluate('!!S.sess'), 'gerência parada há 4 min: continua')
    pg.evaluate("GER_TOQUE = Date.now() - 5*60e3 - 1000"); pg.wait_for_timeout(16000)
    ok(pg.evaluate('!S.sess') and pg.evaluate('!NaveNuvem.sessaoPin()'), 'gerência parada 5 min no aparelho da loja → sai sozinha e a sessão cai no servidor')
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

def troca_de_pessoa():
    """Troca de pessoa no aparelho (incidente de 23/12/2026, VEN-029): por QUALQUER caminho, a pessoa da tela e a do servidor têm de ser a mesma,
    ou o servidor não reconhecer ninguém. Nunca a colega anterior. O app REAL conversa com um servidor simulado que controla sessões como o banco
    (token por aparelho, validade, encerramento) e anota quem ele reconheceu em cada gravação. Dados fictícios."""
    falhas = 0
    def ok(c, m):
        nonlocal falhas
        print(('ok   ' if c else 'FALHOU: ') + m, flush=True); falhas += 0 if c else 1
    PINS = {'1470': ('juliana', 'funcionaria'), '8520': ('glaucia', 'funcionaria'), '3690': ('sandi', 'funcionaria'), '2580': ('pai', 'gerencia')}
    SES = {}; EST = {}; REG = {}; GRAV = []; SEQ = {}; REL = [0]; NT = [0]
    def hora(): REL[0] += 1; return '2026-12-23T17:%02d:%02d.%03dZ' % (REL[0] // 60000 % 60, REL[0] // 1000 % 60, REL[0] % 1000)
    def rota(route):
        q = route.request; u = q.url
        if u.startswith((base, 'blob:', 'data:')): return route.continue_()
        if 'supabase.co' not in u: return route.abort()
        r = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers={'access-control-allow-origin': '*'})
        if q.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
        cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; b = json.loads(q.post_data or '{}') if q.method == 'POST' else {}
        tk, ap = q.headers.get('x-nave-sessao', ''), q.headers.get('x-nave-aparelho', ''); s = SES.get(tk); quem = s['quem'] if s and s['vale'] and s['ap'] == ap else None
        if cam in ('/rest/v1/rpc/pin_entrar', '/rest/v1/rpc/pin_conferir'):
            p = PINS.get(b.get('p_pin'))
            if not p or (b.get('p_quem') and b['p_quem'] != p[0]): return r({'erro': 'pin'})
            o = {'ok': True, 'quem': p[0], 'perfil': p[1]}
            if cam.endswith('pin_entrar'): NT[0] += 1; o['token'] = 'tk%d' % NT[0]; o['expira_em'] = '2099-01-01T00:00:00Z'; SES[o['token']] = {'quem': p[0], 'ap': b['p_aparelho'], 'vale': True}
            return r(o)
        if cam == '/rest/v1/rpc/pin_sair':
            if s: s['vale'] = False
            return r(True)
        if cam == '/rest/v1/rpc/sessao_quem': return r(quem)
        if cam == '/rest/v1/rpc/minhas_metas': return r({'mes': b['p_mes'], 'meta': 120000, 'folgas': [], 'ss': {}} if quem == b['p_quem'] else {'erro': 'so_a_propria'})
        if cam == '/rest/v1/estado':
            if q.method == 'POST': EST[b['chave']] = dict(b, atualizado_em=hora()); return r(None, 201)
            m = re.search(r'chave=eq\.([^&]+)', u); k = urllib.parse.unquote(m.group(1)) if m else None
            return r(([EST[k]] if k in EST else []) if m else sorted(EST.values(), key=lambda x: x['atualizado_em']))
        if cam == '/rest/v1/registros':
            if q.method == 'POST': GRAV.append((b['os'], b['dados'], quem)); REG[b['os']] = {'os': b['os'], 'dados': b['dados'], 'atualizado_em': hora()}; return r(None, 201)
            if 'versao_base' in u: return r({'message': 'coluna'}, 400)
            return r(sorted(REG.values(), key=lambda x: x['atualizado_em']))
        if cam == '/rest/v1/rpc/proxima_os': k = b.get('p_prefixo'); SEQ[k] = SEQ.get(k, 0) + 1; return r(SEQ[k])
        if cam == '/rest/v1/rpc/ss_acessorios': return r([{'ref': '138', 'descricao': 'Sacola', 'preco': 3.5, 'un': 'PC', 'grupo': 'Acessórios'}])
        if cam.startswith('/rest/v1/rpc/'): return r(None)
        if cam.startswith('/functions/'): return r({'erro': 'x'}, 503)
        return r([]) if q.method == 'GET' else r(None, 201)
    class Cel:
        def __init__(s, nav, nome):
            s.on = True; s.er = []; c = s.c = nav.new_context(viewport={'width': 440, 'height': 900}, service_workers='block')
            c.route('**/*', lambda rt: rota(rt) if s.on or 'supabase.co' not in rt.request.url else rt.abort())
            c.add_init_script("if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao',JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}))")
            s.p = c.new_page(); s.p.on('pageerror', lambda x: s.er.append(str(x))); s.p.goto(base + 'index.html'); s.p.wait_for_timeout(1500)
        def t(s, ms): s.p.wait_for_timeout(ms)
        def e(s, js): return s.p.evaluate(js)
        def pin(s, n): s.aviso(); s.p.click('#enBt'); [s.p.click('#enKp button[data-k="%s"]' % d) for d in n]; s.t(1800); s.e("fechaSheet()")
        def nome(s, quem, n): s.e("comoPessoa('%s',()=>{window.__trocou=1})" % quem); s.t(150); s.sh(n)
        def sh(s, n): [s.p.click('#shKp button[data-k="%s"]' % d) for d in n]; s.t(1500)
        def quem(s):
            tk = s.e("(NaveNuvem.cabecalhos()['x-nave-sessao'])||''"); x = SES.get(tk); return [s.e("S.sess&&S.sess[0]"), x['quem'] if x and x['vale'] else None]
        def aviso(s):   # recado de metas que abre ao entrar: a funcionária fecha antes de atender
            s.e("(()=>{const x=document.getElementById('mtQzX');x&&x.click();})()")
        def venda(s, cli, qtd):
            s.t(400); s.aviso(); s.e("novaVenda(S.sess)"); s.t(700); s.aviso(); s.p.fill('#nome', cli); s.p.click('[data-cat="acessorios"]'); s.t(300); s.p.fill('#acQ', '%dx138' % qtd); s.p.press('#acQ', 'Enter'); s.t(300); return s.e("S.os")
        def conclui(s): s.aviso(); s.p.click('[data-pg="Pix"]'); s.p.click('#pgAdd'); s.p.click('#fim'); s.t(1800); s.e("fechaSheet()")
        def metas(s): return s.e("(async()=>{MT.d=null;let b=document.getElementById('mtBox');if(!b){b=document.createElement('div');b.id='mtBox';document.body.appendChild(b);}mtTela();await new Promise(r=>setTimeout(r,500));return b.textContent})()")
    def grav(os_): return [(d['dona'], d.get('fin'), q) for o, d, q in GRAV if o == os_]
    with sync_playwright() as pw:
        nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        A = Cel(nav, 'A'); A.pin('1470'); ok(A.quem() == ['juliana', 'juliana'], '1 Entrar com PIN: tela e servidor iguais'); ok('internet' not in A.metas() and 'Meta' in A.metas(), '1 metas abrem')
        # troca pelo nome, com atendimento em andamento
        v1 = A.venda('CLIENTE UM', 3); A.t(2800); A.nome('glaucia', '0000'); ok(A.quem() == ['juliana', 'juliana'] and 'incorreto' in A.p.inner_text('#shMsg'), '2 PIN errado: ninguém troca, nem na tela nem no servidor, e o aviso é do PIN')
        ok(A.e("S.os") == v1 and A.e("val('nome')") == 'CLIENTE UM', '2 PIN errado: a venda continua aberta como estava'); A.t(500); A.sh('8520')
        ok(A.quem() == ['glaucia', 'glaucia'], '3 troca pelo nome: tela e servidor na mesma pessoa %s' % A.quem()); ok('Meta' in A.metas() and 'internet' not in A.metas(), '3 as metas dela abrem na hora')
        ok(A.e("(S.salvas['%s']||{}).cliente" % v1) == 'CLIENTE UM' and A.e("S.salvas['%s'].dona[0]" % v1) == 'juliana' and EST['venda:' + v1]['dados']['acs'][0]['q'] == 3, '3 a venda da colega fica guardada, no nome da colega, no aparelho e na nuvem')
        v2 = A.venda('CLIENTE DOIS', 5); ok(v2.startswith('OSGL'), '3 venda nova sai com o número da pessoa certa (%s)' % v2); A.conclui(); g = grav(v2); ok(g and all(x[0] == 'glaucia' and x[2] == 'glaucia' for x in g), '3 venda e OS gravadas no nome dela e reconhecidas pelo servidor %s' % g)
        A.e("pedirPin(pessoa('juliana'),'Confirmar','PIN',()=>{window.__conf=1})"); A.sh('1470'); ok(A.e("window.__conf") == 1 and A.quem() == ['glaucia', 'glaucia'], '4 colega só confirma (almoço, folga): o aparelho não troca de pessoa')
        # Sair e entrar com PIN
        A.e("sairSess()"); A.t(500); ok(A.quem() == [None, None], '5 Sair: ninguém na tela nem no servidor'); A.pin('1470'); ok(A.quem() == ['juliana', 'juliana'], '5 Sair e Entrar com PIN: iguais')
        A.e("(()=>{const x=S.salvas['%s'];delete S.salvas[x.os];restore(x,S.sess);})()" % v1); A.t(500); ok(A.e("[S.os,val('nome'),S.acs[0].q]") == [v1, 'CLIENTE UM', 3], '5 a venda interrompida volta inteira')
        # passar a venda
        A.e("document.getElementById('btPassar').onclick();document.querySelector('#shLista [data-id=\"glaucia\"]').click()"); A.sh('8520'); ok(A.quem() == ['glaucia', 'glaucia'], '6 Passar venda: iguais %s' % A.quem())
        A.conclui(); g = grav(v1); ok(g and all(x == ('juliana', 'glaucia', 'glaucia') for x in g), '6 crédito de quem começou, finalizada por quem recebeu, servidor reconhece quem recebeu %s' % g)
        A.e("document.getElementById('btTrocar').onclick();document.querySelector('#shLista [data-id=\"juliana\"]').click()"); A.sh('1470'); ok(A.quem() == ['juliana', 'juliana'], '7 botão Trocar pessoa: iguais')
        A.e("document.querySelector('[data-ger=\"pai\"]')&&(document.querySelector('[data-ger=\"pai\"]').onclick(),1)"); A.sh('2580'); ok(A.quem() == ['pai', 'pai'], '7 gerência pelo menu: iguais %s' % A.quem()); A.nome('juliana', '1470'); ok(A.quem() == ['juliana', 'juliana'], '7 gerência → funcionária: a gerência não fica aberta no servidor')
        # sem internet
        A.on = False; A.nome('glaucia', '8520'); q = A.quem(); ok(q[0] == 'glaucia' and q[1] is None, '8 troca SEM internet: o servidor não fica com a colega anterior %s' % q)
        ok('Sem internet' in A.metas(), '8 sem internet de verdade: o aviso diz sem internet'); v3 = A.venda('CLIENTE TRES', 2); A.conclui(); ok(not grav(v3) and A.e("NaveNuvem.status().pendentes") > 0, '8 venda feita sem internet fica na fila do aparelho')
        A.on = True; A.e("NaveNuvem.sincronizar()"); A.t(3500); g = grav(v3); ok(g and all(x[0] == 'glaucia' and x[2] in (None, 'glaucia') for x in g), '8 a conexão voltou: a venda sobe no nome certo, sem a colega anterior %s' % g); ok(A.e("NaveNuvem.status().pendentes") == 0, '8 nada ficou preso na fila')
        m = A.metas(); ok('Sair' in m and 'internet' not in m, '8 conexão de volta sem PIN on-line: o aviso manda entrar de novo, não culpa a internet'); A.e("sairSess()"); A.pin('8520'); ok(A.quem() == ['glaucia', 'glaucia'] and 'Meta' in A.metas(), '8 entrou de novo: tudo normal')
        # sessão encerrada ou vencida no servidor
        for x in SES.values(): x['vale'] = False
        m = A.metas(); ok('Sair' in m and 'internet' not in m, '9 sessão vencida: aviso com a causa certa (%s)' % m); v4 = A.venda('CLIENTE QUATRO', 1); A.conclui(); g = grav(v4); ok(g and g[-1][0] == 'glaucia' and g[-1][2] is None, '9 sessão vencida: a venda é salva no nome dela e marcada como não reconhecida %s' % g)
        A.nome('juliana', '1470'); ok(A.quem() == ['juliana', 'juliana'], '9 entrar de novo recupera')
        # dois aparelhos
        B = Cel(nav, 'B'); B.pin('3690'); v5 = B.venda('CLIENTE CINCO', 4); B.t(2800); B.nome('juliana', '1470'); ok(B.quem() == ['juliana', 'juliana'] and A.quem() == ['juliana', 'juliana'], '10 a mesma pessoa em dois aparelhos, cada um com a sua sessão')
        B.nome('glaucia', '8520'); ok(B.quem() == ['glaucia', 'glaucia'] and A.quem() == ['juliana', 'juliana'], '10 trocar em um aparelho não mexe no outro'); A.e("sairSess()"); A.pin('3690'); A.t(2500); A.e("NaveNuvem.sincronizar()"); A.t(1500)
        ok(A.e("(S.salvas['%s']||{}).cliente" % v5) == 'CLIENTE CINCO', '10 a venda aberta em um aparelho aparece no outro para a dona'); A.e("(()=>{const x=S.salvas['%s'];delete S.salvas[x.os];restore(x,S.sess);})()" % v5); A.t(500); A.conclui(); g = grav(v5); ok(g and all(x[0] == 'sandi' and x[2] == 'sandi' for x in g), '10 concluída no outro aparelho, no nome certo %s' % g)
        B.e("NaveNuvem.sincronizar()"); B.t(2500); regs = B.e("S.regs.map(r=>r.os)"); ok(all(v in regs for v in (v1, v2, v3, v4, v5)) and len(regs) == len(set(regs)), '10 todas as vendas chegam aos dois aparelhos, sem repetir %s' % regs)
        # app fechado e reaberto sem internet
        A.on = False; A.p.reload(); A.t(2000); A.pin('1470'); q = A.quem(); ok(q[0] == 'juliana' and q[1] is None, '11 reabriu o app sem internet e entrou outra pessoa: o servidor não fica com a anterior %s' % q)
        ok(not A.er and not B.er, 'zero pageerror %s' % (A.er + B.er)); nav.close()
    return falhas

print('\n— Troca de pessoa, por todos os caminhos —'); falhas += troca_de_pessoa()
srv.shutdown(); print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
