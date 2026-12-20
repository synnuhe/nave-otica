"""Monta app.navelitz.com.br/gestao/painel/ (Painel claro, 14/12/2026).  python fonte/gestao/build_painel.py"""
import os, re
R = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(R, '..', '..'))
h = open(os.path.join(R, 'painel.src.html'), encoding='utf8').read()
nuv = open(os.path.join(RAIZ, 'fonte', 'src', 'nave-nuvem.js'), encoding='utf8').read()
a = "guardarSessao(await auth('token?grant_type=password', { email: email, password: senha })); avisar(); sincronizar();"
if a not in nuv: raise SystemExit('nave-nuvem.js mudou: conferir o login do painel')
nuv = nuv.replace(a, "guardarSessao(await auth('token?grant_type=password', { email: email, password: senha })); avisar();")
ges = open(os.path.join(R, 'gestao.src.js'), encoding='utf8').read()
m = re.search(r'  function sha256\(m\)\{.*?\n    return H\.map\(function\(x\)\{return \(x>>>0\)\.toString\(16\)\.padStart\(8,\'0\'\);\}\)\.join\(\'\'\);\}', ges, re.S)
if not m: raise SystemExit('sha256 não achado')
h = h.replace('/*NUVEM*/', nuv, 1).replace('/*SHA*/', m.group(0), 1)
# auditoria 21/12/2026 (BLD-03): o painel não conferia a sintaxe; agora confere ANTES de gravar e para se faltar o node
import subprocess, tempfile, shutil as _sh
if not _sh.which('node'): raise SystemExit('ERRO: node não encontrado — sem ele não dá para conferir a sintaxe do painel. NÃO publique.')
for _i, _js in enumerate(re.findall(r'<script>(.*?)</script>', h, re.S)):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf8') as _f: _f.write(_js)
    _r = subprocess.run(['node', '--check', _f.name], capture_output=True, text=True); os.unlink(_f.name)
    if _r.returncode: raise SystemExit('ERRO DE SINTAXE no script %d do painel — NÃO publique:\n%s' % (_i, _r.stderr[:1500]))
os.makedirs(os.path.join(RAIZ, 'gestao', 'painel'), exist_ok=True)
open(os.path.join(RAIZ, 'gestao', 'painel', 'index.html'), 'w', encoding='utf8').write(h)
import shutil
shutil.copy(os.path.join(RAIZ,'fonte','publico','logo-litz.png'), os.path.join(RAIZ,'gestao','painel','logo-litz.png'))
print('ok painel', len(h) // 1024, 'KB')
