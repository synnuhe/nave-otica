# Executado por testes/os_sem_limite.py quando VOLUME_API aponta para um PostgREST com OS fictícias: abre o app e a Gestão de verdade e mede.
# processador 4x mais lento (VOLUME_CPU), para se aproximar de um iPhone antigo
n = int(os.environ.get('VOLUME_N', '0')); p, er = novo(nav); p.set_default_timeout(900000); cdp = p.context.new_cdp_session(p); cdp.send('Emulation.setCPUThrottlingRate', {'rate': int(os.environ.get('VOLUME_CPU', '4'))}); t = time.time(); p.goto(base + 'index.html')
try: carregou(p, int(os.environ.get('VOLUME_ESPERA', '240'))); seg = round(time.time() - t, 1)
except Exception: seg = None
L = p.evaluate("[S.regs.length, Math.round((localStorage.getItem('nave-base-v1')||'').length/1024), performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):0, !!S.gravaErro]")
p.evaluate("grava()"); g_ = p.evaluate("(()=>{const t=performance.now();for(let i=0;i<3;i++)grava();return Math.round((performance.now()-t)/3)})()"); o_ = p.evaluate("(()=>{S.osEtapa=1;const t=performance.now();renderOS();return Math.round(performance.now()-t)})()")
b_ = sum(x[1] for x in med.get('api registros', [])) // 1024
print('MEDIDA app %s' % json.dumps({'os_no_banco': n, 'abrir_1a_vez_s': seg, 'os_no_aparelho': L[0], 'baixado_KB': b_, 'guardado_KB': L[1], 'memoria_MB': L[2], 'memoria_cheia': L[3], 'gravar_ms': g_, 'lista_ms': o_, 'erros': er[:2]}))
if seg is not None and 'comB' in open(os.path.join(os.environ.get('RAIZ_APP', RAIZ), 'index.html'), encoding='utf-8').read():
    nf = (lambda: sum(x[1] for x in med.get('api os_fotos', [])) // 1024); M = lambda: p.evaluate("(async()=>{const e=await navigator.storage.estimate();window.gc&&gc();return [Math.round(performance.memory.usedJSHeapSize/1048576),Math.round(e.usage/1048576),FOTOS.size]})()")
    entra(p); print('MEDIDA antes das fotos [memória MB, disco MB, fotos na memória]', M()); L = p.evaluate("S.regs.filter(r=>(r.fotos||[]).length&&r.etapa<4).slice(0,40).map(r=>r.os)"); t = time.time()
    for o in L: p.evaluate('o=>{S.aba="os";show("osd");abrirOS(o)}', o); p.wait_for_function("!document.querySelector('#osd [data-ftx]')")
    print('MEDIDA abrir %d OS com foto: %.2f s cada, %d KB de foto por OS' % (len(L), (time.time() - t) / max(1, len(L)), nf() // max(1, len(L))), M()); p.evaluate('S.osAberta=null;show("os");fotosSolta()'); p.wait_for_timeout(1000); print('MEDIDA depois de sair delas', M())
    t = time.time(); p.reload(); carregou(p); print('MEDIDA abrir de novo %.1f s' % (time.time() - t))
    entra(p); aba(p, 4); print('MEDIDA Entregue', conta(p, 4)); p.evaluate("$('osq').value='joao conc'"); aba(p, 4); print('MEDIDA busca', conta(p, 4))
p.context.close(); g, eg = novo(nav, 1280); g.goto(base + 'gestao/index.html'); g.wait_for_selector('#gesGate', timeout=15000); g.click('#gPai'); [g.click('#gesGate [data-k="%s"]' % x) for x in '2580']; g.wait_for_timeout(4000)
for tela, sel in (('os', '#osL,#fxM table'), ('mexeu', '#mxQ'), ('fluxo', '.hb'), ('notas', '.tpc'), ('inicio', '#fxM h2')):
    g.wait_for_timeout(800); med.pop('api registros', 0); t = time.time(); g.evaluate("h=>GESFX.abre(h)", tela)
    try: g.wait_for_selector(sel, timeout=60000); print('MEDIDA Gestão %s %.1f s' % (tela, time.time() - t))
    except Exception as e: print('MEDIDA Gestão %s não abriu' % tela)
    if tela == 'os': print('MEDIDA fases', re.sub(r'\s+', ' ', g.inner_text('#fxM .bar'))[:260]); foto(g, 'volume-gestao-os-%d' % n)
g.close()
