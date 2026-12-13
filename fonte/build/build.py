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
os.makedirs(os.path.join(R,'saida'),exist_ok=True)
open(os.path.join(R,'saida','nave-otica-venda.html'),'w',encoding='utf8').write(html)
site=os.path.join(os.path.dirname(R),'') if os.environ.get('NAVE_REPO') else os.path.join(R,'site'); os.makedirs(site,exist_ok=True)
pagina=('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><script>window.NAVE_VERSAO='+repr(versao)+';</script>'
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'
  + cab + '</head><body>' + html + '</body></html>')
open(os.path.join(site,'index.html'),'w',encoding='utf8').write(pagina)
for f in os.listdir(os.path.join(R,'publico')): shutil.copy(os.path.join(R,'publico',f),site)
open(os.path.join(site,'nave-nuvem.js'),'w',encoding='utf8').write(nuvem)  # usado pela página da impressora (impressora.html)
sw=open(os.path.join(site,'sw.js'),encoding='utf8').read().replace('__VERSAO__',hashlib.md5(html.encode()).hexdigest()[:8])
open(os.path.join(site,'sw.js'),'w',encoding='utf8').write(sw)
open(os.path.join(site,'versao.txt'),'w',encoding='utf8').write(versao)  # o app compara e se atualiza sozinho
print('ok', versao, len(html)//1024, 'KB')
