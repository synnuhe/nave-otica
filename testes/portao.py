#!/usr/bin/env python3
"""Portão de testes da NAVE (Guardian, 23/12/2026). Roda todas as suítes e SAI COM ERRO se qualquer uma falhar.

Por que existe: o rodar-tudo.sh antigo passava cada teste por "| tail". No shell, o resultado de "teste | tail" é o do tail,
que sempre dá certo: um teste reprovado não parava o roteiro nem mudava o código de saída.

Uso:  python3 testes/portao.py                 roda tudo (antes de publicar)
      python3 testes/portao.py --publicado     + confere que os arquivos publicados saíram da fonte deste commit (usado no GitHub)
      python3 testes/portao.py --digitais      mostra a impressão digital das áreas que exigem autorização (testes/liberacoes.json)
      python3 testes/portao.py --so nota,nuvem roda só essas suítes (nunca vale como aprovação)
Resultado de cada suíte: APROVADO, REPROVADO ou NAO EXECUTADO. "Não executado" nunca aparece como aprovado.
Aqui nada toca o banco real: as páginas rodam com o Supabase bloqueado ou simulado."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, time
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(RAIZ)
PY = sys.executable; NODE = ['node', '--experimental-strip-types']
SUITES = [
    ('build-app', [PY, 'fonte/build/build.py']), ('build-gestao', [PY, 'fonte/gestao/build_gestao.py']), ('build-painel', [PY, 'fonte/gestao/build_painel.py']),
    ('nota', NODE + ['supabase/functions/nfe/teste.mjs']), ('nota-montador', NODE + ['testes/nfe-monta-auditoria.test.mjs']), ('nota-funcao', NODE + ['testes/nfe-funcao.test.mjs']),
    ('nuvem', ['node', 'testes/nuvem-auditoria.test.mjs']), ('nuvem-rede', ['node', 'testes/nuvem-rede.test.mjs']), ('rede-ruim', [PY, 'testes/rede_ruim.py']),
    ('carga', [PY, 'testes/carga_paginas.py']), ('numero-os', [PY, 'testes/fluxo_numero_os.py']), ('pin', [PY, 'testes/fluxo_pin.py']), ('nomes', [PY, 'testes/xss_nomes.py']),
    ('fiscal-telas', [PY, 'testes/fiscal_telas.py']), ('acessorios', [PY, 'testes/acessorios.py']), ('venda-cancelada', [PY, 'testes/venda_cancelada.py']),
    ('dois-aparelhos', [PY, 'testes/venda_dois_aparelhos.py']), ('trofeu', [PY, 'testes/trofeu_meta.py']), ('os-sem-limite', [PY, 'testes/os_sem_limite.py']), ('regressao', [PY, 'testes/regressao_main_vs_branch.py']),
    ('impressao', [PY, 'fonte/impressao-assinada/teste_assinatura.py']),
]
BANCO = [('banco-seguranca', [PY, 'testes/banco/teste_seguranca.py']), ('banco-adversarial', [PY, 'testes/banco/teste_adversarial.py']), ('banco-os', [PY, 'testes/banco/teste_os_sem_limite.py']), ('banco-espaco', [PY, 'testes/volume/projeta_historico.py']), ('banco-copia', [PY, 'testes/banco/teste_copia.py'])]
SUITES += [('homologacao', [PY, 'testes/homologacao.py'])]  # 28/12/2026: a cópia de teste nunca alcança produção, nota fiscal ou cliente
SUITES += [('historico', [PY, 'testes/historico_banco.py'])]  # 29/12/2026, BD-024: uma gravação = uma linha no histórico (Postgres descartável)
NAO_SAO_SUITES = {'testes/portao.py', 'testes/portao_negativo.py'}
LIMITE = int(os.environ.get('NAVE_LIMITE_S', '600'))
args = sys.argv[1:]; so = None
if '--so' in args: so = set(args[args.index('--so') + 1].split(','))
publicado = '--publicado' in args
resultado = []; logs = tempfile.mkdtemp(prefix='nave-portao-')

def marca(nome, estado, motivo='', t=0):
    resultado.append((nome, estado, motivo)); print('%-14s %-18s %4ds  %s' % (estado, nome, t, motivo), flush=True)

def roda(nome, cmd):
    if not os.path.exists(cmd[-1]): return marca(nome, 'REPROVADO', 'arquivo do teste não existe: ' + cmd[-1])
    t0 = time.time(); env = dict(os.environ, NAVE_REPO='1', PYTHONIOENCODING='utf-8')
    try: r = subprocess.run(cmd, capture_output=True, text=True, errors='replace', timeout=LIMITE, env=env); cod, saida = r.returncode, r.stdout + r.stderr
    except subprocess.TimeoutExpired: cod, saida = 'tempo esgotado', ''
    open(os.path.join(logs, nome + '.log'), 'w', encoding='utf-8').write(saida)
    if cod == 0 and not saida.strip(): cod = 'terminou sem escrever nada'
    marca(nome, 'APROVADO' if cod == 0 else 'REPROVADO', '' if cod == 0 else 'saída: %s' % cod, int(time.time() - t0))
    if cod != 0:
        linhas = [l for l in saida.splitlines() if ' HTTP/1.1" ' not in l]
        ruins = [l for l in linhas if re.search(r'FALH|DIFERENTE|Error|ERRO', l)] or linhas[-8:]
        for l in ruins[:12]: print('      ' + l[:220])

def git(*a): return subprocess.run(['git', *a], capture_output=True, text=True).stdout

def orfaos():
    """Teste novo que ninguém ligou ao portão é teste que não protege nada."""
    usados = {c[-1] for _, c in SUITES + BANCO} | NAO_SAO_SUITES
    achados = {'testes/' + f for f in os.listdir('testes') if f.endswith('.py') or f.endswith('.test.mjs')}
    soltos = sorted(achados - usados)
    marca('testes-ligados', 'REPROVADO' if soltos else 'APROVADO', 'fora do portão: ' + ', '.join(soltos) if soltos else '')

def confere_publicado():
    """Os arquivos que o site serve têm de ser os gerados pela fonte deste commit (fora a data do build)."""
    semdata = lambda b: re.sub(rb'\d{4}-\d\d-\d\d \d\d:\d\d', b'<data>', b)
    velhos = []
    for f in git('diff', '--name-only', 'HEAD').split():
        antes = subprocess.run(['git', 'show', 'HEAD:' + f], capture_output=True).stdout
        if not os.path.exists(f) or semdata(antes) != semdata(open(f, 'rb').read()): velhos.append(f)
    marca('publicado=fonte', 'REPROVADO' if velhos else 'APROVADO', 'refazer o build e commitar: ' + ', '.join(velhos[:6]) if velhos else '')

def confere_sql():
    """Mudança de banco só passa com a prova do teste em homologação, amarrada ao conteúdo exato do arquivo."""
    base = os.environ.get('NAVE_BASE') or 'origin/main'
    ref = git('merge-base', base, 'HEAD').strip()
    if ref == git('rev-parse', 'HEAD').strip(): ref = git('rev-parse', 'HEAD~1').strip()
    if not ref: return marca('banco-evidencia', 'REPROVADO', 'não achei o commit de comparação (%s)' % base)
    mudou = {f for f in (git('diff', '--name-only', '--diff-filter=d', ref) + git('ls-files', '--others', '--exclude-standard')).split() if re.match(r'supabase/(migrations|propostas)/.*\.sql$', f)}
    if not mudou: return marca('banco-evidencia', 'APROVADO', 'nenhum SQL mudou')
    prova = json.load(open('testes/evidencias-banco.json', encoding='utf-8'))
    faltam = [f for f in sorted(mudou) if prova.get(f, {}).get('sha256') != hashlib.sha256(open(f, 'rb').read()).hexdigest() or prova[f].get('resultado') != 'aprovado']
    marca('banco-evidencia', 'REPROVADO' if faltam else 'APROVADO', 'sem prova de teste em homologação: ' + ', '.join(faltam) if faltam else '%d arquivo(s) com prova' % len(mudou))

# Áreas em que mudança só passa com a autorização do Synnuhê registrada (regra de 23/12/2026, depois que a tela "XML do mês" foi ao ar
# de carona numa publicação da venda). testes/liberacoes.json guarda a impressão digital do conteúdo autorizado: mudou uma letra, volta a pedir.
AREAS = {
    'fiscal': ('supabase/functions/nfe/', 'fonte/src/cupom.js'),
    'gestao': ('fonte/gestao/fluxo.js',),
    'seguranca': ('supabase/functions/ia-', 'supabase/functions/litzcam-upload/', 'fonte/src/nave-nuvem.js', '.github/', 'testes/portao', 'testes/regressao_main_vs_branch.py', 'testes/rodar-tudo.sh'),
}
def digital_area(area):
    arqs = sorted({f for f in git('ls-files', '--cached', '--others', '--exclude-standard').splitlines() if f.startswith(AREAS[area]) and os.path.isfile(f)})
    h = hashlib.sha256()
    for f in arqs: h.update(f.encode() + b'\0' + hashlib.sha256(open(f, 'rb').read()).digest())
    return h.hexdigest()

def confere_liberacoes():
    lib = json.load(open('testes/liberacoes.json', encoding='utf-8'))
    faltam = [a for a in AREAS if lib.get(a, {}).get('digital') != digital_area(a) or not lib[a].get('autorizacao', '').strip()]
    marca('liberacoes', 'REPROVADO' if faltam else 'APROVADO', 'área alterada sem autorização do Synnuhê registrada: ' + ', '.join(faltam) if faltam else 'fiscal, gestão e segurança conferem com o autorizado')

if '--digitais' in args: print(json.dumps({a: digital_area(a) for a in AREAS}, indent=2)); sys.exit(0)
nomes = {n for n, _ in SUITES + BANCO} | {'testes-ligados', 'publicado=fonte', 'banco-evidencia', 'liberacoes'}
if so and so - nomes: sys.exit('Suíte desconhecida: ' + ', '.join(sorted(so - nomes)))
quer = lambda n: so is None or n in so
if quer('testes-ligados'): orfaos()
if quer('banco-evidencia'): confere_sql()
if quer('liberacoes'): confere_liberacoes()
for i, (n, c) in enumerate(SUITES):
    if quer(n): roda(n, c)
    if n == 'build-painel' and publicado and quer('publicado=fonte'): confere_publicado()
tem_banco = shutil.which('psql') and subprocess.run(['psql', '-U', 'postgres', '-h', '/var/run/postgresql', '-d', 'nave_teste', '-c', 'select 1'], capture_output=True).returncode == 0
for n, c in BANCO:
    if quer(n): roda(n, c) if tem_banco else marca(n, 'NAO EXECUTADO', 'sem a réplica local do banco (testes/banco/LEIA.md)')
rep = [r for r in resultado if r[1] == 'REPROVADO']; nao = [r for r in resultado if r[1] == 'NAO EXECUTADO']
print('\n%d aprovado(s), %d reprovado(s), %d não executado(s). Registros: %s' % (len(resultado) - len(rep) - len(nao), len(rep), len(nao), logs))
if not resultado: sys.exit('Nada foi testado: isso não é aprovação.')
if rep: print('PUBLICAÇÃO BLOQUEADA: ' + ', '.join(r[0] for r in rep)); sys.exit(1)
print('RODADA PARCIAL: não vale como aprovação para publicar.' if so else 'PORTÃO LIBERADO.')
