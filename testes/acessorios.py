"""Acessórios por código (22/12/2026): refaz com dados fictícios a venda de 25 sacolas a 2,60 + 10 estojos a 2,50, sem CPF, com o servidor SIMULADO.
Rodar: python3 testes/acessorios.py (CAPTURAS=<pasta> guarda as telas)"""
import http.server, threading, functools, os, sys, json, re, io, zipfile
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = 'http://localhost:%d/' % srv.server_address[1]; falhas = 0; CAP = os.environ.get('CAPTURAS')
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
CAT = [{'ref': a, 'descricao': b, 'preco': c, 'un': d, 'grupo': 'Acessórios'} for a, b, c, d in [
    ('15', 'Estojo Injetado Sortido', 2.5, 'UN'), ('138', 'Sacola', 3.5, 'PC'), ('46', 'Estojo Receituario/solar Ziper', 5.5, 'UN'), ('76', 'Cordao Corrente 0015', 12.9, 'UN'),
    ('05', 'Limpa Lentes', 5, 'UN'), ('FLANMIC', 'Flanela Microfibra C/100', 49.9, 'PT'), ('FLAPOL', 'Flanela Poliester C/100', 24.9, 'KIT'), ('03', 'Topper Silicone', 6, 'UN'),
    ('475', 'Estojo Saquinho Courino', 1.8, 'PC'), ('119', 'Estojo Receituario Courino', 3, 'PC'), ('31', 'Kit Limpa Lentes', 6.9, 'UN'), ('09', 'Plaqueta C/50 Pares', 25, 'PAR'),
    ('02', 'Cordão Nylon/tecido', 4.5, 'DZ'), ('80', 'Estojo Tnt', 0.5, 'UN'), ('1380', 'Item parecido', 1, 'UN')]]
ARMS = [{'ref': a, 'descricao': b, 'preco': c, 'grupo': g, 'grife': '', 'fornecedor': ''} for a, b, c, g in [('116', 'Armacao para Oculo 0059 (Marrom)', 59.9, 'Armações Acetato/metal'), ('CP0055', 'Armacao Clipon 0059', 59.9, 'Armação Clipon'), ('S0059', 'Oculos Solar 0059', 59.9, 'Óculos Solar'), ('0055', 'Armacao para Oculos 0055 (Preta)', 55, 'Armações Acetato/metal'), ('AH60059 A01', 'Ana Hickmann Ah60059', 630, 'Armações Acetato/metal')]]
PINS = {'1470': ('juliana', 'funcionaria'), '2580': ('pai', 'gerencia')}
SRV = {'nota': None, 'mudou': None, 'pag': 0}; PED = []
def nota(st, n=7): return {'ref': 'x', 'os': 'X', 'status': st, 'numero': n, 'serie': 3, 'ambiente': 'homologacao', 'valor': 100, 'criado_em': '2026-12-22T15:00:00Z', 'chave': 'NFe' + '4' * 44, 'payload': {'items': [], 'formas_pagamento': []}, 'resposta': {}}
def rota(route):
    q = route.request; u = q.url
    if u.startswith(base) or u.startswith('blob:') or u.startswith('data:'): return route.continue_()
    if 'supabase.co' not in u: return route.abort()
    r = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers={'access-control-allow-origin': '*'})
    if q.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
    cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; b = json.loads(q.post_data or '{}') if q.method == 'POST' else {}
    PED.append((q.method, cam, b))
    if cam == '/functions/v1/nfe':
        if b['acao'] == 'status': return r({'ativo': True, 'ambiente': 'homologacao', 'nota': SRV['nota'], 'venda_mudou': SRV['mudou']})
        if b['acao'] == 'xml_mes':
            if q.headers.get('x-nave-sessao') != 'tk-pai': return r({'erro': 'gerencia', 'msg': 'Só a gerência baixa os XML do mês.'}, 403)
            if not b.get('apos'): return r({'ambiente': 'homologacao', 'notas': [{'numero': 1, 'os': 'A', 'chave': 'NFe1111', 'xml': '<a>ção</a>', 'xml_cancelamento': '<c/>'}], 'faltando': [], 'proximo': 100})
            return r({'ambiente': 'homologacao', 'notas': [{'numero': 2, 'os': 'B', 'chave': 'NFe2222', 'xml': '<b/>', 'xml_cancelamento': None}], 'faltando': [{'numero': 3, 'os': 'C', 'falta': 'nota'}], 'proximo': None})
        return r({'ok': True, 'processadas': 0})
    if cam in ('/rest/v1/rpc/pin_entrar', '/rest/v1/rpc/pin_conferir'):
        p = PINS.get(b.get('p_pin')); return r({'ok': True, 'token': 'tk-' + p[0], 'quem': p[0], 'perfil': p[1], 'expira_em': '2099-01-01T00:00:00Z'} if p else {'erro': 'pin'})
    if cam == '/rest/v1/rpc/sessao_quem': return r(q.headers.get('x-nave-sessao', '').replace('tk-', '') or None)
    if cam == '/rest/v1/rpc/ss_acessorios': return r(CAT)
    if cam == '/rest/v1/rpc/atac_busca': return r([{'chave': str(i), 'nome': 'Otica Exemplo %d' % i, 'fantasia': '', 'doc': '', 'boleto': True} for i in range(12)] if 'otica' in b['q'].lower() or not b['q'] else [])
    if cam == '/rest/v1/rpc/ss_busca_armacoes': return r([x for x in ARMS if b['q'].lower() in (x['ref'] + ' ' + x['descricao']).lower()])
    if cam == '/rest/v1/rpc/proxima_os': return r(7)
    if cam == '/rest/v1/nave_config': return r([{'valor': {'ativo': True, 'ambiente': 'homologacao', 'serie': 3}}])
    if cam.startswith('/rest/v1/rpc/ges_'): return r({})
    if cam.startswith('/rest/v1/rpc/'): return r(None)
    return r([]) if q.method == 'GET' else r(None, 201)
def novo(nav):
    c = nav.new_context(viewport={'width': 1024, 'height': 1366}, service_workers='block', accept_downloads=True); c.route('**/*', rota)
    c.add_init_script("localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));")
    p = c.new_page(); e = []; p.on('pageerror', lambda x: e.append(str(x))); return p, e
def foto(p, n, alvo=None):
    if CAP: (p.query_selector(alvo) if alvo else p).screenshot(path=os.path.join(CAP, n + '.png'))
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    pg, er = novo(nav); pg.goto(base + 'index.html'); pg.wait_for_timeout(1500)
    pg.evaluate("abreEntrada()"); pg.click('#enBt'); pg.keyboard.type('149'); pg.keyboard.press('Backspace'); pg.keyboard.type('70')
    pg.wait_for_timeout(1200); ok(pg.evaluate("S.sess&&S.sess[0]") == 'juliana', 'PIN digitado no teclado do computador, com Apagar')
    fila0 = pg.evaluate("[...S.fila]"); pg.click('text=Toque para assumir o próximo cliente'); pg.wait_for_timeout(800); os0 = pg.evaluate("S.os")
    pg.click('[data-canal="atacado"]'); pg.click('[data-canal="varejo"]'); pg.click('.tabbar [data-tab="inicio"]'); pg.wait_for_timeout(500)
    ok(pg.evaluate("[S.os,Object.keys(S.salvas).length,S.regs.filter(r=>!r.ex).length]") == [None, 0, 0] and pg.evaluate("[...S.fila]") == fila0, 'entrou e saiu sem nada: sem OS, sem cliente em aberto, vez devolvida')
    pg.click('text=Toque para assumir o próximo cliente'); pg.wait_for_timeout(800); ok(pg.evaluate("S.os") == os0, 'o número da OS é reaproveitado (%s)' % os0)
    pg.fill('#nome', 'CLIENTE EXEMPLO'); pg.click('.tabbar [data-tab="inicio"]'); pg.wait_for_timeout(500); ok(pg.evaluate("S.os") == os0, 'com o nome preenchido, o atendimento continua guardado')
    pg.evaluate("show('venda')"); pg.fill('#nome', ''); pg.wait_for_timeout(200)
    pg.click('[data-canal="atacado"]'); pg.wait_for_timeout(500); ok(pg.is_visible('[data-arm="3"][data-dot="preta"]') and pg.is_visible('[data-dprc="preta"] >> visible=true'), 'atacado: as bolinhas aparecem na hora, com preço'); foto(pg, 'ac-8-atacado')
    pg.click('[data-canal="varejo"]'); pg.wait_for_timeout(400); ok('quitada' not in pg.inner_text('#s-venda') and 'Nada na venda ainda' in pg.inner_text('#s-venda') and pg.is_hidden('#sec-armacoes'), 'voltar ao varejo sem itens: não diz "quitada"')
    pg.click('[data-canal="atacado"]'); pg.wait_for_timeout(300); pg.click('[data-arm="3"][data-dot="preta"]'); pg.click('[data-canal="varejo"]'); pg.wait_for_timeout(300); ok(pg.evaluate("fiscalVenda([],S.res).itens.map(i=>[i.ref,i.qtd,i.cad])") == [['0055', 1, 'loja']], 'pela tela: a bolinha preta entra com o código 0055'); ok(pg.is_visible('#sec-armacoes') and pg.evaluate("S.res.tot") > 0, 'bolinha escolhida não se perde ao trocar o canal'); pg.evaluate("tiraCat('armacoes')"); pg.wait_for_timeout(200)
    pg.click('[data-cat="acessorios"]'); pg.wait_for_timeout(900)
    ok(pg.locator('#sec-acessorios .dchip').count() == 0 and pg.inner_text('#acRes') == '', 'tela limpa: nenhuma lista antes de digitar')
    pg.click('#semNome'); ok(pg.input_value('#nome') == 'Consumidor' and pg.is_hidden('#semNomeBox'), 'venda sem identificar o cliente')
    pg.fill('#acQ', '25x138'); pg.wait_for_timeout(150); ok('Sacola' in pg.inner_text('#acRes button >> nth=0'), 'código exato vem primeiro'); foto(pg, 'ac-1-codigo', '#sec-acessorios')
    pg.press('#acQ', 'Enter'); ok(pg.input_value('[data-acq="0"]') == '25' and pg.input_value('#acQ') == '', '25x138 + Enter põe 25 sacolas e limpa o campo')
    pg.fill('[data-acv="0"]', '260'); ok(pg.input_value('[data-acv="0"]') == '2,60', 'preço da peça muda na hora')
    pg.fill('#acQ', 'estojo'); pg.wait_for_timeout(150); foto(pg, 'ac-1b-nome', '#sec-acessorios'); pg.click('#acRes [data-acref="15"]'); ok(pg.input_value('#acQ') == '' and pg.inner_text('#acRes') == '', 'digita o nome, escolhe na lista e ela some')
    pg.click('[data-acp="1"]'); ok(pg.input_value('[data-acq="1"]') == '2', 'botão + soma um'); pg.click('[data-acm="1"]'); pg.fill('[data-acq="1"]', '10'); pg.wait_for_timeout(200)
    ok(pg.evaluate("S.res.tot") == 90, 'total R$ 90,00'); foto(pg, 'ac-2-carrinho', '#sec-acessorios')
    pg.fill('#acQ', 'estojo'); pg.wait_for_timeout(100); ok(pg.locator('#acRes button').count() >= 4, 'busca por nome'); pg.press('#acQ', 'Enter'); ok(pg.evaluate("S.acs.length") == 2, 'Enter com nome ambíguo não põe item errado'); pg.fill('#acQ', '')
    pg.click('#acOutro'); ok(pg.evaluate("estados().acessorios") == 'part', 'item sem código exige descrição e preço'); pg.click('[data-acx="2"]')
    x = pg.evaluate("(()=>{const x=snap();S.acs=[];restore(JSON.parse(JSON.stringify(x)),S.pessoa);return [S.acs.length,S.res.tot]})()"); pg.wait_for_timeout(400); ok(x == [2, 90], 'venda pausada volta com os itens')
    pg.fill('#acDescP', '8500'); pg.wait_for_timeout(200)
    f = pg.evaluate("fiscalVenda([],S.res)"); ok(f['total'] == 85 and f['soma'] == 85 and [i['vDesc'] for i in f['itens']] == [3.61, 1.39], 'desconto divide entre os itens da nota'); pg.fill('#acDescP', ''); pg.wait_for_timeout(200)
    pg.click('[data-pg="Pix"]'); pg.click('#pgAdd'); pg.wait_for_timeout(300); foto(pg, 'ac-3-pagamento', '#sec-pagamento')
    pg.click('#fim'); pg.wait_for_timeout(1200); r = pg.evaluate("JSON.parse(JSON.stringify(S.regs[0]))"); I = r['fiscal']['itens']
    ok([(i['ref'], i['qtd'], i['vUnit'], i['vLiq'], i['un'], i['cad']) for i in I] == [('138', 25, 2.6, 65, 'PC', 'ss'), ('15', 10, 2.5, 25, 'UN', 'ss')], 'itens da nota com código, quantidade e unitário')
    ok(not r['fiscal']['pend'] and not r['fiscal']['alerta'] and r['total'] == 90 and r['etapa'] == 4 and r['dona'] == 'juliana', 'venda fechada, entregue e no nome de quem vendeu')
    ok(pg.is_visible('#feitoCupom') and pg.inner_text('#feitoVia') == 'Imprimir comprovante de compra', 'tela final: cupom em primeiro, comprovante ao lado'); foto(pg, 'ac-4-final', '#feito')
    v = pg.evaluate("viaItens(S.regs[0]).map(i=>i.t)"); ok(v == ['Acessórios', '138 Sacola · 25 PC × 2,60', '15 Estojo Injetado Sortido · 10 UN × 2,50'], 'comprovante lista item por item')
    u = pg.evaluate("async()=>{const c=await viaTermica(S.regs[0],8);const d=await viaTermica({...S.regs[0],pags:[]},8);return [c.height/8,c.toDataURL('image/png'),d.height/8]}"); ok(u[2] - u[0] > 35, 'levou na hora: sai sem cartão de retirada (%d mm)' % u[0])
    if CAP:
        import base64; open(os.path.join(CAP, 'ac-5-comprovante.png'), 'wb').write(base64.b64decode(u[1].split(',')[1]))
    n = pg.evaluate("(()=>{const a=S.regs[0],l={...a,fichas:[{sub:'X'}]},d={...a,pags:[]};return [viaNome(a),viaNome(l),viaNome(d),levouNaHora(a),levouNaHora({...l,etapa:0}),levouNaHora(d)]})()")
    ok(n == ['Comprovante de compra', 'Via do cliente', 'Via do cliente', True, False, False], 'sem lente = comprovante e cupom na hora; com lente ou saldo = via do cliente, cupom só na entrega')
    q = pg.evaluate('''async()=>{const a=S.regs[0],P=CanvasRenderingContext2D.prototype,o=P.fillText,F=(n,st)=>({sub:'X-'+n,cliente:'Maria',fab:'Prime',produto:'Prime',arm:'A',st});
      const casos={so:a,saldo:{...a,pags:[]},lente:{...a,etapa:0,fichas:[F(1,0)]},parte:{...a,etapa:0,fichas:[F(1,3),F(2,2)]},levou:{...a,etapa:4,fichas:[F(1,3),F(2,3)]}},R={};
      for(const k in casos)for(const f of [viaTermica,viaCanvas]){const L=[];P.fillText=function(t){L.push(String(t));return o.apply(this,arguments)};try{const c=await f(casos[k],8);if(f===viaTermica)R[k+'_img']=c.toDataURL('image/png')}finally{P.fillText=o}
        R[k+(f===viaTermica?'_t':'_a')]=[L.filter(t=>/^Apresente este cart/.test(t)).length,L.some(t=>/DATA PREVISTA/.test(t)),L.some(t=>/^(Entregue na hora|Já retirado)$/.test(t)),L.some(t=>/ao pagar o restante/.test(t)),L.some(t=>/^Apresente/.test(t))]}
      return R}''')
    for z, n in (('_t', 'Bematech'), ('_a', 'folha A4')):
        ok(q['so' + z] == [0, False, True, False, False], n + ': só armação/acessório pago = entregue, sem pedir para retirar')
        ok(q['saldo' + z][0] == 1 and q['saldo' + z][3], n + ': sem lente com saldo = cartão, retira ao pagar')
        ok(q['lente' + z][:3] == [1, True, False], n + ': óculos com lente = previsão e cartão de retirada')
        ok(q['parte' + z][:3] == [1, True, False], n + ': um óculos retirado e outro não = cartão só do que falta')
        ok(q['levou' + z] == [0, False, True, False, False], n + ': óculos já retirados = sem cartão')
    if CAP:
        import base64
        for k in ('so', 'lente'): open(os.path.join(CAP, 'ret-%s.png' % k), 'wb').write(base64.b64decode(q[k + '_img'].split(',')[1]))
    pg.click('#feitoCupom'); pg.wait_for_timeout(1500); ok(pg.locator('#cfSem').count() == 1 and not pg.is_checked('#cfSem'), 'cupom: a pergunta do CPF começa sem resposta'); foto(pg, 'ac-6-cpf')
    pg.click('[data-cf="emitir"]'); pg.wait_for_timeout(300); ok('Digite o CPF ou marque' in pg.inner_text('#cfM'), 'não emite sem perguntar do CPF'); ok(not [1 for m, c, b in PED if b.get('acao') == 'emitir'], 'nada foi enviado antes da resposta')
    pg.check('#cfSem'); pg.click('[data-cf="emitir"]'); pg.wait_for_timeout(600); e = [b for m, c, b in PED if b.get('acao') == 'emitir']; ok(len(e) == 1 and e[0]['cpf'] == '' and e[0]['quem'] == 'juliana', 'emite sem CPF, no nome da vendedora')
    a = pg.evaluate('''async()=>{const P=CanvasRenderingContext2D.prototype,o=P.fillText,b=S.regs[0],k='preta',L=[];
      const f=fiscDot(k,319.8,{qtd:2,vUnit:159.9}),r={...b,total:319.8,pags:[{meio:'Pix',valor:319.8}],acs:[],itens:[['Armação avulsa · 2× preta',319.8,'','armacoes']],arms:[{ref:DOTS[k].cod,d:'Armação preta',q:2,p:159.9}]};
      P.fillText=function(t){L.push(String(t));return o.apply(this,arguments)};try{await viaTermica(r,8)}finally{P.fillText=o}
      return [f.ref,f.desc,viaItens(r).map(i=>i.t),L.some(t=>t.includes('0055 Armação')),Object.entries(DOTS).filter(([,d])=>!d.cod).map(([k])=>k)]}''')
    ok(a[0] == '0055' and a[1] == 'Armação para óculos 0055 (preta)' and a[2] == ['Armações', '0055 Armação preta · 2 × 159,90'] and a[3], 'bolinha preta: código 0055 do SS no comprovante e no item da nota'); ok(a[4] == ['rosa', 'clipon'], 'sem código confirmado: só rosa e clip-on de R$ 280')
    v = pg.evaluate("['vermelha','marrom'].map(k=>{const f=fiscDot(k,10);return [dotNum(DOTS[k]),f.ref,f.desc]})")
    ok(v == [['0024', '92', 'Armação para óculos 0024 (vermelha)'], ['0059', '116', 'Armação para óculos 0059 (marrom)']], 'vermelha 0024 e marrom 0059: número da equipe no papel, código do SS (92 e 116) na nota')
    v = pg.evaluate('''async()=>{const f=fiscDot('clippromo',180),R=[f.ref,f.desc,precoDot('clippromo')],esp=t=>new Promise(o=>setTimeout(o,t));
      novaVenda(EQUIPE[0]);document.querySelector('[data-cat="armacoes"]').click();await esp(300);const c=document.getElementById('armCod3'),bx=document.getElementById('armInfo3'),busca=async q=>{c.value=q;c.dispatchEvent(new Event('input',{bubbles:true}));await esp(700);return [...bx.querySelectorAll('button')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())};
      const L=await busca('0059'),P=await busca('0055'),pr=val('armP3');await busca('0059');bx.querySelector('[data-dotk="clippromo"]').click();await esp(300);const A=[S.res.tot,fiscalVenda([],S.res).itens.map(i=>i.ref)];
      document.querySelector('[data-arm="3"][data-amodo="cat"]').click();await busca('0059');bx.querySelector('[data-dotk="marrom"]').click();await esp(300);const B=[S.res.tot,fiscalVenda([],S.res).itens.map(i=>i.ref)];
      tiraCat('armacoes');document.querySelector('[data-cat="sol"]').click();await esp(300);const s=document.getElementById('solDesc');s.value='0059';s.dispatchEvent(new Event('input',{bubbles:true}));await esp(700);const Z=[...document.querySelectorAll('#solInfo button')].map(b=>b.dataset.sref);tiraCat('sol');
      S.canal='atacado';const X=[precoCat({ref:'CP0055',preco:59.9}),dotServe('CP0055'),precoCat({ref:'116',preco:59.9})];S.canal='varejo';return {R,L,P,pr,A,B,Z,X}}''')
    ok(v['X'] == [59.9, None, 59.9], 'atacado: clip-on 0059 e marrom com o preço de atacado (59,90)')
    ok(v['R'] == ['CP0055', 'Clip-on 0059', 180], 'clip-on de R$ 180 = CP0055'); print('     0059 na armação:', v['L'])
    ok(any('marrom' in x and '189,90' in x for x in v['L']) and any('Clip-on' in x and '180' in x for x in v['L']), '0059 mostra a marrom e o clip-on separados, cada um com o preço de varejo')
    ok(v['A'] == [180, ['CP0055']] and v['B'] == [189.9, ['116']], 'escolher um não vira o outro: clip-on 180,00 e marrom 189,90'); ok(v['pr'] == '' and any('159,90' in x for x in v['P']), 'digitar 0055 no varejo não puxa o preço de atacado (55,00)'); ok(v['Z'][0] == 'S0059', 'no óculos de sol, 0059 traz o solar em primeiro')
    v = pg.evaluate('''async()=>{const e=t=>new Promise(o=>setTimeout(o,t)),n=()=>document.querySelectorAll('#ssAtL [data-ati]').length,d=async q=>{const c=document.getElementById('ssAtq');c.value=q;c.dispatchEvent(new Event('input',{bubbles:true}));await e(700)};
      novaVenda(EQUIPE[0]);document.querySelector('[data-canal="atacado"]').click();await e(700);const R=[n(),!!document.getElementById('atNovo')];await d('otica');R.push(n());await d('');R.push(n());await d('zzz');R.push(document.getElementById('ssAtL').innerText.includes('Nenhum'));await d('otica');document.querySelector('[data-ati="2"]').click();await e(300);R.push(S.atacCli.nome);S.atacCli=null;document.querySelector('[data-canal="varejo"]').click();return R}''')
    ok(v == [0, True, 8, 0, True, 'Otica Exemplo 2'], 'atacado: nenhum nome antes de digitar; digitou, no máximo 8; apagou, some'); print('     ', v)
    tel = nav.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); tel.route('**/*', rota); tel.add_init_script("localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));")
    c = tel.new_page(); c.on('pageerror', lambda x: er.append(str(x))); c.goto(base + 'index.html'); c.wait_for_timeout(1500); c.evaluate("abreEntrada()"); c.click('#enBt')
    for d in '1470': c.click('#enKp button[data-k="%s"]' % d)
    c.wait_for_timeout(1200); c.click('text=Toque para assumir o próximo cliente'); c.wait_for_timeout(800); c.click('[data-cat="acessorios"]'); c.wait_for_timeout(900); c.fill('#acQ', '25x138'); c.press('#acQ', 'Enter'); c.fill('#acQ', 'estojo'); c.wait_for_timeout(150); c.click('#acRes [data-acref="15"]'); c.wait_for_timeout(300)
    ok(c.evaluate("document.documentElement.scrollWidth") <= 390 and c.evaluate("[...document.querySelectorAll('#sec-acessorios button,#sec-acessorios input')].every(e=>{const r=e.getBoundingClientRect();return !r.width||r.right<=390})"), 'celular: nada sai da tela'); c.evaluate("document.getElementById('sec-acessorios').scrollIntoView()"); c.wait_for_timeout(700); foto(c, 'ac-7-celular')
    SRV['nota'] = nota('autorizado', 9); pg.evaluate("NaveCupom.fechar()"); n0 = len([1 for m, c, b in PED if b.get('acao') == 'emitir'])
    pg.evaluate("abrirCupom(S.regs[0],pessoa('gabriele'))"); pg.wait_for_timeout(1500); tx = pg.inner_text('#cfM'); print('     botões:', pg.evaluate("[...document.querySelectorAll('#cfM [data-cf]')].map(b=>b.innerText)"))
    ok('nº 9' in tx and pg.locator('#cfM [data-cf="emitir"]').count() == 0 and len([1 for m, c, b in PED if b.get('acao') == 'emitir']) == n0, 'outra vendedora abre a mesma venda: vê o cupom pronto, sem botão de emitir'); foto(pg, 'ac-9-ja-emitido')
    ok(not er, 'zero pageerror ' + str(er)); nav.close()
srv.shutdown(); print('TUDO OK' if not falhas else '%d falha(s)' % falhas); sys.exit(1 if falhas else 0)
