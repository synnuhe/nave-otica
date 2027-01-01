"""23/12/2026 — rotina da loja com internet rápida, lenta, instável, sem resposta e desligada; sessão vencida; 10 minutos; Gestão sem número falso; site fora do ar.
Telas reais, Supabase SIMULADO dentro do navegador (nada sai para a internet). Dados fictícios. Rodar: python3 testes/rede_ruim.py   (RAIZ_APP=pasta testa outra versão)"""
import http.server, threading, functools, os, sys, json, time
from playwright.sync_api import sync_playwright
RAIZ = os.environ.get('RAIZ_APP') or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CAP = os.environ.get('CAPTURAS'); SITE = {'m': 'ok'}; falhas = 0
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=RAIZ, **k)
    def log_message(s, *a): pass
    def do_GET(s):
        if SITE['m'] == '503': s.send_response(503); s.end_headers(); s.wfile.write(b'ERRO DO SITE'); return
        if SITE['m'] == 'pendura':
            while SITE['m'] == 'pendura': time.sleep(.2)
            return
        if SITE['m'] == 'cai': s.close_connection = True; s.connection.close(); return
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass
    def finish(s):
        try: super().finish()
        except Exception: pass
class Srv(http.server.ThreadingHTTPServer):
    daemon_threads = True
    def handle_error(s, *a): pass
srv = Srv(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); base = 'http://localhost:%d/' % srv.server_address[1]
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m, flush=True); falhas += 0 if c else 1
SIM = """(()=>{const F=window.fetch,g=k=>{try{return JSON.parse(localStorage.getItem('sim-'+k)||'{}')}catch(e){return {}}},p=(k,v)=>localStorage.setItem('sim-'+k,JSON.stringify(v));
const P={'1470':['juliana','funcionaria'],'8520':['glaucia','funcionaria'],'2580':['pai','gerencia'],'3690':['mae','gerencia']};window.__modo=window.__modo||'ok';window.__lat=60;window.__ped=[];let q=0;
window.fetch=async(u,o)=>{u=String(u&&u.url||u);if(!u.includes('supabase.co'))return F(u,o);o=o||{};const c=u.replace(/^https:..[^/]+/,'').split('?')[0],h=o.headers||{},b=typeof o.body==='string'?JSON.parse(o.body):{};window.__ped.push((o.method||'GET')+' '+c);
let m=window.__modo;if(window.__poupa&&/pin_entrar|sessao_quem/.test(c))m='ok';if(m==='instavel')m=['ok','cai','lenta','ok','perde','ok','503'][q++%7];
const ab=new Promise((_,no)=>{if(o.signal)o.signal.addEventListener('abort',()=>no(new DOMException('a','AbortError')));});
if(m==='pendura')return ab;await Promise.race([ab,new Promise(r=>setTimeout(r,m==='lenta'?900:window.__lat))]);if(m==='cai')throw new TypeError('Failed to fetch');
const J=(x,s)=>{if(m==='perde')throw new TypeError('Failed to fetch');return new Response(x===undefined||x===null?'':JSON.stringify(x),{status:s||200,headers:{'content-type':'application/json'}})};if(m==='503')return J({message:'x'},503);
const s=h['x-nave-sessao']||'',morta=localStorage.getItem('sim-morta')===s&&s,quem=morta?'':s.split('-')[1]||'';
if(c.endsWith('/rpc/pin_entrar')){const x=P[b.p_pin];if(!x||(b.p_quem&&b.p_quem!==x[0]))return J({erro:'pin'});return J({ok:true,token:'tk-'+x[0]+'-'+Date.now(),quem:x[0],perfil:x[1],expira_em:new Date(Date.now()+(window.__vale||432e5)).toISOString()});}
if(c.endsWith('/rpc/pin_conferir')){const x=P[b.p_pin];return J(x&&x[0]===b.p_quem?{ok:true,quem:x[0],perfil:x[1]}:{erro:'pin'});}
if(c.endsWith('/rpc/sessao_quem'))return J(quem||null);if(c.endsWith('/rpc/proxima_os')){const n=g('n');n.v=(n.v||6)+1;p('n',n);return J(n.v);}
if(c.endsWith('/registros')&&o.method==='POST'){const R=g('reg'),x=R[b.os];if(b.versao_base!=null&&x&&x.versao!==b.versao_base)return J({code:'PT409',message:'conflito_versao'},409);const v=x?x.versao+1:1;R[b.os]={os:b.os,dados:b.dados,versao:v,versao_base:null,aparelho:b.aparelho,quem,atualizado_em:new Date().toISOString()};p('reg',R);const H=g('hist');H[b.os+'|'+v]=R[b.os];p('hist',H);return J([{versao:v}],201);}
if(c.endsWith('/registros_hist')){const d=new URL(u).searchParams,H=g('hist');return J(Object.values(H).filter(x=>'eq.'+x.os===d.get('os')));}
if(c.endsWith('/registros')&&/os_leve|os_aberta/.test(u))return J({code:'42703',message:'banco antigo, sem as colunas novas'},400);
if(c.endsWith('/registros'))return J(u.includes('limit=0')?[]:Object.values(g('reg')));
if(c.endsWith('/estado')&&o.method==='POST'){const E=g('est');E[b.chave]={chave:b.chave,dados:b.dados,atualizado_em:new Date().toISOString()};p('est',E);return J(null,201);}
if(c.endsWith('/estado'))return J(u.includes('chave=eq.loja')?[g('est').loja||{dados:{}}]:Object.values(g('est')));
if(c.includes('/rpc/ges_')){if(quem!=='pai'&&quem!=='mae')return J({code:'42501',message:'so_gerencia'},403);return J(c.endsWith('ges_dia')?{ss:[{hora:'10:00',func:'Juliana',valor:777,cliente:'X',num:1}],sem_passada:400}:c.endsWith('ges_sede')?{mes_liq:88888,mes_ant_liq:90000,ss_a_entregar_n:0}:c.endsWith('ges_chave_criar')?'c'.repeat(30):{});}
if(c.includes('/rpc/'))return J(null);return J(!o.method||o.method==='GET'?[]:null,o.method&&o.method!=='GET'?201:200);};
if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao',JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'l@t.invalid'}));localStorage.setItem('nave-servidor-v2','1');})();"""
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def novo(url='index.html', sw=False, larg=(390, 844)):
        c = nav.new_context(viewport={'width': larg[0], 'height': larg[1]}, service_workers='allow' if sw else 'block'); c.add_init_script(SIM); p = c.new_page(); p.er = []; p.on('pageerror', lambda e: p.er.append(str(e))); p.goto(base + url); p.wait_for_timeout(2200); return c, p
    def tecla(p, pin, s): [p.click('%s [data-k="%s"]' % (s, d)) for d in pin]
    def pin(p, n, lim=15):
        p.evaluate("abreEntrada()"); p.click('#enBt'); tecla(p, n[:3], '#enKp'); t = time.time(); tecla(p, n[3], '#enKp')
        while time.time() - t < lim:
            if p.evaluate("!!S.sess"): return time.time() - t
            time.sleep(.03)
    def foto(p, n):
        if CAP: p.screenshot(path=os.path.join(CAP, n + '.png'))
    # ---------- PIN em cada tipo de internet
    c, p = novo(); t = pin(p, '1470'); ok(t and t < 1.5, 'internet rápida: PIN em %.1f s' % (t or 99)); p.evaluate("sairSess();window.__modo='lenta'"); p.wait_for_timeout(300)
    t = pin(p, '1470'); ok(t and t < 4, 'internet lenta (0,9 s por pedido): PIN em %.1f s' % (t or 99))
    for m, nome, lim in (('instavel', 'instável', 9), ('cai', 'desligada', 2), ('pendura', 'ligada mas sem resposta', 8)):
        p.evaluate("sairSess();window.__modo='%s'" % m); p.wait_for_timeout(300); t = pin(p, '1470'); ok(t and t < lim, 'internet %s: PIN entra em %.1f s' % (nome, t or 99))
    p.evaluate("window.__c=null;pedirPin(pessoa('juliana'),'Confirmar','PIN',x=>{window.__c=x[0]})"); tecla(p, '1470', '#shKp'); p.wait_for_timeout(7500); ok(p.evaluate("window.__c") == 'juliana', 'sem resposta: a confirmação com PIN também não trava')
    # ---------- venda feita com a rede pendurada, reconexões seguidas
    p.evaluate("window.__modo='ok'"); p.evaluate("sairSess()"); p.wait_for_timeout(300); pin(p, '1470'); p.wait_for_timeout(800); p.evaluate("novaVenda(S.sess)"); p.wait_for_timeout(500); osn = p.evaluate("S.os"); p.fill('#nome', 'CLIENTE EXEMPLO'); p.evaluate("window.__modo='pendura'")
    p.fill('#tel', '41999990000'); p.wait_for_timeout(2500); p.evaluate("NaveNuvem.salvarOS('OSJU0900',{os:'OSJU0900',total:1,ex:true},'juliana')"); p.wait_for_timeout(5000); ok(p.evaluate("NaveNuvem.status().pendentes") >= 2, 'sem resposta: venda aberta e OS esperam na fila')
    for i in range(3): p.evaluate("window.__modo='cai';window.dispatchEvent(new Event('offline'))"); p.wait_for_timeout(300); p.evaluate("window.__modo='instavel';window.dispatchEvent(new Event('online'))"); p.wait_for_timeout(900)
    p.evaluate("window.__modo='ok';window.dispatchEvent(new Event('online'))"); p.wait_for_timeout(9000)
    r = p.evaluate("[NaveNuvem.status().pendentes,NaveNuvem.status().recusados,!!JSON.parse(localStorage['sim-reg']||'{}').OSJU0900,(((JSON.parse(localStorage['sim-est']||'{}')['venda:%s']||{}).dados||{}).inputs||{}).tel]" % osn)
    ok(r[0] == 0 and r[1] == 0 and r[2] and r[3] and '9999' in json.dumps(r[3]), 'três reconexões seguidas: a fila anda sozinha, venda aberta e OS no banco, sem recarregar %s' % r[:3])
    ok(p.evaluate("[S.tela,S.os,$('nome').value]") == ['venda', osn, 'CLIENTE EXEMPLO'], 'a venda continuou aberta na tela o tempo todo'); ok(not p.er, 'app sem pageerror %s' % p.er[:2]); c.close()
    # ---------- 10 minutos para a equipe; gerência como antes (15 s)
    c = nav.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.add_init_script(SIM); p = c.new_page(); p.clock.install(); p.goto(base + 'index.html'); p.clock.run_for(3000); p.wait_for_timeout(500)
    def entra(n):
        p.evaluate("abreEntrada()"); p.click('#enBt'); tecla(p, n, '#enKp')
        for _ in range(12): p.clock.run_for(400); p.wait_for_timeout(60)
        return p.evaluate("S.sess&&S.sess[0]")
    def fora(s): p.evaluate("Object.defineProperty(document,'hidden',{get:()=>!!window.__h,configurable:true});window.__h=true;document.dispatchEvent(new Event('visibilitychange'))"); p.clock.fast_forward(s * 1000); p.evaluate("window.__h=false;document.dispatchEvent(new Event('visibilitychange'))"); p.wait_for_timeout(100); return p.evaluate("S.sess&&S.sess[0]")
    ok(entra('1470') == 'juliana' and fora(20) == 'juliana' and fora(595) == 'juliana', 'funcionária: 9 min 55 s com a tela fechada, continua sem PIN'); p.evaluate("novaVenda(S.sess)"); p.clock.run_for(500); p.fill('#nome', 'CLIENTE EXEMPLO'); p.clock.run_for(2500)
    ok(fora(605) is None and p.evaluate("Object.values(S.salvas).some(x=>x.cliente==='CLIENTE EXEMPLO')"), 'funcionária: passou de 10 min, pede o PIN e a venda fica guardada')
    ok(entra('2580') == 'pai' and fora(50) == 'pai' and fora(65) is None, 'gerência: até 1 min com a tela fechada continua; passou, pede o PIN')
    ok(entra('1470') == 'juliana' and fora(300) == 'juliana', 'depois da gerência, a funcionária volta a ter os 10 minutos dela'); c.close()
    # ---------- Gestão parada 30 min (28/12/2026)
    c, p = novo('gestao/index.html', larg=(1300, 850)); tecla(p, '2580', '#gesGate'); p.wait_for_timeout(3000)
    atras = lambda m: p.evaluate("m=>{sessionStorage.setItem('ges-toque',String(Date.now()-m*60e3))}", m)
    atras(29); p.wait_for_timeout(16000); ok(not p.query_selector('#gesGate'), 'Gestão parada há 29 min: continua aberta'); p.mouse.wheel(0, 50); p.wait_for_timeout(300); ok(p.evaluate("Date.now()-sessionStorage['ges-toque']<60e3"), 'Gestão: rolar a tela conta como uso')
    p.evaluate("GESFX.abre('clientes')"); p.wait_for_timeout(1500); cx = p.query_selector('#fx input'); tem = bool(cx); (cx.fill('TEXTO DIGITADO') if tem else None); atras(31); p.wait_for_timeout(16000)
    ok('30 minutos' in (p.inner_text('#gesGate') if p.query_selector('#gesGate') else ''), 'Gestão parada há 31 min: pede o PIN'); tecla(p, '2580', '#gesGate'); p.wait_for_timeout(4500)
    ok(tem and not p.query_selector('#gesGate') and p.evaluate("document.querySelector('#fx input').value") == 'TEXTO DIGITADO', 'Gestão: depois do PIN, o que estava digitado continua lá')
    atras(45); p.reload(); p.wait_for_timeout(2500); ok(bool(p.query_selector('#gesGate')), 'Gestão: recarregar depois de parada também pede o PIN')
    ok(not p.er, 'Gestão parada: sem pageerror %s' % p.er[:2]); c.close()
    # ---------- Gestão: nunca zero nem "tudo em dia" sem conferir
    ruim = "(()=>{if(GES.completo()||document.getElementById('gesGate')||document.getElementById('gesSem'))return false;const t=document.body.innerText;return /Tudo em dia|7\\.480|Iara/.test(t)||/(Vendido hoje|Mês até agora|Mês)\\s*R\\$ 0\\b/.test(t)})()"
    def gestao(modo='ok'):
        c, p = novo('gestao/index.html', larg=(1300, 850)); p.evaluate("window.__poupa=true;window.__modo='%s'" % modo); tecla(p, '2580', '#gesGate'); p.wait_for_timeout(3500); return c, p
    c, p = gestao(); t = p.evaluate("document.body.innerText"); ok('R$ 777' in t and 'R$ 88.888' in t and not p.evaluate("!!document.getElementById('gesSem')"), 'Gestão: com internet, os números aparecem'); foto(p, 'gestao-normal')
    p.evaluate("localStorage.setItem('sim-morta',NaveNuvem.cabecalhos()['x-nave-sessao'])"); p.wait_for_timeout(21500); t = p.inner_text('#gesGate') if p.query_selector('#gesGate') else ''; ok('sessão terminou' in t, 'Gestão: sessão encerrada no servidor → pede o PIN sozinha'); ok(not p.evaluate(ruim), 'Gestão: nenhum zero nem "Tudo em dia" com a sessão caída'); foto(p, 'gestao-sessao')
    tecla(p, '2580', '#gesGate'); p.wait_for_timeout(5500); ok('R$ 777' in p.evaluate("document.body.innerText") and not p.query_selector('#gesGate'), 'Gestão: PIN de novo → números certos de volta')
    p.evaluate("(()=>{const k='nave-sessao-pin-gestao',s=JSON.parse(sessionStorage[k]);s.expira_em=new Date(Date.now()+3000).toISOString();sessionStorage[k]=JSON.stringify(s);})()"); p.reload(); p.wait_for_timeout(20500); ok(bool(p.query_selector('#gesGate')), 'Gestão: sessão que vence com a tela aberta → pede o PIN'); ok(not p.er, 'Gestão sem pageerror %s' % p.er[:2]); c.close()
    for m in ('cai', '503', 'instavel', 'pendura'):
        c, p = gestao(m); a = []
        for h in ('', '#/Sede', '#/Main'):
            if h: p.evaluate("(()=>{try{GESFX.fecha()}catch(e){}location.hash='%s'})()" % h)
            for _ in range(6): p.wait_for_timeout(500); a.append(p.evaluate(ruim))
        ok(not any(a), "Gestão com internet %s: nenhum zero, tudo-em-dia ou pessoa de exemplo sem conferir" % m + (" %s" % a if any(a) else "")); foto(p, 'gestao-' + m); c.close()
    c, p = novo('gestao/painel/index.html', larg=(1300, 850)); tecla(p, '2580', '#gate'); p.wait_for_timeout(1500); p.evaluate("localStorage.setItem('sim-morta',NaveNuvem.cabecalhos()['x-nave-sessao']);document.getElementById('mAnt').click()"); p.wait_for_timeout(1500); ok(bool(p.query_selector('#gate')), 'Painel: sessão caída → pede o PIN'); c.close()
    # ---------- site com erro, sem resposta e sem internet: abre a cópia guardada
    c, p = novo(sw=True); p.wait_for_timeout(2500); p.reload(); p.wait_for_timeout(3000)
    for m, lim in (('503', 3000), ('cai', 3000), ('pendura', 11000)):
        SITE['m'] = m
        try: p.goto(base + 'index.html', wait_until='commit', timeout=15000)
        except Exception: pass
        p.wait_for_timeout(lim - 1000); ok(p.evaluate("typeof abreEntrada==='function'"), 'site em "%s": o app abre pela cópia guardada' % m)
        if m == 'cai': ok(p.evaluate("fetch('versao.txt?t=1',{cache:'no-store'}).then(r=>r.ok?r.text():'').catch(()=>'')")[:15].lower() != '<!doctype html>', 'sem internet: a conferência de versão não recebe a página inteira (antes o app se recarregava e pedia o PIN)')
        SITE['m'] = 'ok'; p.wait_for_timeout(500)
    c.close(); nav.close()
print(('%d FALHA(S)' % falhas) if falhas else 'TODOS OS TESTES OK'); os._exit(1 if falhas else 0)
