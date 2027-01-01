"""Venda aberta na nuvem (22/12/2026): tudo o que é digitado vai para o banco; acabou a bateria ou trocou de celular, entra com o PIN e continua do ponto em que parou.
Dois celulares simulados com o mesmo servidor SIMULADO. Dados fictícios. Rodar: python3 testes/venda_dois_aparelhos.py"""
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
PINS = {'1470': ('juliana', 'funcionaria'), '3690': ('sandi', 'funcionaria'), '2580': ('pai', 'gerencia')}
SRV = {'nota': None, 'mudou': None, 'pag': 0}; PED = []; SEQ = [6]; EST = {}; REG = {}; REL = [0]
def hora():
    REL[0] += 1; return '2026-12-22T20:%02d:%02d.%03dZ' % (REL[0] // 60000 % 60, REL[0] // 1000 % 60, REL[0] % 1000)
def nota(st, n=7): return {'ref': 'x', 'os': 'X', 'status': st, 'numero': n, 'serie': 3, 'ambiente': 'homologacao', 'valor': 100, 'criado_em': '2026-12-22T15:00:00Z', 'chave': 'NFe' + '4' * 44, 'payload': {'items': [], 'formas_pagamento': []}, 'resposta': {}}
def rota(route):
    q = route.request; u = q.url
    if u.startswith(base) or u.startswith('blob:') or u.startswith('data:'): return route.continue_()
    if 'supabase.co' not in u: return route.abort()
    r = lambda o, s=200: route.fulfill(status=s, content_type='application/json', body=json.dumps(o), headers={'access-control-allow-origin': '*'})
    if q.method == 'OPTIONS': return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
    cam = re.sub(r'^https://[^/]+', '', u).split('?')[0]; b = json.loads(q.post_data or '{}') if q.method == 'POST' else {}
    PED.append((q.method, cam, b))
    if cam == '/rest/v1/estado':
        if q.method == 'POST': EST[b['chave']] = dict(b, atualizado_em=hora()); return r(None, 201)
        m = re.search(r'chave=eq\.([^&]+)', u)
        if m: import urllib.parse; k = urllib.parse.unquote(m.group(1)); return r([EST[k]] if k in EST else [])
        return r(sorted(EST.values(), key=lambda x: x['atualizado_em']))
    if cam == '/rest/v1/registros':
        if q.method == 'POST': REG.setdefault('_n', []).append(b['os']); REG[b['os']] = {'os': b['os'], 'dados': b['dados'], 'atualizado_em': hora()}; return r(None, 201)
        if 'versao_base' in u or 'os_aberta' in u or 'os_leve' in u: return r({'message': 'coluna'}, 400)  # banco antigo, sem as colunas novas
        return r(sorted([v for k, v in REG.items() if k != '_n'], key=lambda x: x['atualizado_em']))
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
    if cam == '/rest/v1/rpc/proxima_os': SEQ[0] += 1; return r(SEQ[0])
    if cam == '/rest/v1/nave_config': return r([{'valor': {'ativo': True, 'ambiente': 'homologacao', 'serie': 3}}])
    if cam.startswith('/rest/v1/rpc/ges_'): return r({})
    if cam.startswith('/rest/v1/rpc/'): return r(None)
    return r([]) if q.method == 'GET' else r(None, 201)
def foto(p, n, alvo=None):
    if CAP: (p.query_selector(alvo) if alvo else p).screenshot(path=os.path.join(CAP, n + '.png'))
class Cel:
    def __init__(s, nav, nome):
        s.on = True; s.er = []; c = s.c = nav.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
        c.route('**/*', lambda rt: rota(rt) if s.on or 'supabase.co' not in rt.request.url else rt.abort())
        c.add_init_script("if(!localStorage.getItem('nave-nuvem-sessao'))localStorage.setItem('nave-nuvem-sessao', JSON.stringify({access:'a',refresh:'r',expira:Date.now()+36e5,email:'loja@teste.invalid'}));if(!localStorage.getItem('ap_t')){localStorage.setItem('ap_t','%s')}" % nome); s.abre()
    def abre(s): s.p = s.c.new_page(); s.p.on('pageerror', lambda x: s.er.append(str(x))); s.p.goto(base + 'index.html'); s.p.wait_for_timeout(2000)
    def pin(s, n='1470'): s.p.evaluate("abreEntrada()"); s.p.click('#enBt'); s.p.keyboard.type(n); s.p.wait_for_timeout(2200)
    def e(s, js): return s.p.evaluate(js)
with sync_playwright() as pw:
    nav = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    A = Cel(nav, 'A'); B = Cel(nav, 'B'); ok(A.e("NaveNuvem.status().aparelho") != B.e("NaveNuvem.status().aparelho"), 'dois aparelhos diferentes')
    A.pin(); A.e("novaVenda(S.sess)"); A.p.wait_for_timeout(600); o = A.e("S.os"); A.p.wait_for_timeout(3000); ok('venda:' + o not in EST, 'venda vazia não vai para o banco')
    A.p.fill('#nome', 'CLIENTE EXEMPLO'); A.p.fill('#cpf', '52998224725'); A.p.wait_for_timeout(3200); ok(((EST.get('venda:' + o) or {}).get('dados') or {}).get('cliente') == 'CLIENTE EXEMPLO', 'digitou o nome: já está no banco em ~2 s, sem tocar em nada')
    A.p.click('[data-cat="grau"]'); A.p.wait_for_timeout(300); A.e("(()=>{const l=LENTES.find(o=>o.fab==='HO'&&o.preco>500);S.lens[0].sel=l;S.lens[0].q='HO ';$('rx1-OD-esf').value='2,00';$('rx1-OD-cil').value='0,50';$('m1-dnpOd').value='31,0';S.fotos[1]=['data:image/jpeg;base64,'+'A'.repeat(5000)];render();autoGrava();})()")
    A.p.click('[data-cat="acessorios"]'); A.p.wait_for_timeout(300); A.p.fill('#acQ', '3x138'); A.p.press('#acQ', 'Enter'); A.p.wait_for_timeout(3500)
    d = EST['venda:' + o]['dados']; ok(d['acs'][0]['q'] == 3 and d['inputs']['rx1-OD-esf']['v'] == '2,00' and 'base64' not in json.dumps(d) and len([k for k in EST if k.startswith('foto:')]) == 1, 'lente, receita, medidas, acessórios e foto no banco (foto guardada uma vez só)')
    n0 = len([1 for m, c, b in PED if c == '/rest/v1/estado' and m == 'POST' and b['chave'].startswith('venda:')]); A.p.wait_for_timeout(4000); n1 = len([1 for m, c, b in PED if c == '/rest/v1/estado' and m == 'POST' and b['chave'].startswith('venda:')]); ok(n0 == n1, 'parada, não fica gravando à toa'); foto(A.p, 'dois-1-celular-A')
    A.on = False  # acabou a bateria
    B.pin(); ok('CLIENTE EXEMPLO' in B.p.inner_text('#sheet') and o in B.p.inner_text('#sheet'), 'outro celular, só o PIN: a venda aparece'); foto(B.p, 'dois-2-celular-B-pin')
    B.p.click('#sheet >> text=CLIENTE EXEMPLO'); B.p.wait_for_timeout(1500); x = B.e("[S.os,val('nome'),val('cpf').replace(/\\D/g,''),S.lens[0].sel&&S.lens[0].sel.fab,val('rx1-OD-esf'),val('rx1-OD-cil'),val('m1-dnpOd'),S.acs[0].q,(S.fotos[1][0]||'').slice(0,15),planoCodigos().atual[0]]")
    ok(x == [o, 'CLIENTE EXEMPLO', '52998224725', 'HO', '2,00', '0,50', '31,0', 3, 'data:image/jpeg', o + 'HO1'], 'continua do ponto em que parou, mesma OS e sub-OS: ' + str(x)); foto(B.p, 'dois-3-celular-B-continua')
    B.p.fill('#tel', '41900001111'); B.p.wait_for_timeout(3200); ok(EST['venda:' + o]['dados']['inputs']['tel']['v'].startswith('(41)'), 'o que ela muda no segundo celular também vai para o banco')
    A.on = True; A.e("NaveNuvem.sincronizar()"); A.p.wait_for_timeout(2500); ok('continuou em outro celular' in A.p.inner_text('#sheet'), 'o primeiro celular volta e avisa'); foto(A.p, 'dois-4-celular-A-volta'); A.p.wait_for_timeout(2500); ok(EST['venda:' + o]['dados']['inputs']['tel']['v'].startswith('(41)'), 'a cópia velha não apaga a nova')
    A.p.click('#sheet >> text=Continuar aqui'); A.p.wait_for_timeout(1200); ok(A.e("val('tel')").startswith('(41)'), 'e pode continuar nele também'); A.e("show('fila')")
    # sem internet
    A.on = False; A.e("show('venda')"); A.p.fill('#nome', 'CLIENTE SEM REDE'); A.p.wait_for_timeout(3000); ok(EST['venda:' + o]['dados']['cliente'] == 'CLIENTE EXEMPLO', 'sem internet: fica guardado no aparelho'); A.on = True; A.e("NaveNuvem.sincronizar()"); A.p.wait_for_timeout(2500); ok(EST['venda:' + o]['dados']['cliente'] == 'CLIENTE SEM REDE', 'voltou a internet: vai sozinho')
    # fechou o app sem avisar e abriu de novo
    A.p.fill('#nome', 'CLIENTE FECHOU'); A.p.close(run_before_unload=False); A.abre(); A.pin(); ok('CLIENTE FECHOU' in A.p.inner_text('#sheet') or 'CLIENTE FECHOU' in str(A.e("Object.values(S.salvas).map(v=>v.cliente)")), 'fechou o app no meio: a última palavra está lá'); A.e("fechaSheet()")
    # colega digita o CPF do mesmo cliente
    B.e("NaveNuvem.sincronizar()"); B.p.wait_for_timeout(1500); B.e("fechaSheet();sairSess()"); B.pin('3690'); B.e("fechaSheet();novaVenda(S.sess)"); B.p.wait_for_timeout(500); o2 = B.e("S.os"); B.p.type('#cpf', '52998224725'); B.p.wait_for_timeout(1200)
    ok('já tem venda em aberto' in B.p.inner_text('#sheet') and 'Juliana' in B.p.inner_text('#sheet'), 'digitou o CPF: mostra a venda em aberto e de quem é'); foto(B.p, 'dois-5-cpf'); B.p.click('#sheet >> text=Venda de Juliana'); B.p.wait_for_timeout(1200); ok(B.e("[S.os,S.dona[0],S.pessoa[0]]") == [o, 'juliana', 'sandi'], 'continua a mesma OS e o crédito segue de quem começou'); ok(o2 not in str([k for k in EST if not EST[k]['dados'].get('fim')]), 'a venda aberta à toa some')
    # conclui num, some do outro
    B.p.click('[data-cat="grau"]'); B.p.wait_for_timeout(400); B.e("(()=>{const {saldo}=totais();S.pags.push({meio:'Pix',valor:saldo,parc:1});status();})()"); B.p.click('#fim'); B.p.wait_for_timeout(3500); ok(EST['venda:' + o]['dados'].get('fim') and o in REG and [k for k in EST if k.startswith('foto:') and EST[k]['dados'].get('u')] == [], 'concluiu: vira OS de verdade e o rascunho é encerrado')
    A.e("NaveNuvem.sincronizar()"); A.p.wait_for_timeout(2000); ok(A.e("[Object.keys(S.salvas).length,S.os,S.regs.filter(r=>r.os==='%s').length]" % o) == [0, None, 1], 'no outro celular a venda aberta sai e fica só a OS concluída')
    # prazo e fila
    A.e("fechaSheet();novaVenda(S.sess)"); A.p.wait_for_timeout(500); o3 = A.e("S.os"); A.p.fill('#nome', 'VOLTA DEPOIS'); A.p.wait_for_timeout(3000); A.e("show('fila');S.toque=Date.now()-4*3600e3;guardaAtual();S.salvas['%s'].t=S.salvas['%s'].toque;renderFila()" % (o3, o3)); ok(A.e("situacao('juliana')") == 'livre' and A.e("expiraVendas()") == 0, 'venda esperando o cliente não prende a vendedora nem é cancelada')
    A.e("S.salvas['%s'].toque=Date.now()-8*864e5" % o3); ok(A.e("expiraVendas()") == 1, '7 dias sem ninguém mexer: vira venda cancelada'); A.p.wait_for_timeout(2500); B.e("NaveNuvem.sincronizar()"); B.p.wait_for_timeout(1500); ok(B.e("[!!S.salvas['%s'],(S.regs.find(r=>r.os==='%s')||{}).cancelada]" % (o3, o3)) == [False, True] and REG['_n'].count(o3) <= 2, 'e aparece cancelada nos outros celulares, uma vez só')
    ok(not A.er and not B.er, 'zero pageerror ' + str(A.er + B.er)); nav.close()
srv.shutdown(); print('TUDO OK' if not falhas else '%d falha(s)' % falhas); sys.exit(1 if falhas else 0)
