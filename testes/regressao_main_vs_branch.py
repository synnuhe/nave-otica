"""Matriz de regressão (21/12/2026): roda os MESMOS passos, com os MESMOS dados fictícios, na versão da main (d8e91e3) e na desta
branch, com o Supabase SIMULADO no navegador no modo "banco atual" (sem a migração) — que é como a branch vai rodar no dia em que
for publicada, antes da migração. Compara o texto de cada tela e os erros. Nenhum pedido sai para a internet.
Também roda a branch no modo "banco novo" (com sessão) para as telas da Gestão, inclusive o modo Equipe com custo.
Rodar: python3 testes/regressao_main_vs_branch.py [commit_da_main]"""
import http.server, threading, functools, os, sys, json, hashlib, re, subprocess, tempfile, shutil, difflib
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAIN = sys.argv[1] if len(sys.argv) > 1 else 'd8e91e3'
falhas = 0; linhas_rel = []
# Mudança de tela aprovada: testes/mudancas-aprovadas.json guarda a impressão digital da diferença EXATA. Qualquer letra a mais ou a menos volta a falhar.
APROVADAS = {(m['tela'], m['digital']): m for m in json.load(open(os.path.join(RAIZ, 'testes', 'mudancas-aprovadas.json'), encoding='utf-8')) if m['base'] == MAIN and m.get('autorizacao', '').strip()}
def compara(grupo, tela, a, b):
    if a == b: return ok(True, '%s · %s: igual' % (grupo, tela))
    dif = [l for l in difflib.unified_diff(str(a).splitlines(), str(b).splitlines(), lineterm='', n=0) if l[:1] in '+-' and l[:3] not in ('+++', '---')]
    dig = hashlib.sha256('\n'.join(dif).encode()).hexdigest()[:16]; m = APROVADAS.get((tela, dig))
    ok(bool(m), '%s · %s: %s' % (grupo, tela, 'mudança registrada (%s)' % m['pendencia'] if m else 'DIFERENTE e não registrada [%s]' % dig))
    if not m: print('\n'.join('      ' + l for l in dif[:16]))
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1; linhas_rel.append((bool(c), m))

# pasta com a versão da main (arquivos publicados do commit)
DIR_MAIN = tempfile.mkdtemp(prefix='nave-main-')
arqs = subprocess.run(['git', '-C', RAIZ, 'ls-tree', '-r', '--name-only', MAIN], capture_output=True, text=True).stdout.split()
for a in arqs:
    if a.startswith(('fonte/', 'supabase/', 'testes/')): continue
    d = os.path.join(DIR_MAIN, a); os.makedirs(os.path.dirname(d), exist_ok=True)
    open(d, 'wb').write(subprocess.run(['git', '-C', RAIZ, 'show', MAIN + ':' + a], capture_output=True).stdout)

def servidor(pasta):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=pasta))
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s.RequestHandlerClass = functools.partial(H, directory=pasta)
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s, 'http://localhost:%d/' % s.server_address[1]

PINS = {'1470': 'juliana', '2580': 'pai', '8520': 'glaucia', '3691': 'mae'}
CUSTO = {'grupos': [{'g': 'Armações', 'itens': 3, 'un': 5, 'custo': 812.5}], 'parados_n': 1, 'parados_custo': 120, 'parados': [{'ref': 'TESTE01', 'd': 'Armação teste', 'm': 'Marca X', 'est': 1, 'custo': 120, 'preco': 349.9, 'ult': None}], 'marcas': [], 'top': [], 'repor': [], 'foto': '2026-12-20'}

def rota_fabrica(base, v2):
    def rota(route):
        req = route.request; u = req.url
        if u.startswith(base): return route.continue_()
        if 'supabase.co' not in u: return route.abort()
        cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; h = req.headers
        def resp(obj, st=200): return route.fulfill(status=st, content_type='application/json', body=json.dumps(obj), headers={'access-control-allow-origin': '*'})
        if req.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
        if cam in ('/rest/v1/rpc/pin_entrar', '/rest/v1/rpc/pin_conferir'):
            if not v2: return resp({'code': 'PGRST202', 'message': 'Could not find the function'}, 404)
            b = json.loads(req.post_data or '{}'); q = PINS.get(b.get('p_pin'))
            if not q or (b.get('p_quem') and b['p_quem'] != q): return resp({'erro': 'pin'})
            p = 'gerencia' if q in ('pai', 'mae') else 'funcionaria'
            return resp({'ok': True, 'token': 'tk-' + q, 'quem': q, 'perfil': p, 'expira_em': '2099-01-01T00:00:00Z'})
        if cam == '/rest/v1/rpc/sessao_quem': return resp((h.get('x-nave-sessao') or '').replace('tk-', '') or None)
        if cam == '/rest/v1/rpc/pin_sair': return resp(True)
        if cam == '/rest/v1/pessoas_pin':
            if v2 and 'sal' in u: return resp({'code': '42501', 'message': 'permission denied for table pessoas_pin'}, 403)
            return resp([{'id': q, 'sal': 'ab', 'hash': hashlib.sha256(('ab:' + p).encode()).hexdigest(), 'atualizado_em': '2026-12-01T00:00:00Z'} for p, q in PINS.items()])
        if cam == '/rest/v1/rpc/proxima_os': return resp(41)
        if cam == '/rest/v1/rpc/ges_estoque': return resp(CUSTO)
        if cam.startswith('/rest/v1/rpc/'): return resp({})
        if req.method == 'GET': return resp([])
        return resp(None, 201)
    return rota

def contexto(nav, base, v2):
    ctx = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block', timezone_id='America/Sao_Paulo')
    ctx.route('**/*', rota_fabrica(base, v2))
    ctx.add_init_script("localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));"
                        "Date.now=(function(n){const d=Date.parse('2026-12-20T15:00:00-03:00')-n();return ()=>n()+d;})(Date.now.bind(Date));Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;};})();")
    return ctx

def limpa(t):
    t = re.sub(r'\d{4}-\d{2}-\d{2} \d{2}:\d{2}', '<data>', t)            # versão do build
    t = re.sub(r'há \d+ ?(s|min|h|d)\b', 'há <t>', t)
    return t.strip()

PASSOS_APP = [
    ('Fila / início', "renderFila(); show('fila');", '#s-fila'),
    ('Lista de OS', "show('os'); renderOS();", '#s-os'),
    ('Detalhe da 1ª OS (com fichas)', "abrirOS((S.regs.find(r=>r.fichas&&r.fichas.length)||S.regs[0]).os);", '#s-osd'),
    ('Detalhe de OS entregue', "abrirOS((S.regs.find(r=>r.etapa===4)||S.regs[1]).os);", '#s-osd'),
    ('Clientes', "show('cli'); try{renderCli()}catch(e){};", '#s-cli'),
    ('Mais', "show('mais'); try{renderMais()}catch(e){};", '#s-mais'),
    ('Pendências', "show('pend');", '#s-pend'),
    ('Orçamentos/produtos', "show('prod'); try{renderOrcs()}catch(e){};", '#s-prod'),
    ('Nova venda (número da OS)', "novaVenda(EQUIPE[0]); document.getElementById('s-venda').dataset.os=S.os;", '#s-venda'),
]
def roda_app(nav, base, v2):
    ctx = contexto(nav, base, v2); pg = ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500); pg.evaluate('carregaPins()'); pg.wait_for_timeout(400)
    # entra com o PIN da Juliana pela tela de entrada
    pg.evaluate('abreEntrada()'); pg.click('#enBt')
    for d in '1470': pg.click('#enKp button[data-k="%s"]' % d)
    pg.wait_for_timeout(1500); quem = pg.evaluate('S.sess&&S.sess[0]')
    pg.evaluate('S.regs=[]; seedExemplo(); grava&&grava();')
    out = {'entrou como': quem, 'OS de exemplo': pg.evaluate('S.regs.length')}
    for nome, js, sel in PASSOS_APP:
        try:
            pg.evaluate(js); pg.wait_for_timeout(350)
            el = pg.query_selector(sel); out[nome] = limpa(el.inner_text() if el else '(tela não encontrada)')
            if nome.startswith('Nova venda'): out[nome] += ' | OS=' + pg.evaluate('S.os')
        except Exception as e: out[nome] = 'ERRO: ' + str(e)[:150]
    # comissão/totais calculados pelo app (sem tela): mesma soma nas duas versões
    out['Totais do mês (calculados)'] = pg.evaluate("JSON.stringify(S.regs.reduce((a,r)=>{a.n++;a.total=Math.round((a.total+(r.total||0))*100)/100;return a;},{n:0,total:0}))")
    pg.evaluate('sairSess()'); pg.wait_for_timeout(300); out['sair'] = 'sessão: ' + str(pg.evaluate('!!S.sess'))
    ctx.close(); return out, erros

TELAS_GES = ['inicio', 'painel', 'vendas', 'vivo', 'clientes', 'varejo', 'receitas', 'produtos', 'estoque', 'os', 'relatorios', 'financeiro', 'caixa', 'patrimonio',
             'comissoes', 'corrida', 'fluxo', 'horas', 'mexeu', 'equipe', 'atac', 'metas', 'pin', 'cadastros', 'acessos', 'fornecedores', 'triagem', 'escala', 'tarefas', 'notas', 'litzcam']
def roda_ges(nav, base, v2, pin='2580', quem_botao=None):
    ctx = contexto(nav, base, v2); pg = ctx.new_page(); erros = []; pg.on('pageerror', lambda e: erros.append(str(e)[:200]))
    if v2: ctx.add_init_script("localStorage.setItem('nave-servidor-v2','1')")
    pg.goto(base + 'gestao/index.html'); pg.wait_for_timeout(2500)
    if quem_botao: pg.click('#gesGate [data-eq="%s"]' % quem_botao)
    for d in pin: pg.click('#gesGate [data-k="%s"]' % d)
    pg.wait_for_timeout(2500); out = {'entrou': pg.query_selector('#gesGate') is None}
    for t in TELAS_GES:
        try:
            pg.evaluate("t => window.GESFX.abre(t)", t); pg.wait_for_timeout(500)
            el = pg.query_selector('#fx'); out[t] = limpa(el.inner_text()) if el else '(sem tela)'
        except Exception as e: out[t] = 'ERRO: ' + str(e)[:150]
    ctx.close(); return out, erros

with sync_playwright() as p:
    nav = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    sm, bm = servidor(DIR_MAIN); sb, bb = servidor(RAIZ)
    print('== APP — main × branch, banco atual (sem migração)')
    am, em = roda_app(nav, bm, False); ab, eb = roda_app(nav, bb, False)
    for k in am:
        compara('app', k, am[k], ab.get(k))
    ok(sorted(em) == sorted(eb), 'app · erros de página iguais (main %d, branch %d)' % (len(em), len(eb)))
    print('\n== GESTÃO (gerência) — main × branch, banco atual')
    gm, egm = roda_ges(nav, bm, False); gb, egb = roda_ges(nav, bb, False)
    for k in gm:
        compara('gestão', k, gm[k], gb.get(k))
    ok(sorted(egm) == sorted(egb), 'gestão · erros de página iguais (main %d, branch %d)' % (len(egm), len(egb)))
    print('\n== BRANCH com banco novo (sessão do servidor): mesmas telas, comparadas com a main no banco atual')
    av, ev = roda_app(nav, bb, True)
    for k in am:
        if k == 'Nova venda (número da OS)': continue
        compara('app (banco novo)', k, am[k], av.get(k))
    gv, egv = roda_ges(nav, bb, True)
    for k in gm: compara('gestão (banco novo)', k, gm[k], gv.get(k))
    ok(not ev and not egv, 'banco novo sem erros de página (%s %s)' % (ev[:2], egv[:2]))
    print('\n== Gestão modo Equipe (funcionária) — custo visível')
    qm, _ = roda_ges(nav, bm, False, pin='1470', quem_botao='juliana'); qv, eqv = roda_ges(nav, bb, True, pin='1470', quem_botao='juliana')
    ok(qm.get('estoque') == qv.get('estoque') and 'Estoque a custo\nR$ 813' in (qv.get('estoque') or ''), 'Equipe · Estoque com custo igual à main (custo R$ 813 visível)')
    for t in ('notas', 'os', 'clientes', 'produtos', 'receitas'): compara('Equipe', t, qm.get(t), qv.get(t))
    nav.close()
shutil.rmtree(DIR_MAIN, ignore_errors=True)
json.dump(linhas_rel, open(os.path.join(tempfile.gettempdir(), 'regressao.json'), 'w'), ensure_ascii=False)
print('\n%d verificações, %d diferença(s)' % (len(linhas_rel), falhas)); sys.exit(1 if falhas else 0)
