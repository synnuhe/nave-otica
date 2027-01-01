"""Ensaio da volta: aparelho usando a versão nova, SEM INTERNET e com alterações não enviadas, recebe a versão de retorno (branch recuperacao/volta-os-sem-limite).
Nada pode sumir: venda aberta, OS editada, OS nova, foto nova. Depois volta para a versão nova. Servidor simulado, tudo fictício.
Uso: VOLTA_DIR=<pasta da versão de retorno, com o build feito> python3 testes/volume/volta.py"""
import os, sys
RAIZ_ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); VOLTA = os.environ['VOLTA_DIR']; src = open(RAIZ_ + '/testes/os_sem_limite.py', encoding='utf-8').read()
src = src.replace('os.path.abspath(__file__)', repr(RAIZ_ + '/testes/os_sem_limite.py')); i = src.index('with sync_playwright() as pw:')
src = src[:i].replace("functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.environ.get('RAIZ_APP', RAIZ))", "lambda *a, **k: http.server.SimpleHTTPRequestHandler(*a, directory=PASTA[0], **k)")
src = src.replace("gera(2400, AG)", "gera(700, AG)").replace("srv.RequestHandlerClass.log_message = lambda *a: None", "http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None"); PASTA = [RAIZ_]; exec(src)
from gera_os import foto as F; import random; RR = random.Random(9); NOVA = F(RR, 'rosto'); NOVA2 = F(RR, 'rosto')
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox']); p, er = novo(nav)
    p.goto(base + 'index.html'); carregou(p); p.wait_for_function("localStorage.getItem('nave-hist-ok')==='1'"); entra(p); ok('OSJU9002' not in p.evaluate("S.regs.map(r=>r.os)"), 'versão nova: concluída antiga está só no banco')
    FO = json.loads(json.dumps(REG['OSJU9000']['dados'])); T['rede'] = False
    p.evaluate("""([n,m])=>{const a=S.regs.find(r=>r.os==='OSJU9000');ev2(a,'editada sem internet, sem abrir a foto');const b=S.regs.find(r=>r.os==='OSJU9001');b.fotos.push(n);ev2(b,'foto nova sem internet');
      const c=JSON.parse(JSON.stringify(b,(k,v)=>k==='fotos'||k==='recFotos'?[]:v));c.os='OSJU9500';c.sub=['OSJU9500HO1'];c.fichas[0].sub='OSJU9500HO1';c.fichas[0].os='OSJU9500';c.cli.nome='VENDA NOVA SEM INTERNET';c.data=Date.now();c.fotos=[m];S.regs.unshift(c);grava();}""", [NOVA, NOVA2])
    p.evaluate("novaVenda(S.sess)"); p.wait_for_timeout(500); p.fill('#nome', 'CLIENTE DA VENDA ABERTA'); p.wait_for_timeout(2500); aberta = p.evaluate("S.os"); p.evaluate("grava()"); p.wait_for_timeout(800)
    n = p.evaluate("NaveNuvem.status().pendentes"); ok(n >= 3, 'sem internet: %d alterações esperando para subir' % n); v0 = {o: REG[o]['versao'] for o in ('OSJU9000', 'OSJU9001')}
    PASTA[0] = VOLTA; p.goto(base + 'index.html?volta'); p.wait_for_timeout(4000); ve = p.evaluate("window.NAVE_VERSAO"); ok(p.evaluate("typeof HI==='undefined'"), 'entrou a versão de retorno (%s), ainda sem internet' % ve)
    ok(p.evaluate("NaveNuvem.status().pendentes") >= n, 'as alterações não enviadas continuam na fila: %d' % p.evaluate("NaveNuvem.status().pendentes"))
    ok(p.evaluate("o=>!!S.salvas[o]&&JSON.stringify(S.salvas[o]).includes('CLIENTE DA VENDA ABERTA')", aberta), 'a venda aberta continua no aparelho'); ok(p.evaluate("S.regs.some(r=>r.cli.nome==='VENDA NOVA SEM INTERNET')"), 'a OS feita sem internet continua no aparelho')
    T['rede'] = True; p.evaluate("NaveNuvem.sincronizar()"); p.wait_for_function("NaveNuvem.status().pronto&&!NaveNuvem.status().pendentes&&!localStorage.getItem('nave-hist-ok')", timeout=120000); p.wait_for_timeout(2500)
    d = REG['OSJU9000']['dados']; ok('sem abrir a foto' in json.dumps(d, ensure_ascii=False) and d['fotos'] == FO['fotos'] and d['recFotos'] == FO['recFotos'], 'com internet: a edição sobe e as fotos do banco ficam'); d = REG['OSJU9001']['dados']; ok(d['fotos'][-1] == NOVA and len(d['fotos']) == 2 and d['fotos'][0].startswith('data:image'), 'a foto tirada sem internet sobe, as antigas ficam')
    ok(REG.get('OSJU9500', {}).get('dados', {}).get('fotos') == [NOVA2], 'a OS nova sobe com a foto'); ok(not p.evaluate("NaveNuvem.recusados().length"), 'nenhum conflito nem recusa')
    ok(set(p.evaluate("S.regs.map(r=>r.os)")) >= set(REG), 'o aparelho volta a ter todas as %d OS, sem zerar nada' % len(REG)); entra(p); p.evaluate("S.aba='os';abrirOS('OSJU9002')"); p.wait_for_timeout(2000); ok(len(FTE(p)) == 2 and all(x[1] for x in FTE(p)), 'OS antiga abre com as fotos'); v = REG['OSJU9002']['versao']; p.evaluate("grava()"); p.wait_for_timeout(1000); ok(REG['OSJU9002']['versao'] == v, 'só abrir não regrava a OS')
    p.evaluate("(()=>{const r=S.regs.find(r=>r.os==='OSJU9002');ev2(r,'editada na versão de retorno');grava();})()"); p.wait_for_timeout(2000); d = REG['OSJU9002']['dados']; ok('versão de retorno' in json.dumps(d, ensure_ascii=False) and all(x.startswith('data:image') for x in d['fotos'] + d['recFotos']), 'editar na versão de retorno mantém as fotos')
    ok(not er, 'sem erro na tela %s' % er[:3]); PASTA[0] = RAIZ_; p.goto(base + 'index.html?nova'); carregou(p); p.wait_for_timeout(1500); ok({o for o, x in REG.items() if x['c']['aberta']} <= set(p.evaluate("S.regs.map(r=>r.os)")) and p.evaluate("o=>!!S.salvas[o]", aberta) and not er, 'e a versão nova pode voltar depois, com tudo no lugar %s' % er[:2]); nav.close()
print('\n%s' % ('TUDO CERTO' if not falhas else '%d FALHA(S)' % falhas)); os._exit(1 if falhas else 0)
