"""28/12/2026: a Gestão e o Painel avisam quando as vendas do SS estão desatualizadas ou não dá para conferir. Supabase simulado. Rodar: python3 testes/aviso_ss.py"""
import os, re, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); fonte = open(os.path.join(RAIZ, 'testes/rede_ruim.py'), encoding='utf-8').read()
exec(compile(fonte.split('with sync_playwright() as pw:')[0], 'rede_ruim', 'exec')); SIM = SIM.replace("if(c.endsWith('/rpc/sessao_quem'))", "if(c.endsWith('/rpc/ss_situacao')){if(window.__ss===404)return J({message:'x'},404);return J(window.__ss===undefined?{em_dia:true,ultima:new Date().toISOString(),motivo:null}:window.__ss);}if(c.endsWith('/rpc/sessao_quem'))", 1); assert '__ss' in SIM
VELHO = "{em_dia:false,ultima:'2026-12-23T22:10:00Z',motivo:'SEM_LOGIN'}"
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def abre(url, gate, ss, larg=(1300, 850), pin='2580'):
        c = nav.new_context(viewport={'width': larg[0], 'height': larg[1]}, service_workers='block', timezone_id='America/Sao_Paulo'); c.add_init_script(SIM + (';window.__ss=%s;' % ss if ss else '')); p = c.new_page(); p.er = []; p.on('pageerror', lambda e: p.er.append(str(e))); p.goto(base + url); p.wait_for_timeout(2200)
        antes = p.query_selector('#avSS'); [p.click('%s [data-k="%s"]' % (gate, d)) for d in pin]; p.wait_for_timeout(3000); return c, p, antes
    av = lambda p: p.inner_text('#avSS') if p.query_selector('#avSS') else ''
    for url, gate, nome in (('gestao/index.html', '#gesGate', 'Gestão'), ('gestao/painel/index.html', '#gate', 'Painel')):
        c, p, _ = abre(url, gate, None); ok(av(p) == '' and not p.er, nome + ': em dia, sem faixa'); c.close()
        c, p, antes = abre(url, gate, VELHO); t = av(p); ok(not antes and '23/12 às 19:10' in t and 'saiu do login' in t and 'incompletos' in t and not p.er, '%s: parada → faixa com data e motivo, só depois do PIN (%s)' % (nome, t))
        if CAP: p.screenshot(path=os.path.join(CAP, 'aviso-ss-%s.png' % nome.lower().replace('ã', 'a')))
        p.click('#avSS'); ok(av(p) == '⚠ Vendas do SS desatualizadas', nome + ': tocar encolhe, não some'); p.evaluate("window.__ss=undefined;document.dispatchEvent(new Event('visibilitychange'))"); p.wait_for_timeout(600); ok(av(p) == '', nome + ': voltou a copiar → faixa some sozinha'); c.close()
        for ss in ('404', '{}', 'null'): c, p, _ = abre(url, gate, ss); ok('Não consegui conferir' in av(p), '%s: resposta %s nunca vira "em dia"' % (nome, ss)); c.close()
    c, p, _ = abre('gestao/index.html', '#gesGate', VELHO, (390, 844)); b = p.evaluate("(()=>{const r=document.getElementById('avSS').getBoundingClientRect();return [r.left>=0,r.right<=innerWidth,r.bottom<=innerHeight,document.elementFromPoint(r.left+r.width/2,r.top+r.height/2).id==='avSS']})()"); ok(all(b), 'celular: a faixa cabe na tela'); 
    if CAP: p.screenshot(path=os.path.join(CAP, 'aviso-ss-celular.png'))
    nav.close()
print('%d FALHA(S)' % falhas if falhas else 'TODOS OS TESTES OK'); sys.exit(1 if falhas else 0)
