"""Monta o NAVE TESTE: cópia de HOMOLOGAÇÃO do app, da Gestão, do Painel e da Impressora, a partir das páginas já geradas pelo build.
- Troca o endereço e a chave pública do Supabase pelos do ambiente de teste e PARA se sobrar qualquer referência à produção.
- Põe a camada de teste (camada.js) antes de todo o código: trava de rede, sem nota/IA/WhatsApp, identificação visual, internet ruim de mentira.
- O próprio navegador também barra (CSP): a página só pode falar com o banco de teste.
- Ícone e nome diferentes ("NAVE TESTE"). Escreve FORA do repositório: nada disso entra na publicação oficial.
Uso: NAVE_HOMOLOG_REF=<projeto de teste> NAVE_HOMOLOG_CHAVE=<chave publicável de teste> [NAVE_APP=pasta da versão] [NAVE_ORIGEM="PR 9"] [NAVE_BASE_URL=/nave-homolog/] python3 testes/homolog/monta_homolog.py [destino]"""
import json, os, re, sys, shutil, struct, zlib
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.environ.get('NAVE_APP') or os.path.dirname(os.path.dirname(AQUI)))
PROD_REF = 'ypysfxtfwxjsnwfktivj'
PROD_CHAVE = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11'
ref = os.environ.get('NAVE_HOMOLOG_REF', '').strip(); chave = os.environ.get('NAVE_HOMOLOG_CHAVE', '').strip(); base = os.environ.get('NAVE_BASE_URL', '/nave-homolog/')
destino = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '/tmp/nave-homolog')
if not re.fullmatch(r'[a-z0-9]{20}', ref) or ref == PROD_REF: sys.exit('PARADO: NAVE_HOMOLOG_REF ausente, inválido ou igual ao projeto real.')
if not re.fullmatch(r'sb_publishable_[\w-]+', chave) or chave == PROD_CHAVE: sys.exit('PARADO: NAVE_HOMOLOG_CHAVE ausente, igual à chave real ou não é uma chave publicável.')
if any(destino == r or destino.startswith(r + os.sep) for r in (RAIZ, os.path.dirname(os.path.dirname(AQUI)))): sys.exit('PARADO: o destino não pode ficar dentro do repositório (seria publicado).')
if not re.fullmatch(r'/([\w-]+/)*', base): sys.exit('PARADO: NAVE_BASE_URL inválida.')
versao = open(os.path.join(RAIZ, 'versao.txt'), encoding='utf8').read().strip(); origem = re.sub(r'[^\w ./·-]', '', os.environ.get('NAVE_ORIGEM', 'cópia local'))[:80]
CFG = json.dumps({'ref': ref, 'versao': versao, 'origem': origem}, ensure_ascii=False)
CAMADA = open(os.path.join(AQUI, 'camada.js'), encoding='utf8').read().replace('__CFG__', CFG)
if '</script' in CAMADA: sys.exit('PARADO: camada.js não pode ter fechamento de script.')
CSP = ('<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' blob: data: https://%s.supabase.co wss://%s.supabase.co; form-action \'self\'; frame-src \'self\' blob: data:">' % (ref, ref))
PAGINAS = ['index.html', 'gestao/index.html', 'gestao/painel/index.html', 'impressora.html']
def limpa(t, p):
    t = t.replace('https://' + PROD_REF + '.supabase.co', 'https://' + ref + '.supabase.co').replace(PROD_CHAVE, chave).replace("'/gestao/'", "'" + base + "gestao/'")
    if PROD_REF in t or PROD_CHAVE in t: sys.exit('PARADO: sobrou referência à produção em ' + p)
    return t
def grava(p, b):
    d = os.path.join(destino, p); os.makedirs(os.path.dirname(d), exist_ok=True); open(d, 'wb').write(b if isinstance(b, bytes) else b.encode('utf8'))
def icone(n): # quadrado vermelho com um "T" branco
    lin = b''
    for y in range(n):
        lin += b'\0' + b''.join(b'\xff\xff\xff' if (.22 < y / n < .38 and .2 < x / n < .8) or (.42 < x / n < .58 and .22 < y / n < .8) else b'\xd5\0\0' for x in range(n))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(lin, 9)) + ch(b'IEND', b'')
shutil.rmtree(destino, ignore_errors=True)
for p in PAGINAS:
    o = os.path.join(RAIZ, p)
    if not os.path.exists(o): sys.exit('PARADO: falta ' + p)
    t, n = re.subn(r'(<head[^>]*>)', lambda m: m.group(1) + '<meta name="robots" content="noindex">' + CSP + '<script>' + CAMADA + '</script>', limpa(open(o, encoding='utf8').read(), p), count=1)
    if n != 1: sys.exit('PARADO: a camada de teste não entrou em ' + p)
    grava(p, t); print('ok', p)
for b, _, arqs in os.walk(RAIZ): # auxiliares: imagens, manifestos, sw.js, versao.txt (nunca o programa da impressora do PC, que fala com a produção)
    rel = os.path.relpath(b, RAIZ)
    if rel.split(os.sep)[0] in ('.git', '.github', 'fonte', 'supabase', 'testes'): continue
    for a in arqs:
        p = os.path.normpath(os.path.join(rel, a)); x = a.lower()
        if p in PAGINAS or not x.endswith(('.png', '.webmanifest', '.js', '.svg', '.ico', 'versao.txt')): continue
        d = open(os.path.join(b, a), 'rb').read()
        if x.endswith('.png'):
            if x.startswith(('icone', 'apple', 'icon')): d = icone(struct.unpack('>I', d[16:20])[0])
        else:
            d = limpa(d.decode('utf8'), p)
            if x.endswith('.webmanifest'): m = json.loads(d); m.update(name='NAVE TESTE' + (' Gestão' if 'gestao' in p else ''), short_name='TESTE' + (' Gestão' if 'gestao' in p else ''), background_color='#D50000', theme_color='#D50000'); d = json.dumps(m, ensure_ascii=False)
        grava(p, d)
c = open(os.path.join(AQUI, 'central.html'), encoding='utf8').read().replace('__CFG__', CFG); grava('central.html', limpa(c, 'central.html'))
grava('sobre.json', CFG); grava('.nojekyll', ''); grava('robots.txt', 'User-agent: *\nDisallow: /\n')
for b, _, arqs in os.walk(destino):
    for a in arqs:
        if PROD_REF.encode() in open(os.path.join(b, a), 'rb').read(): sys.exit('PARADO: referência à produção em ' + a)
print('NAVE TESTE montado em', destino, '·', versao, '·', origem)
