"""Troféu da meta (22/12/2026): explode uma vez, só para a meta batida HOJE; atrasados são gravados sem explodir. Servidor simulado, relógio fixo.
Rodar: python3 testes/trofeu_meta.py"""
import http.server, threading, functools, os, sys, datetime
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://localhost:%d/' % srv.server_address[1]; falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg = nav.new_context(timezone_id='America/Sao_Paulo', service_workers='block').new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
    pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    pg.clock.set_fixed_time(datetime.datetime(2026, 12, 22, 18, 0, tzinfo=datetime.timezone.utc))
    pg.goto(base + 'index.html'); pg.wait_for_timeout(1500)
    r = pg.evaluate('''async()=>{const G=new Set(),e=t=>new Promise(o=>setTimeout(o,t));let ss={'2026-12-18':[5000,1],'2026-12-19':[30000,1],'2026-12-21':[5000,1],'2026-12-22':[1000,1]};
      NaveNuvem.api=async(m,u,b)=>u==='rpc/minhas_metas'?{mes:'2026-12',meta:120000,folgas:[],ss}:u==='rpc/meta_trofeu'?(k=>G.has(k)?false:(G.add(k),true))(b.p_tipo+b.p_ref):null;
      localStorage.setItem('nave-mt-qz-juliana-2026-12','1');S.sess=EQUIPE.find(x=>x[0]==='juliana');
      const roda=async()=>{MT.fila=[];await mtChecar();await e(100);const b=document.getElementById('mtBoom');const t=b?b.querySelector('.mt-tag').textContent+' | '+MT.fila.length:null;if(b){b.click();await e(800);}return [t,!!document.getElementById('mtBoom')]};
      const R={atrasados:await roda(),gravou:[...G]};ss={...ss,'2026-12-22':[6000,2]};R.bateu=await roda();ss={...ss,'2026-12-22':[9000,3]};R.maisVenda=await roda();ss={...ss,'2026-12-22':[90000,4]};R.mes=await roda();R.deNovo=await roda();return R}''')
    ok(r['atrasados'] == [None, False], 'entrou com troféus atrasados: nenhum explode'); ok(r['gravou'] == ['dia2026-12-19', 'dia2026-12-21', 'semana2026-12-14'], 'os atrasados ficam gravados para ela ver: %s' % r['gravou'])
    ok(r['bateu'] == ['META DO DIA | 0', False], 'bateu a meta de hoje: explode uma vez'); ok(r['maisVenda'] == [None, False], 'outra venda depois: não explode de novo')
    ok(r['mes'] == ['META DO MÊS | 0', False], 'bateu a meta do mês hoje: comemora essa'); ok(r['deNovo'] == [None, False], 'e não repete'); ok(not er, 'zero pageerror %s' % er)
    # Ranking com as vendas do SS (23/12/2026): mesma fonte das metas, sem contar duas vezes. Quarta, 23/12/2026, 14h30. Valores e números fictícios.
    CAP = os.environ.get('CAPTURAS')
    def rk(h=17.5, on=True):
        x = nav.new_context(timezone_id='America/Sao_Paulo', service_workers='block', viewport={'width': 440, 'height': 1250}).new_page(); x.er = []; x.on('pageerror', lambda e: x.er.append(str(e)))
        x.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort()); x.clock.set_fixed_time(datetime.datetime(2026, 12, 23, int(h), int(h % 1 * 60), tzinfo=datetime.timezone.utc))
        x.add_init_script("localStorage.setItem('nave-nuvem-sessao',JSON.stringify({access:'a',refresh:'r',expira:4102444800000,email:'loja@teste.invalid'}))")
        x.goto(base + 'index.html'); x.wait_for_timeout(1200); x.evaluate("""()=>{const T=(d,h)=>new Date(d+'T'+h+':00-03:00').getTime();
          window.DSS={hoje:'2026-12-23',ini:'2026-12-01',ss_em:'2026-12-23T17:10:00Z',fora:[],dias:[['2026-11-10','sandi',5000],['2026-11-11','glaucia',4000]],vendas:[[101,'2026-12-15','10:00','juliana',800],[102,'2026-12-22','11:00','sandi',900],
            [103,'2026-12-23','09:10','glaucia',1000],[104,'2026-12-23','10:20','glaucia',500.5],[105,'2026-12-23','11:00','gabriele',300],[106,'2026-12-23','11:30','mae',250],[107,'2026-12-23','12:00','nicole',80],[108,'2026-12-23','','juliana',40]]};
          window.QT=0;window.RESP=()=>window.DSS;NaveNuvem.api=async(m,u)=>{if(u!=='rpc/ranking_ss')return null;QT++;return JSON.parse(JSON.stringify(RESP()));};
          const r=(os,dona,total,d,h,o)=>Object.assign({os,dona,total,data:T(d,h),itens:[],cli:{nome:'X'},sub:[],fase:0},o);window.R=r;
          S.regs=[r('OSGL0001','glaucia',500.5,'2026-12-23','10:22'),r('OSNI0001','nicole',200,'2026-12-23','13:00'),r('OSJU0001','juliana',9999,'2026-12-23','13:00',{ex:1}),r('OSRU0001','mae',777,'2026-12-23','13:00',{comissao:false})];
          S.sess=S.pessoa=EQUIPE.find(e=>e[0]==='glaucia');document.getElementById('entrada').hidden=true;}"""); return x
    def abre(x, modo='dia'): x.evaluate("m=>{S.corModo=m;abreRanking();}", modo); x.wait_for_timeout(500); return x.evaluate("m=>Object.fromEntries(corridaDados(m).P.map(p=>[p.id,[Math.round(p.tot*100)/100,p.n]]))", modo)
    texto = lambda x: x.inner_text('#rankTela')
    x = rk(); d = abre(x); t = texto(x)
    ok(d['glaucia'] == [1500.5, 2], 'ranking: venda nos dois sistemas conta uma vez %s' % d['glaucia']); ok(d['nicole'] == [200, 1], 'ranking: NAVE maior que o SS no dia vale a NAVE, como nas metas %s' % d['nicole'])
    ok(d['juliana'] == [40, 1], 'ranking: venda excluída na NAVE não entra; venda sem hora entra'); ok('mae' not in d and d['gabriele'] == [300, 1], 'ranking: cada venda na vendedora certa, gerência fora da disputa')
    ok('hoje às 14:10' in t and '⚠️' not in t, 'ranking: mostra a hora da última atualização'); ok('2.170,50' in t and '(6)' in t and '250,00' in t, 'ranking: conferência fecha com o total do SS')
    met = x.evaluate("""()=>{MT.quem='glaucia';MT.d={mes:'2026-12',meta:120000,folgas:[],ss:{'2026-12-23':[1500.5,2]}};return mtCalc().hoje}"""); ok(met == d['glaucia'][0], 'ranking e metas dão o mesmo valor (%s)' % met)
    if CAP: x.screenshot(path=os.path.join(CAP, 'ranking-dia.png'), full_page=True)
    x.click('#rankTela [data-corp="glaucia"]'); x.click('#rankTela [data-corcat]'); t = texto(x); ok('Venda 103' in t and '09:10' in t, 'ranking: toca na pessoa e vê número, hora e valor de cada venda do SS')
    if CAP: x.screenshot(path=os.path.join(CAP, 'ranking-detalhe.png'), full_page=True)
    x.evaluate("S.corAberta=null"); m = abre(x, 'mes'); t = texto(x); ok(m['juliana'] == [840, 2] and m['sandi'] == [900, 1] and 'Campeã de novembro: Sandy' in t, 'ranking do mês e campeã do mês passado vêm do SS')
    if CAP: x.screenshot(path=os.path.join(CAP, 'ranking-mes.png'), full_page=True)
    w = abre(x, 'sem'); ok(w['sandi'] == [900, 1] and w['juliana'] == [40, 1] and x.evaluate("corridaDados('sem').P.find(p=>p.id==='juliana').antTot") == 800, 'ranking da semana e comparação com a semana passada'); n = x.evaluate('QT'); x.wait_for_timeout(1500); ok(x.evaluate('QT') == n and n <= 2, 'ranking: não fica pedindo sem parar (%d)' % n); ok(not x.er, 'ranking: zero pageerror %s' % x.er)
    x.evaluate("DSS.vendas=DSS.vendas.filter(v=>v[0]!==105);DSS.fora=[[105,'2026-12-23','gabriele',300]];RK.tent=0"); abre(x); d = abre(x); ok(d['gabriele'] == [0, 0] and 'Canceladas no SS' in texto(x) and '105' in texto(x), 'ranking: venda cancelada no SS sai e fica listada')
    x.evaluate("DSS.ss_em='2026-12-23T14:10:00Z';RK.tent=0"); abre(x); abre(x); ok('importação do SS está atrasada' in texto(x), 'ranking: atraso de mais de 2 h avisa')
    if CAP: x.screenshot(path=os.path.join(CAP, 'ranking-atraso.png'), full_page=True)
    x.evaluate("DSS.ss_em='2026-12-22T22:10:00Z';RK.tent=0"); abre(x); abre(x); ok('ainda não chegaram' in texto(x) and '22/12' in texto(x), 'ranking: nada de hoje chegou, avisa')
    x.evaluate("RESP=()=>{throw new TypeError('rede')};RK.tent=0"); abre(x); d = abre(x); ok('Sem internet' in texto(x) and 'última cópia' in texto(x) and d['glaucia'][0] == 1500.5, 'ranking: sem internet mostra a última cópia e diz isso')
    x.evaluate("RESP=()=>({erro:'sem_sessao'});RK.tent=0"); abre(x); abre(x); ok('entre de novo com o seu PIN' in texto(x) and 'Sem internet' not in texto(x), 'ranking: sessão perdida, aviso com a causa certa'); ok(not x.er, 'ranking: zero pageerror %s' % x.er)
    y = rk(); y.evaluate("RESP=()=>{const e=new Error('erro 404');e.status=404;throw e};0"); abre(y); d = abre(y); ok('Só as vendas da NAVE' in texto(y) and d['nicole'] == [200, 1], 'ranking: banco sem a função nova continua funcionando só com a NAVE'); ok(not y.er, 'ranking: zero pageerror %s' % y.er)
    nav.close()
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
