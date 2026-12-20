"""Monta o NAVE: troca __DATA__/__LOGO__, embute a camada de nuvem e gera
   - saida/nave-otica-venda.html (arquivo único, para o PC e o Expo)
   - site/ (versão publicada em app.navelitz.com.br, com app instalável e offline)"""
import os, shutil, sys, hashlib, time
A=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(A)
src=open(os.path.join(R,'src','venda.src.html'),encoding='utf8').read()
data=open(os.path.join(A,'dados','data.js'),encoding='utf8').read()
logo=open(os.path.join(A,'dados','logo-cor.b64')).read().strip()
nuvem=open(os.path.join(R,'src','nave-nuvem.js'),encoding='utf8').read()
versao=time.strftime('%Y-%m-%d %H:%M')
html=src.replace('__DATA__',data).replace('__LOGO__',logo).replace('__VERSAO__',versao)
cab=open(os.path.join(R,'src','cabecalho-pwa.html'),encoding='utf8').read()
html=html.replace('<!--NAVE-NUVEM-->','<script>\n'+nuvem+'\n</script>',1)
cupom=open(os.path.join(R,'src','cupom.js'),encoding='utf8').read()  # 19/12/2026: cupom fiscal (mesma tela no app e na gestão)
html=html+'\n<script>\n'+cupom+'\n</script>'
# 16/12/2026: confere a sintaxe de todo o JavaScript antes de publicar (um erro travou a tela do PIN)
# auditoria 20/12/2026: a conferência agora roda ANTES de gravar qualquer arquivo (antes gravava o index.html quebrado e só
# depois parava) e o build PARA se o node não estiver instalado (antes pulava a conferência em silêncio).
def confere_sintaxe(pagina):
    import re, subprocess, tempfile, shutil as _sh
    if not _sh.which('node'): raise SystemExit('ERRO: node não encontrado — sem ele não dá para conferir a sintaxe. NÃO publique.')
    for _i, _js in enumerate(re.findall(r'<script>(.*?)</script>', pagina, re.S)):
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf8') as _f: _f.write(_js)
        _r = subprocess.run(['node', '--check', _f.name], capture_output=True, text=True)
        os.unlink(_f.name)
        if _r.returncode: raise SystemExit('ERRO DE SINTAXE no script %d — NÃO publique:\n%s' % (_i, _r.stderr[:1500]))
os.makedirs(os.path.join(R,'saida'),exist_ok=True)
site=os.path.join(os.path.dirname(R),'') if os.environ.get('NAVE_REPO') else os.path.join(R,'site'); os.makedirs(site,exist_ok=True)
pagina=('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><script>window.NAVE_VERSAO='+repr(versao)+';</script>'
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'
  + cab + '</head><body>' + html + '</body></html>')
confere_sintaxe(pagina)
open(os.path.join(R,'saida','nave-otica-venda.html'),'w',encoding='utf8').write(html)
open(os.path.join(site,'index.html'),'w',encoding='utf8').write(pagina)
for f in os.listdir(os.path.join(R,'publico')): shutil.copy(os.path.join(R,'publico',f),site)
open(os.path.join(site,'nave-nuvem.js'),'w',encoding='utf8').write(nuvem)  # usado pela página da impressora (impressora.html)
sw=open(os.path.join(site,'sw.js'),encoding='utf8').read().replace('__VERSAO__',hashlib.md5(html.encode()).hexdigest()[:8])
open(os.path.join(site,'sw.js'),'w',encoding='utf8').write(sw)
open(os.path.join(site,'versao.txt'),'w',encoding='utf8').write(versao)  # o app compara e se atualiza sozinho
print('ok', versao, len(html)//1024, 'KB')
