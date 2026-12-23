#!/usr/bin/env python3
"""Prova de que o portão barra (Guardian, 23/12/2026). Numa CÓPIA do projeto, planta uma falha por vez e exige que o portão reprove.
Se uma falha plantada passar, este teste falha. Nada é alterado no projeto nem no banco. Uso: python3 testes/portao_negativo.py [--rapido]"""
import os, shutil, subprocess, sys, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PY = sys.executable; rapido = '--rapido' in sys.argv; falhas = 0
def troca(f, a, b):
    def faz(d):
        p = os.path.join(d, f); s = open(p, encoding='utf-8').read(); assert a in s, 'trecho não achado em %s: %s' % (f, a); open(p, 'w', encoding='utf-8').write(s.replace(a, b, 1))
    return faz
def cria(f, txt): return lambda d: open(os.path.join(d, f), 'w', encoding='utf-8').write(txt)
CASOS = [
    ('controle: sem falha plantada, passa', None, 'nota,nota-montador,nota-funcao,nuvem,testes-ligados,banco-evidencia,liberacoes,build-app', True),
    ('fiscal: cancelamento da nota aceito depois de 30 minutos', troca('supabase/functions/nfe/monta.ts', '<= 30 * 60e3', '<= 90 * 60e3'), 'nota', False),
    ('dinheiro: arredondamento dos centavos errado', troca('supabase/functions/nfe/monta.ts', 'Math.round((Math.abs(n) * 100 + 1e-7)) / 100', 'Math.floor(Math.abs(n) * 10) / 10'), 'nota,nota-montador', False),
    ('venda: aparelho deixa de mandar a versão da OS (sobrescreve a venda da colega)', troca('fonte/src/nave-nuvem.js', 'if (vb !== null) corpo.versao_base = vb;', ''), 'nuvem', False),
    ('código com erro de sintaxe', troca('fonte/src/venda.src.html', '</script>', '\nfunction quebrada( {\n</script>'), 'build-app', False),
    ('arquivo publicado diferente da fonte', troca('fonte/src/venda.src.html', 'Nada na venda ainda', 'Nada na venda por ora'), 'build-app,build-gestao,build-painel,publicado=fonte', False),
    ('teste novo esquecido fora do portão', cria('testes/novo.test.mjs', 'process.exit(0)'), 'testes-ligados', False),
    ('teste que quebra no meio', cria('testes/nuvem-auditoria.test.mjs', "throw new Error('quebrou')"), 'nuvem', False),
    ('teste que não testa nada', cria('testes/nuvem-auditoria.test.mjs', ''), 'nuvem', False),
    ('migração de banco sem prova em homologação', cria('supabase/propostas/SEM_PROVA.sql', 'select 1;'), 'banco-evidencia', False),
    ('mudança fiscal de carona, sem autorização registrada', troca('supabase/functions/nfe/monta.ts', '<= 30 * 60e3', '<=  30 * 60e3'), 'liberacoes', False),
    ('função nova na Gestão de carona (o caso do XML do mês)', troca('fonte/gestao/fluxo.js', 'XML do mês', 'XML do ano'), 'liberacoes', False),
    ('alguém desliga o portão no GitHub', cria('.github/workflows/portao.yml', 'name: vazio'), 'liberacoes', False),
]
if not rapido: CASOS.append(('tela alterada sem registro de aprovação', troca('fonte/src/venda.src.html', 'Nada na venda ainda', 'Venda paga'), 'build-app,regressao', False))
for nome, planta, suites, deve_passar in CASOS:
    d = tempfile.mkdtemp(prefix='nave-neg-'); alvo = os.path.join(d, 'nave')
    try:
        shutil.copytree(RAIZ, alvo, symlinks=True)
        if planta: planta(alvo)
        r = subprocess.run([PY, 'testes/portao.py', '--publicado', '--so', suites], cwd=alvo, capture_output=True, text=True)
        passou = r.returncode == 0; certo = passou == deve_passar; falhas += not certo
        print('%s %s -> portão %s (saída %d)' % ('ok    ' if certo else 'FALHOU', nome, 'liberou' if passou else 'BARROU', r.returncode), flush=True)
        if not certo: print(r.stdout[-1500:] + r.stderr[-500:])
    finally: shutil.rmtree(d, ignore_errors=True)
print('\nTODAS AS FALHAS PLANTADAS FORAM BARRADAS' if not falhas else '\n%d CASO(S) ERRADO(S)' % falhas); sys.exit(1 if falhas else 0)
