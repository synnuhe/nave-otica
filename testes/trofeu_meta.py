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
    ok(r['mes'] == ['META DO MÊS | 0', False], 'bateu a meta do mês hoje: comemora essa'); ok(r['deNovo'] == [None, False], 'e não repete'); ok(not er, 'zero pageerror %s' % er); nav.close()
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
