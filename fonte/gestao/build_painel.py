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
os.makedirs(os.path.join(RAIZ, 'gestao', 'painel'), exist_ok=True)
open(os.path.join(RAIZ, 'gestao', 'painel', 'index.html'), 'w', encoding='utf8').write(h)
import shutil
shutil.copy(os.path.join(RAIZ,'fonte','publico','logo-litz.png'), os.path.join(RAIZ,'gestao','painel','logo-litz.png'))
print('ok painel', len(h) // 1024, 'KB')
