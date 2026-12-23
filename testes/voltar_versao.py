#!/usr/bin/env python3
"""Ensaio do "Voltar versão" em ambiente isolado: nada é publicado e nenhum pedido sai para a internet.
1) As travas do pedido (testes/portao_voltar.sh), num clone descartável, com o GitHub imitado.
2) Um celular simulado, com HTTPS nesta máquina (nunca o endereço real): sai da versão nova, volta para a antiga e vai de novo para a nova,
   com venda aberta, coisa na fila e internet caída. Nada pode se perder."""
import functools, http.server, json, os, re, shutil, ssl, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); falhas = 0; W = tempfile.mkdtemp(prefix='nave-volta-')
ANTIGA = 'e859c7d036fedf1f36aec9ff7f69299593b64dc5'   # main de 23/12/2026 14h11: app de 22/12 23:09
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + str(m), flush=True); falhas += 0 if c else 1
def sh(a, cwd=RAIZ, **k): return subprocess.run(a, cwd=cwd, capture_output=True, text=True, **k)
def git(*a, cwd=RAIZ): return sh(['git', *a], cwd).stdout.strip()

# ---------- 1. travas ----------
C = os.path.join(W, 'clone'); sh(['git', 'clone', '-q', RAIZ, C]); BASE = git('rev-parse', 'origin/main') or git('rev-parse', 'HEAD')
sh(['git', 'fetch', '-q', RAIZ, BASE], C); sh(['git', 'update-ref', 'refs/remotes/origin/main', BASE], C)
B = os.path.join(W, 'bin'); os.mkdir(B); open(os.path.join(B, 'gh'), 'w').write('''#!/bin/bash
case "$2" in */check-runs*) [ "$F_PORTAO" = erro ] && exit 1; echo "$F_PORTAO";; */pages) echo "$F_PAGES";; */runs*) echo "$F_RODANDO";; *) exit 1;; esac
'''); os.chmod(os.path.join(B, 'gh'), 0o755)
def pede(**k):
    e = dict(os.environ, PATH=B + ':' + os.environ['PATH'], GITHUB_REPOSITORY='x/y', COMMIT=ANTIGA, CONFIRMA='VOLTAR', MOTIVO='ensaio isolado', F_PORTAO='success', F_PAGES='workflow', F_RODANDO='0'); e.update(k)
    shutil.rmtree(os.path.join(C, '_site'), ignore_errors=True); r = sh(['bash', os.path.join(RAIZ, 'testes/portao_voltar.sh')], C, env=e); return r.returncode, (r.stdout + r.stderr).strip().splitlines()[-1]
c, m = pede(); S = os.path.join(C, '_site'); ok(c == 0 and git('rev-parse', ANTIGA + ':index.html') == git('hash-object', os.path.join(S, 'index.html')) and not os.path.exists(os.path.join(S, '.github')), 'pedido certo: monta exatamente a versão pedida (%s)' % m)
VELHA = os.path.join(W, 'velha'); shutil.copytree(S, VELHA)
seg = next((l.split()[2] for l in git('rev-list', '--first-parent', '--merges', '--parents', BASE).splitlines()), None)
for nome, k in [('sem escrever VOLTAR', {'CONFIRMA': 'sim'}), ('sem motivo', {'MOTIVO': ''}), ('código curto', {'COMMIT': 'e859c7d'}), ('comando escondido no código', {'COMMIT': '$(id)'}), ('commit de ramo, que nunca foi a main', {'COMMIT': seg}), ('versão sem teste', {'F_PORTAO': 'null'}), ('versão com teste reprovado', {'F_PORTAO': 'failure'}),
                ('GitHub sem resposta', {'F_PORTAO': 'erro'}), ('Pages publicando direto da branch', {'F_PAGES': 'legacy'}), ('publicação da main em andamento', {'F_RODANDO': '1'}), ('versão que não entra no banco atual', {'COMMIT': git('rev-parse', 'd8e91e3')})]:
    c, m = pede(**k); ok(c != 0 and not (os.path.isdir(S) and nome.startswith(('sem ', 'código', 'comando', 'commit'))), 'recusa: %s → %s' % (nome, m[:130]))
y = open(os.path.join(RAIZ, '.github/workflows/voltar.yml'), encoding='utf-8').read()
ok('bash testes/portao_voltar.sh' in y and 'continue-on-error' not in y and y.index('portao_voltar.sh') < y.index('deploy-pages') and "github.ref == 'refs/heads/main'" in y, 'o botão do GitHub usa estas travas antes de publicar')

# ---------- 2. aparelho ----------
NOVA = os.path.join(W, 'nova'); os.mkdir(NOVA)
for f in git('ls-files').splitlines():
    if not f.startswith(('testes/', 'supabase/', '.github/', 'fonte/')): d = os.path.join(NOVA, f); os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copy(os.path.join(RAIZ, f), d)
ver = lambda d: open(os.path.join(d, 'versao.txt')).read().strip()
if ver(NOVA) == ver(VELHA): sys.exit('as duas versões são iguais: o ensaio não prova nada')
sh(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', W + '/k.pem', '-out', W + '/c.pem', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'])
no_ar = [NOVA]
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(s):
        if no_ar[0] is None: s.close_connection = True; return s.connection.close()      # servidor caiu: nem responde
        if no_ar[0] == 503: return s.send_error(503)
        super().do_GET()
    def translate_path(s, p): s.directory = no_ar[0]; return super().translate_path(p)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); x.load_cert_chain(W + '/c.pem', W + '/k.pem'); srv.socket = x.wrap_socket(srv.socket, server_side=True); threading.Thread(target=srv.serve_forever, daemon=True).start()
rede = [True]; EST = {}; REG = {}; SEQ = [6]; REL = [0]; SESSOES = []
def hora(): REL[0] += 1; return '2026-12-23T20:00:%02d.%03dZ' % (REL[0] // 1000 % 60, REL[0] % 1000)
def rota(route):
    q = route.request; u = q.url
    if u.startswith('https://localhost:') or u.startswith(('blob:', 'data:')): return route.continue_()
    if 'supabase.co' not in u or not rede[0]: return route.abort()
    r = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers={'access-control-allow-origin': '*'})
    if q.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
    cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; b = json.loads(q.post_data or '{}') if q.method == 'POST' else {}
    if cam == '/rest/v1/pessoas_pin': return r({'code': '42501', 'message': 'permission denied for table pessoas_pin'}, 403)      # como o banco atual responde
    if cam == '/rest/v1/estado':
        if q.method == 'POST': EST[b['chave']] = dict(b, atualizado_em=hora()); return r(None, 201)
        return r(sorted(EST.values(), key=lambda z: z['atualizado_em']) if 'chave=eq' not in u else [v for k, v in EST.items() if k in u.replace('%3A', ':')])
    if cam == '/rest/v1/registros':
        if q.method == 'POST': REG[b['os']] = {'os': b['os'], 'dados': b['dados'], 'atualizado_em': hora()}; return r(None, 201)
        return r({'message': 'coluna'}, 400) if 'versao_base' in u else r(list(REG.values()))
    if cam in ('/rest/v1/rpc/pin_entrar', '/rest/v1/rpc/pin_conferir'): return r({'ok': True, 'token': 'tk-juliana', 'quem': 'juliana', 'perfil': 'funcionaria', 'expira_em': '2099-01-01T00:00:00Z'} if b.get('p_pin') == '1470' else {'erro': 'pin'})
    if cam == '/rest/v1/rpc/sessao_quem': SESSOES.append(q.headers.get('x-nave-sessao')); return r((q.headers.get('x-nave-sessao') or '').replace('tk-', '') or None)
    if cam == '/rest/v1/rpc/proxima_os': SEQ[0] += 1; return r(SEQ[0])
    if cam.startswith('/rest/v1/rpc/'): return r(None)
    return r([]) if q.method == 'GET' else r(None, 201)
with sync_playwright() as pw:
    porta = srv.server_address[1]; ch = os.environ.get('CHROME', '/usr/bin/google-chrome')
    c = pw.chromium.launch_persistent_context(os.path.join(W, 'perfil'), executable_path=ch if os.path.exists(ch) else None, viewport={'width': 390, 'height': 844}, ignore_https_errors=True,
        args=['--no-sandbox', '--ignore-certificate-errors', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
    c.route('**/*', rota); c.add_init_script("if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}))")
    p = c.pages[0]; er = []; p.on('pageerror', lambda e: er.append(str(e))); e = p.evaluate; espera = p.wait_for_timeout
    p.goto('https://localhost:%d/' % porta); espera(2500); e('navigator.serviceWorker.ready.then(()=>1)'); p.reload(); espera(2500)
    versao = lambda: e('window.NAVE_VERSAO'); caches_ = lambda: e('caches.keys()'); ap = e('NaveNuvem.status().aparelho'); c0 = caches_()
    ok(versao() == ver(NOVA) and e('!!navigator.serviceWorker.controller'), 'aparelho na versão nova (%s), com o guardador ativo' % versao())
    e('abreEntrada()'); p.click('#enBt'); p.keyboard.type('1470'); espera(2200); e('novaVenda(S.sess)'); espera(700); o = e('S.os'); p.fill('#nome', 'CLIENTE EXEMPLO'); espera(3000)
    rede[0] = False; p.fill('#cpf', '52998224725'); espera(3000); fila = e('NaveNuvem.status().pendentes'); ok(fila > 0, 'internet do banco caiu no meio da venda %s: %d na fila' % (o, fila))
    no_ar[0] = VELHA; e("window.dispatchEvent(new Event('focus'))"); espera(4000); ok(versao() == ver(NOVA) and e('S.os') == o, 'versão voltou no servidor: quem está vendendo não é interrompida')
    p.reload(); espera(3500); ok(versao() == ver(VELHA), 'ao reabrir, o aparelho já está na versão antiga (%s)' % versao())
    st = e('NaveNuvem.status()'); ok(st['pendentes'] >= fila and st['aparelho'] == ap and st['logado'], 'fila, aparelho e login preservados: %d na fila' % st['pendentes'])
    rede[0] = True; e("window.dispatchEvent(new Event('online'))"); espera(9000); d = (EST.get('venda:' + o) or {}).get('dados') or {}
    ok(e('NaveNuvem.status().pendentes') == 0 and d.get('cliente') == 'CLIENTE EXEMPLO' and '52998224725' in re.sub(r'\D', '', json.dumps(d)), 'internet voltou: a versão antiga entregou tudo o que a nova tinha deixado na fila')
    e('abreEntrada()'); p.click('#enBt'); p.keyboard.type('1470'); espera(2500); ok(e('S.sess') is not None and 'tk-juliana' in json.dumps(e('Object.values(localStorage)')), 'entra com PIN na versão antiga, com a tabela de PINs fechada')
    ok(caches_() != c0 and len(caches_()) == 1, 'o guardador trocou o que estava salvo: %s → %s' % (c0, caches_()))
    no_ar[0] = None; p.reload(); espera(2500); ok(versao() == ver(VELHA), 'site fora do ar: abre a versão antiga guardada, nunca a defeituosa')
    if os.environ.get('NAVE_VER_503'): no_ar[0] = 503; p.reload(); espera(2500); print('INFO com erro 503 do site a tela mostra:', repr(p.inner_text('body')[:120]), '| app aberto:', e('typeof window.NAVE_VERSAO')); no_ar[0] = None; p.reload(); espera(2500)
    no_ar[0] = NOVA; e("window.dispatchEvent(new Event('focus'))"); espera(5000)
    if versao() != ver(NOVA): p.reload(); espera(3000)
    ok(versao() == ver(NOVA) and e('NaveNuvem.status().pendentes') == 0, 'depois da correção, o aparelho vai para a versão nova sozinho'); ok(not er, 'nenhum erro de tela: %s' % er[:2]); c.close()
srv.shutdown(); shutil.rmtree(W, ignore_errors=True)
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
