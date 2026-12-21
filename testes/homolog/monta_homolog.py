"""Monta uma cópia de HOMOLOGAÇÃO do app, da Gestão e do Painel a partir das páginas já geradas pelo build.
- Troca o endereço e a chave pública do Supabase pelos do ambiente de teste (nunca os da produção).
- Põe uma faixa vermelha fixa "HOMOLOGAÇÃO — DADOS FICTÍCIOS" em todas as páginas.
- Escreve FORA do repositório (padrão /tmp/nave-homolog): nada disso pode ser publicado pelo GitHub Pages.
- Desliga o service worker na cópia, para o navegador de teste nunca guardar a versão de teste no lugar da real.
Uso: NAVE_HOMOLOG_REF=<ref do projeto/branch de teste> NAVE_HOMOLOG_CHAVE=<chave publicável de teste> python3 testes/homolog/monta_homolog.py [destino]"""
import os, re, sys, shutil
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROD_REF = 'ypysfxtfwxjsnwfktivj'
PROD_CHAVE = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11'
ref = os.environ.get('NAVE_HOMOLOG_REF', '').strip(); chave = os.environ.get('NAVE_HOMOLOG_CHAVE', '').strip()
destino = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '/tmp/nave-homolog')
if not re.fullmatch(r'[a-z0-9]{20}', ref) or ref == PROD_REF: sys.exit('PARADO: NAVE_HOMOLOG_REF ausente, inválido ou igual ao projeto real.')
if not chave or chave == PROD_CHAVE: sys.exit('PARADO: NAVE_HOMOLOG_CHAVE ausente ou igual à chave real.')
if destino == RAIZ or destino.startswith(RAIZ + os.sep): sys.exit('PARADO: o destino não pode ficar dentro do repositório (seria publicado).')
FAIXA = ('<div id="naveHomolog" style="position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#C40000;color:#fff;'
         'font:800 13px/22px -apple-system,Segoe UI,sans-serif;text-align:center;letter-spacing:.5px;pointer-events:none">'
         'HOMOLOGAÇÃO — DADOS FICTÍCIOS — NÃO É A LOJA</div>')
SEM_SW = ('<script>try{if(navigator.serviceWorker){navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()));'
          'navigator.serviceWorker.register=()=>Promise.resolve({update(){},addEventListener(){},installing:null,waiting:null,active:null});}}catch(_){}</script>')
PAGINAS = ['index.html', 'gestao/index.html', 'gestao/painel/index.html', 'impressora.html', 'nave-nuvem.js']
shutil.rmtree(destino, ignore_errors=True)
for p in PAGINAS:
    o = os.path.join(RAIZ, p)
    if not os.path.exists(o): continue
    t = open(o, encoding='utf8').read()
    n = t.count(PROD_REF) + t.count(PROD_CHAVE)
    t = t.replace('https://' + PROD_REF + '.supabase.co', 'https://' + ref + '.supabase.co').replace(PROD_CHAVE, chave)
    if PROD_REF in t or PROD_CHAVE in t: sys.exit('PARADO: sobrou referência à produção em ' + p)
    if p.endswith('.html'):
        t = re.sub(r'(<head[^>]*>)', r'\1' + SEM_SW, t, count=1)
        t = re.sub(r'(<body[^>]*>)', r'\1' + FAIXA, t, count=1)
        if 'naveHomolog' not in t: sys.exit('PARADO: faixa de homologação não entrou em ' + p)
    d = os.path.join(destino, p); os.makedirs(os.path.dirname(d), exist_ok=True); open(d, 'w', encoding='utf8').write(t)
    print('ok', p, '(%d trocas)' % n)
# imagens e arquivos auxiliares (sem o sw.js)
for base, _, arqs in os.walk(RAIZ):
    rel = os.path.relpath(base, RAIZ)
    if rel.split(os.sep)[0] in ('.git', 'fonte', 'supabase', 'testes'): continue
    for a in arqs:
        if a == 'sw.js' or not a.lower().endswith(('.png', '.webmanifest', '.js', '.json', '.svg', '.ico')): continue
        d = os.path.join(destino, rel, a)
        if not os.path.exists(d): os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copy2(os.path.join(base, a), d)
print('cópia de homologação em', destino)
