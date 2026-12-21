"""Homologação do INTERVALO da implantação (pela internet, SOMENTE na branch de teste): app novo + funções novas com o banco ANTIGO,
e a TRANSIÇÃO quando a migração é aplicada com os aparelhos já abertos (VEN-001). Os aparelhos usam perfis persistentes do navegador
(guardam a fila e as OS como um iPad de verdade) entre as duas fases.
Uso: NAVE_HOMOLOG_REF=… NAVE_HOMOLOG_CHAVE=… NAVE_HOMOLOG_SENHA_ARQ=… python3 testes/homolog/teste_intervalo.py antigo|transicao
Fase "antigo": banco da branch sem a migração. Fase "transicao": logo depois de reaplicar a migração na branch. Dados fictícios."""
import os, sys, json, time, uuid, threading, functools, urllib.request, urllib.error
import http.server as servidor_http
from playwright.sync_api import sync_playwright

FASE = sys.argv[1] if len(sys.argv) > 1 else ''
if FASE not in ('antigo', 'transicao'): sys.exit('fase: antigo | transicao')
PROD = 'ypysfxtfwxjsnwfktivj'
REF = os.environ.get('NAVE_HOMOLOG_REF', ''); CHAVE = os.environ.get('NAVE_HOMOLOG_CHAVE', '')
if not REF or REF == PROD or not CHAVE: sys.exit('PARADO: defina a branch de teste (nunca o projeto principal)')
SENHA = open(os.environ['NAVE_HOMOLOG_SENHA_ARQ']).read().strip()
PASTA = os.environ.get('NAVE_HOMOLOG_PASTA', '/tmp/nave-homolog')
PERFIS = os.environ.get('NAVE_HOMOLOG_PERFIS', '/home/claude/homolog/perfis_intervalo')
ESTADO = os.path.join(PERFIS, 'estado.json')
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
L = login(); TK = L['access_token']
def no_banco(os_):
    s, j = http('GET', f'/rest/v1/registros?os=eq.{os_}&select=os,versao,dados,atualizado_por', token=TK); return j if isinstance(j, list) else []
def banco_novo(): return http('GET', '/rest/v1/registros?select=os,versao_base&limit=0', token=TK)[0] == 200

# porta fixa: a origem precisa ser a mesma nas duas fases, senão o navegador separa o armazenamento dos aparelhos
os.makedirs(PERFIS, exist_ok=True)
srv = servidor_http.ThreadingHTTPServer(('127.0.0.1', 18765), functools.partial(servidor_http.SimpleHTTPRequestHandler, directory=PASTA))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = 'http://localhost:18765/'

def aparelho(p, nome):
    ses = login()
    ctx = p.chromium.launch_persistent_context(os.path.join(PERFIS, nome), executable_path='/usr/bin/google-chrome', args=['--no-sandbox'], viewport={'width': 820, 'height': 1180})
    ctx.add_init_script("try{if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao', JSON.stringify(%s));}catch(e){}"
                        % json.dumps({'access': ses['access_token'], 'refresh': ses['refresh_token'], 'expira': int(time.time() * 1000) + ses['expires_in'] * 1000, 'email': 'loja@teste.invalid'}))
    return ctx
def abre(ctx, erros):
    pg = ctx.pages[0] if ctx.pages else ctx.new_page(); pg.on('pageerror', lambda e: erros.append(str(e)[:160]))
    pg.goto(URL + 'index.html'); pg.wait_for_timeout(4000); return pg
def entra_pin(pg, pin):
    pg.evaluate('abreEntrada()'); pg.click('#enBt')
    for d in pin: pg.click('#enKp button[data-k="%s"]' % d)
    pg.wait_for_timeout(3500)
def pessoa(pg):
    for _ in range(20):
        q = pg.evaluate('S.sess && S.sess[0]') or (pg.evaluate('NaveNuvem.sessaoPin()') or {}).get('quem')
        if q: return q
        pg.wait_for_timeout(1000)
def sinc(pg, espera=4000):
    pg.evaluate('NaveNuvem.sincronizar()'); pg.wait_for_timeout(espera)

with sync_playwright() as p:
    eA, eB = [], []
    if FASE == 'antigo':
        import shutil
        for d in ('A', 'B'): shutil.rmtree(os.path.join(PERFIS, d), ignore_errors=True)
        ok(not banco_novo(), 'branch está com o banco ANTIGO (sem a migração), igual à produção de hoje')
        cA = aparelho(p, 'A'); A = abre(cA, eA)
        ok(A.is_visible('#naveHomolog'), 'cópia de homologação (faixa vermelha) com o app novo')
        entra_pin(A, '1470')
        ok(pessoa(A) == 'juliana' and not A.evaluate('NaveNuvem.modoServidor()'), 'app novo + banco antigo: PIN entra pelo jeito antigo (juliana), sem modo servidor')
        ok(not A.evaluate('Object.keys(NaveNuvem.cabecalhos()).length'), 'app novo + banco antigo: nenhum cabeçalho novo enviado')
        os1 = 'OSHI' + uuid.uuid4().hex[:6].upper()
        A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, cli:{nome:'Cliente Teste'}, total:480.5, pags:[{meio:'PIX', valor:480.5}]}, 'juliana')", os1); sinc(A)
        r = no_banco(os1)
        rec_os1 = A.evaluate("o => NaveNuvem.recusados().filter(x => x.item && x.item.k === o).length", os1)
        rec_outros = A.evaluate("JSON.stringify(NaveNuvem.recusados().map(x => x.item && x.item.k))")
        if rec_outros != '[]': print('   (VEN-016: recusas de registros de TESTE sem número dentro dos dados:', rec_outros, ')')
        ok(len(r) == 1 and r[0]['dados'].get('total') == 480.5 and not rec_os1, f'venda do app novo grava no banco antigo sem recusa ({len(r)} registro, total {r and r[0]["dados"].get("total")})')
        os2 = 'OSHI' + uuid.uuid4().hex[:6].upper()
        cA.set_offline(True); A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, total:99.9}, 'juliana')", os2); A.wait_for_timeout(2000)
        ok(A.evaluate('NaveNuvem.status()').get('pendentes', 0) >= 1 and not no_banco(os2), 'sem internet: venda fica na fila do aparelho')
        cA.set_offline(False); sinc(A, 5000)
        ok(len(no_banco(os2)) == 1 and A.evaluate('NaveNuvem.status()').get('pendentes', 1) == 0, 'internet de volta: sincronizada uma vez, fila zerada')
        cB = aparelho(p, 'B'); B = abre(cB, eB); entra_pin(B, '8520')
        ok(pessoa(B) == 'glaucia', 'aparelho B: outra funcionária entra com o PIN dela')
        for _ in range(30):
            if B.evaluate("o => (S.regs||[]).some(r => r.os === o)", os1): break
            sinc(B, 3000)
        ok(B.evaluate("o => (S.regs||[]).some(r => r.os === o)", os1), 'aparelho B recebeu a venda do aparelho A')
        s, ev = http('GET', "/rest/v1/eventos?acao=eq.app_versao&select=aparelho,detalhes&order=em.desc&limit=50", token=TK)
        vers = {e['detalhes'].get('versao') for e in (ev or []) if isinstance(e, dict)}
        ok(s == 200 and A.evaluate('window.NAVE_VERSAO') in vers, f'versão carregada registrada no banco antigo (build {A.evaluate("window.NAVE_VERSAO")})')
        # Gestão (gerência e Equipe) e Painel com o banco antigo
        for (quem_btn, pin, rotulo) in (('pai', '2580', 'gerência'), ('juliana', '1470', 'Equipe')):
            b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); ses = login()
            cG = b.new_context(viewport={'width': 1280, 'height': 900})
            cG.add_init_script("try{if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao', JSON.stringify(%s));}catch(e){}"
                               % json.dumps({'access': ses['access_token'], 'refresh': ses['refresh_token'], 'expira': int(time.time() * 1000) + ses['expires_in'] * 1000, 'email': 'loja@teste.invalid'}))
            g = cG.new_page(); eG = []; g.on('pageerror', lambda e: eG.append(str(e)[:160]))
            g.goto(URL + 'gestao/index.html'); g.wait_for_timeout(4000)
            try: g.click('#gesGate [data-eq="%s"]' % quem_btn, timeout=5000)
            except Exception: pass
            for d in pin: g.click('#gesGate [data-k="%s"]' % d)
            g.wait_for_timeout(5000)
            telas = ['inicio', 'painel', 'financeiro', 'comissoes', 'estoque', 'os'] if rotulo == 'gerência' else ['estoque', 'os', 'clientes']
            vazias = []
            for t in telas:
                g.evaluate("t => window.GESFX.abre(t)", t); g.wait_for_timeout(2500)
                tx = (g.inner_text('#fx') if g.query_selector('#fx') else '')
                if 'so_gerencia' in tx or 'permission denied' in tx.lower() or len(tx.strip()) < 5: vazias.append(t)
            ok(g.query_selector('#gesGate') is None and not vazias and not eG, f'Gestão ({rotulo}) com banco antigo: entra com PIN e abre {", ".join(telas)} sem erro {vazias or ""} {eG[:2]}')
            if rotulo == 'Equipe':
                g.evaluate("window.GESFX.abre('estoque')"); g.wait_for_timeout(3000)
                ok('custo' in g.inner_text('#fx').lower(), 'Gestão (Equipe) com banco antigo: Estoque mostra o custo')
            if rotulo == 'gerência':
                g.goto(URL + 'gestao/painel/index.html'); g.wait_for_timeout(4000)
                ok(not eG, f'Painel abre com banco antigo sem erro {eG[:2]}')
            b.close()
        ok(not eA and not eB, f'nenhum erro de página nos aparelhos A e B {eA[:2] + eB[:2]}')
        json.dump({'os1': os1}, open(ESTADO, 'w'))
        cA.close(); cB.close()
    else:
        est = json.load(open(ESTADO)); os1 = est['os1']
        ok(banco_novo(), 'migração reaplicada: branch com o banco NOVO')
        # B ficou sem internet durante a migração e edita a cópia velha (sem o saldo)
        corta = lambda rota: rota.abort('internetdisconnected')   # sem internet para o banco (a página local abre, como o app instalado)
        cB = aparelho(p, 'B'); cB.route(BASE + '/**', corta); B = abre(cB, eB)
        ok(B.evaluate("o => (S.regs||[]).some(r => r.os === o)", os1), 'aparelho B reaberto sem internet ainda tem a OS guardada')
        # A, com internet, lança o saldo depois da migração
        cA = aparelho(p, 'A'); A = abre(cA, eA); sinc(A, 5000)
        for _ in range(20):
            if A.evaluate('NaveNuvem._S.versoesProntas'): break
            sinc(A, 3000)
        ok(A.evaluate('NaveNuvem._S.temVersao && NaveNuvem._S.versoesProntas'), 'aparelho A (já tinha dados) percebeu o banco novo e terminou a releitura')
        A.evaluate("o => NaveNuvem.salvarOS(o, {os:o, cli:{nome:'Cliente Teste'}, total:480.5, pags:[{meio:'PIX', valor:480.5},{meio:'Dinheiro', valor:20}]}, 'juliana')", os1); sinc(A, 5000)
        r = no_banco(os1)[0]
        ok(len(r['dados'].get('pags', [])) == 2 and not A.evaluate("o => NaveNuvem.recusados().filter(x => x.item && x.item.k === o).length", os1), f'A grava o saldo na OS depois da migração (versão {r["versao"]}), sem falso conflito')
        B.evaluate("o => NaveNuvem.salvarOS(o, {os:o, cli:{nome:'Cliente Teste'}, total:480.5, pags:[{meio:'PIX', valor:480.5}], obs:'edição sem internet'}, 'glaucia')", os1)
        B.wait_for_timeout(1500)
        ok(B.evaluate('NaveNuvem.status()').get('pendentes', 0) >= 1, 'B (sem internet) guardou a edição na fila')
        cB.unroute(BASE + '/**'); sinc(B, 6000); sinc(B, 6000)
        r2 = no_banco(os1)[0]; rec = B.evaluate('NaveNuvem.recusados()')
        conf = [x for x in rec if (x.get('item') or {}).get('k') == os1 and x.get('conflito')]
        ok(len(r2['dados'].get('pags', [])) == 2 and r2['versao'] == r['versao'], f'VEN-001: a edição velha de B NÃO sobrescreveu o saldo lançado por A (pagamentos: {len(r2["dados"].get("pags", []))})')
        ok(bool(conf), 'VEN-001: no aparelho B a edição virou aviso de conflito ("Tentar de novo")')
        s, h = http('GET', f'/rest/v1/registros_hist?os=eq.{os1}&select=versao,dados&order=versao.asc', token=TK)
        ok(s == 200 and len(h) >= 2, f'histórico da OS preservado ({len(h) if isinstance(h, list) else h} versões)')
        entra_pin(B, '8520')
        ok(B.evaluate('NaveNuvem.modoServidor()') and (B.evaluate('NaveNuvem.sessaoPin()') or {}).get('quem') == 'glaucia', 'depois da migração, B entra com PIN no modo servidor')
        ok(not eA and not eB, f'nenhum erro de página nos aparelhos A e B {eA[:2] + eB[:2]}')
        cA.close(); cB.close()
    srv.shutdown()
print(f'\n[{FASE}] {sum(1 for c, _ in res if c)}/{len(res)} ok')
json.dump(res, open(f'/home/claude/homolog/intervalo_{FASE}.json', 'w'), ensure_ascii=False)
sys.exit(0 if all(c for c, _ in res) else 1)
