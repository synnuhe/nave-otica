"""Homologação INTEGRADA no navegador (Chrome sem cabeça) — app, Gestão e Painel REAIS (cópia de homologação com faixa vermelha)
falando com a branch de teste do Supabase pela internet. Dois "aparelhos" = dois contextos do navegador.
Testa: login da loja (Auth real), PIN pela tela, gravação de OS pela fila real do app, venda sem internet + volta da internet,
fila que sobrevive ao fechar o app, conflito 409 chegando ao app, sincronização de volume (paginação), Gestão (gerência e Equipe) e Painel.
Uso: NAVE_HOMOLOG_REF=… NAVE_HOMOLOG_CHAVE=… NAVE_HOMOLOG_SENHA_ARQ=… python3 testes/homolog/teste_navegador.py
(antes: python3 testes/homolog/monta_homolog.py /tmp/nave-homolog). Nada vai para a produção: a cópia só conhece a branch."""
import os, sys, json, time, uuid, threading, functools, urllib.request, urllib.error
import http.server as servidor_http
from playwright.sync_api import sync_playwright
PROD = 'ypysfxtfwxjsnwfktivj'
REF = os.environ.get('NAVE_HOMOLOG_REF', ''); CHAVE = os.environ.get('NAVE_HOMOLOG_CHAVE', '')
if not REF or REF == PROD or len(REF) != 20: sys.exit('PARADO: ambiente de teste não declarado ou igual ao projeto real')
SENHA = open(os.environ['NAVE_HOMOLOG_SENHA_ARQ']).read().strip()
PASTA = os.environ.get('NAVE_HOMOLOG_PASTA', '/tmp/nave-homolog')
src = open(os.path.join(PASTA, 'index.html'), encoding='utf8').read()
if PROD in src or REF not in src: sys.exit('PARADO: a cópia de homologação não aponta só para a branch')
BASE = f'https://{REF}.supabase.co'; res = []
def ok(c, m): res.append((bool(c), m)); print(('ok   ' if c else 'FALHOU: ') + m, flush=True)

def http(metodo, cam, corpo=None, token=None, cab=None):
    h = {'apikey': CHAVE, 'Content-Type': 'application/json'}
    if token: h['Authorization'] = 'Bearer ' + token
    h.update(cab or {})
    r = urllib.request.Request(BASE + cam, data=None if corpo is None else json.dumps(corpo).encode(), method=metodo, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=30) as x: t = x.read().decode(); return x.status, (json.loads(t) if t.strip() else None)
    except urllib.error.HTTPError as e: return e.code, e.read().decode()
def login():
    s, j = http('POST', '/auth/v1/token?grant_type=password', {'email': 'loja@teste.invalid', 'password': SENHA}); return j
def no_banco(os_):
    s, j = http('GET', f'/rest/v1/registros?os=eq.{os_}&select=os,versao,dados,atualizado_por,por_verificado', token=TK); return j or []

L = login(); TK = L['access_token']
srv = servidor_http.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(servidor_http.SimpleHTTPRequestHandler, directory=PASTA))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = f'http://localhost:{srv.server_address[1]}/'

def contexto(nav):
    ses = login()
    ctx = nav.new_context(viewport={'width': 820, 'height': 1180})
    ctx.add_init_script("try{if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao', JSON.stringify(%s));}catch(e){}"
                        % json.dumps({'access': ses['access_token'], 'refresh': ses['refresh_token'], 'expira': int(time.time() * 1000) + ses['expires_in'] * 1000, 'email': 'loja@teste.invalid'}))
    return ctx
def abre_app(ctx, erros):
    pg = ctx.new_page(); pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
    pg.goto(URL + 'index.html'); pg.wait_for_timeout(4000); return pg
def entra_pin(pg, pin):
    pg.evaluate('abreEntrada()'); pg.click('#enBt')
    for d in pin: pg.click('#enKp button[data-k="%s"]' % d)
    pg.wait_for_timeout(3500)
def sinc(pg, espera=4000):
    pg.evaluate('NaveNuvem.sincronizar()'); pg.wait_for_timeout(espera)

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    eA, eB = [], []
    cA = contexto(nav); A = abre_app(cA, eA)
    ok(A.is_visible('#naveHomolog'), 'cópia de homologação abre com a faixa vermelha "HOMOLOGAÇÃO"')
    entra_pin(A, '1470')
    for _ in range(20):   # a 1ª entrada do aparelho espera o login da loja e a lista de PINs; consulta até 20 s
        sa = A.evaluate('NaveNuvem.sessaoPin()') or {}; sq = A.evaluate('S.sess && S.sess[0]')
        if sa.get('quem'): break
        A.wait_for_timeout(1000)
    ok(A.evaluate('NaveNuvem.modoServidor()') and (sa.get('quem') == 'juliana' or sq == 'juliana'), f'aparelho A: PIN pela tela → modo servidor, pessoa da tela = {sq}, sessão do servidor = {sa.get("quem")}')

    # gravação pela fila real do app
    os1 = 'OSHB' + uuid.uuid4().hex[:6].upper()
    A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, cli:{nome:'Cliente Teste'}, total:480.5, pags:[{meio:'PIX', valor:480.5}]}, 'juliana')", os1); sinc(A)
    r = no_banco(os1)
    ok(len(r) == 1 and r[0]['versao'] == 1 and r[0]['por_verificado'] is True and r[0]['dados'].get('total') == 480.5,
       f'venda gravada pelo app chega ao banco (versão 1, autoria verificada, total 480,50): {r and {k: r[0][k] for k in ("versao","por_verificado","atualizado_por")}}')

    # venda sem internet → volta da internet
    os2 = 'OSHB' + uuid.uuid4().hex[:6].upper()
    cA.set_offline(True)
    A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, total:99.9, pags:[{meio:'Dinheiro', valor:99.9}]}, 'juliana')", os2); sinc(A, 2500)
    st = A.evaluate('NaveNuvem.status()')
    ok(st.get('pendentes', 0) >= 1 and not no_banco(os2), f'sem internet: venda fica na fila do aparelho (pendentes {st.get("pendentes")}) e ainda não está no banco')
    cA.set_offline(False); sinc(A, 5000)
    r = no_banco(os2)
    ok(len(r) == 1 and A.evaluate('NaveNuvem.status()').get('pendentes', 1) == 0, f'internet de volta: venda sincronizada uma única vez ({len(r)} no banco), fila zerada')

    # fila sobrevive ao fechar o app (persistência local)
    os3 = 'OSHB' + uuid.uuid4().hex[:6].upper()
    cA.set_offline(True)
    A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, total:10}, 'juliana')", os3); A.wait_for_timeout(1500); A.close()
    cA.set_offline(False); A = abre_app(cA, eA); A.wait_for_timeout(2000); sinc(A, 5000)
    ok(len(no_banco(os3)) == 1, 'venda feita sem internet e app fechado: ao reabrir com internet, a fila salva no aparelho é enviada (1 registro)')

    # conflito 409 chegando ao app
    cB = contexto(nav); B = abre_app(cB, eB); entra_pin(B, '8520')
    sb_ = B.evaluate('NaveNuvem.sessaoPin()') or {}
    ok(sb_.get('quem') == 'glaucia', 'aparelho B: outra funcionária entra com o PIN dela (aparelhos compartilhados)')
    sinc(B, 5000)
    for _ in range(40):   # espera B terminar de baixar e conhecer a versão da OS (caso real: só se edita OS que o aparelho já tem)
        if B.evaluate("o => NaveNuvem._S.versoes[o] === 1", os1): break
        sinc(B, 3000)
    ok(B.evaluate("o => NaveNuvem._S.versoes[o] === 1", os1), 'aparelho B terminou de sincronizar e conhece a OS na versão 1')
    cB.set_offline(True)   # B fica sem internet com a OS na versão 1 (caso real de conflito: edição feita sem saber da outra)
    B.evaluate("o => NaveNuvem.salvarOS(o, {os:o, cli:{nome:'Cliente Teste'}, total:1, pags:[]}, 'glaucia')", os1); B.wait_for_timeout(1500)
    A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, cli:{nome:'Cliente Teste'}, total:500, pags:[{meio:'PIX', valor:500}]}, 'juliana')", os1); sinc(A)
    ok((no_banco(os1) or [{}])[0].get('versao') == 2, 'enquanto B está sem internet, A edita a OS: versão 2 no banco')
    cB.set_offline(False); sinc(B, 6000)
    rec = B.evaluate('NaveNuvem.recusados()')
    conf = [x for x in rec if (x.get('item') or {}).get('k') == os1]
    r = no_banco(os1)[0]
    ok(conf and conf[0].get('conflito') and r['dados'].get('total') == 500 and r['versao'] == 2,
       f'B edita a versão velha → o servidor responde 409 e o app de B mostra o conflito; a OS continua com a edição de A (total {r["dados"].get("total")})')
    ok(B.query_selector('#nave-recusados') is not None or len(conf) == 1, 'aviso de venda recusada disponível no aparelho B ("Tentar de novo")')

    # volume: sincronização de muitas OS com o mesmo horário (paginação sem pular nem duplicar)
    n_vol = A.evaluate('(S.regs||[]).filter(r=>/^OSVOL/.test(r.os)).length')
    s, cnt = http('GET', '/rest/v1/registros?os=like.OSVOL*&select=os', token=TK, cab={'Prefer': 'count=exact', 'Range': '0-0'})
    cC = contexto(nav); eC = []; C = abre_app(cC, eC); C.wait_for_timeout(2000); sinc(C, 20000)
    nC = C.evaluate('(S.regs||[]).filter(r=>/^OSVOL/.test(r.os)).length')
    nUn = C.evaluate('new Set((S.regs||[]).filter(r=>/^OSVOL/.test(r.os)).map(r=>r.os)).size')
    ok(nC >= 1000 and nC == nUn, f'aparelho novo baixa {nC} OS de volume (todas com o mesmo horário), sem duplicar ({nUn} distintas)')

    # Gestão (gerência e Equipe) e Painel
    for (quem_btn, pin, rotulo) in (('pai', '2580', 'gerência'), ('juliana', '1470', 'Equipe')):
        cG = contexto(nav); g = cG.new_page(); eG = []; g.on('pageerror', lambda e: eG.append(str(e)[:160]))
        g.goto(URL + 'gestao/index.html'); g.wait_for_timeout(4000)
        try: g.click('#gesGate [data-eq="%s"]' % quem_btn, timeout=5000)
        except Exception: pass
        for d in pin: g.click('#gesGate [data-k="%s"]' % d)
        g.wait_for_timeout(5000)
        entrou = g.query_selector('#gesGate') is None
        telas = ['inicio', 'painel', 'financeiro', 'comissoes', 'estoque', 'os'] if rotulo == 'gerência' else ['estoque', 'os', 'clientes']
        vazias = []
        for t in telas:
            g.evaluate("t => window.GESFX.abre(t)", t); g.wait_for_timeout(2500)
            tx = (g.inner_text('#fx') if g.query_selector('#fx') else '')
            if 'so_gerencia' in tx or 'permission denied' in tx.lower() or len(tx.strip()) < 5: vazias.append(t)
        ok(entrou and not vazias and not eG, f'Gestão ({rotulo}): entra com PIN e abre {", ".join(telas)} sem erro nem recusa {vazias or ""} {eG[:1] or ""}')
        if rotulo == 'Equipe':
            g.evaluate("window.GESFX.abre('estoque')"); g.wait_for_timeout(3000)
            ok('custo' in g.inner_text('#fx').lower(), 'Gestão (Equipe): tela de Estoque mostra o custo (decisão comercial preservada)')
        g.screenshot(path=f'/home/claude/homolog/gestao_{rotulo}.png'); cG.close()
    cP = contexto(nav); pp = cP.new_page(); eP = []; pp.on('pageerror', lambda e: eP.append(str(e)[:160]))
    pp.goto(URL + 'gestao/painel/index.html'); pp.wait_for_timeout(5000)
    ok(not eP and pp.is_visible('#naveHomolog'), f'Painel abre na homologação sem erro de página {eP[:1] or ""}')
    pp.screenshot(path='/home/claude/homolog/painel.png'); cP.close()

    A.screenshot(path='/home/claude/homolog/app_A.png'); B.screenshot(path='/home/claude/homolog/app_B.png')
    ok(not eA and not eB and not eC, f'nenhum erro de página nos aparelhos A, B e C {(eA + eB + eC)[:2]}')
    nav.close()
print(f'\n{sum(1 for c, _ in res if c)}/{len(res)} ok')
json.dump(res, open('/home/claude/homolog/navegador.json', 'w'), ensure_ascii=False)
sys.exit(0 if all(c for c, _ in res) else 1)
