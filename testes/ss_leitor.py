#!/usr/bin/env python3
"""SS-003: testa o leitor das vendas do SS (fonte/integracao-ss/le_vendas_ss.js) numa imitação da lista do SS com vendas inventadas.
Nenhum pedido sai para a internet. Cada falha possível tem de aparecer como FALHA, com o tipo certo; nunca como leitura boa."""
import json, os, re, sys, hashlib, urllib.parse
from playwright.sync_api import sync_playwright
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JS = open(os.path.join(RAIZ, 'fonte/integracao-ss/le_vendas_ss.js'), encoding='utf-8').read(); falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + str(m)); falhas += 0 if c else 1
br = lambda c: ('%.2f' % (c / 100)).replace('.', ',') if c < 100000 else '%d.%03d,%02d' % (c // 100000, c // 100 % 1000, c % 100)
V = [{'num': 90000 + i, 'data': '22/12/2026', 'itens': [('T%d' % i, 'Armação teste %d' % i, 2, 5000 + i, 10000 + 2 * i)], 'pags': [('C', 'Venda', '22/12/2026', 10000 + 2 * i)], 'troca': 0} for i in range(1, 41)]
V[3].update(itens=[('A', 'Óculos <b>caro</b>', 1, 125000, 120000)], pags=[('C', 'Adiantamento', '05/12/2026', 60000), ('C', 'Venda', '22/12/2026', 60000)])
V[4].update(itens=[('B', 'Armação trocada', 1, 29800, 29800)], pags=[('C', 'Venda', '22/12/2026', 1800)], troca=28000)
for v in V: v['valor'] = sum(i[4] for i in v['itens']) - v['troca']
esc = lambda s: s.replace('<', '&lt;')
CI = ['Ref. - Produto', 'Validade', 'Qtde', 'Val. Unit.', 'Ajuste', 'Val. Un.Liq.', 'Desc./Acres.', 'Val. Total']; CF = ['Tipo', 'Natureza', 'Data Lanc.', 'Data Crédito', 'Valor', 'Taxa', 'Valor Liq.', 'Forma Recebimento', 'Descrição']
def cartao(v, m):
    ci = CI if m != 'coluna' else CI[:-1] + ['Preço']
    it = ''.join('<tr><td>%s <a href="/cadastro/produto/x">%s</a></td>%s</tr>' % (r, esc(p), ''.join('<td><span class="pull-left">%s</span></td>' % x for x in (q, br(u), '-', br(u), '-', br(t)))) for r, p, q, u, t in ([] if m == 'sem-itens' and v['num'] == 90007 else v['itens']))
    pg = ''.join('<tr>%s</tr>' % ''.join('<td>%s</td>' % x for x in (a, b, c, c, br(d if m != 'centavo' or v['num'] != 90009 else d - 1), 'Pix', 'teste')) for a, b, c, d in v['pags'])
    return '''<li class="card-principal" id="h%d"><div class="open-resumo"><span><a href="/cadastro/cliente/1">Cliente Inventado</a></span><span class="small">Litz Armações</span><span class="small"><span>Teste</span></span>
    <span class="big-text">%d</span> <span>%s 10:00</span> <div class="font-bold big-text">R$ %s</div></div><div class="tab-content"><div id="tabItens-h%d"><table><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>
    <div id="tabUsoCredito-h%d">%s</div><div id="tabFinanceiro-h%d"><table><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div></div></li>''' % (v['num'], v['num'], v['data'], br(v['valor']), v['num'], ''.join('<th>%s</th>' % c for c in ci), it, v['num'], ('Crédito utilizado na venda R$ ' + br(v['troca'])) if v['troca'] else '', v['num'], ''.join('<th>%s</th>' % c for c in CF), pg)
FORM = '<form id="formFilter" method="post"><input type="hidden" name="_token" value="x"><input type="hidden" name="clearFilter" value="0"><input name="filterForm[periodo][inicio]"><input name="filterForm[periodo][fim]"><select name="filterForm[situacao][]" multiple><option value="NORMAL">Ativa</option></select></form>'
def pagina(p, sit, m):
    if m == 'vazio' or sit == 'CANCELADO' and m != 'cancelada': return FORM + 'Não foi encontrada nenhuma venda usando o filtro selecionado!'
    vs = V if sit != 'CANCELADO' else [dict(V[0], num=91000, pags=[])]; t = vs[(p - 1) * 18:p * 18]; fim = p * 18 >= len(vs)
    if m == 'interrompe' and p == 2: return 'x'
    if m == 'corta' and p == 2: fim = True
    if m == 'sem-resumo': return FORM + ''.join(cartao(v, m) for v in t)
    s = lambda f: br(sum(f(v) for v in vs)); d = lambda q: [x for x in q if x[2] < '22/12/2026']
    r = 'Resumo Número de Vendas %d Total Bruto R$ %s Desconto (-) 0,54%% R$ %s Acréscimo (+) 0,00%% R$ 0,00 Crédito Trocas (-) 0,12%% R$ %s Total Líquido (=) 99,34%% R$ %s Adiantamentos recebidos fora do período (-) R$ %s Total recebido no período (=) R$ %s Foram encontradas %d vendas.' % (
        len(vs), s(lambda v: sum(i[2] * i[3] for i in v['itens'])), s(lambda v: sum(i[2] * i[3] - i[4] for i in v['itens'])), s(lambda v: v['troca']), s(lambda v: v['valor']), s(lambda v: sum(x[3] for x in v['pags'] if x[2] != '22/12/2026')), s(lambda v: sum(x[3] for x in v['pags'] if x[2] == '22/12/2026')), len(vs))
    return FORM + '<ul>' + ''.join(cartao(v, m) for v in t) + '</ul>' + r + ('' if fim else '<a href="?page=%d">›</a>' % (p + 1))
def roda(pg, m, op='{de:"22/12/2026",ate:"22/12/2026"}'):
    est = {'sit': 'NORMAL', 'posts': 0}
    def rota(route):
        q = route.request; u = urllib.parse.urlparse(q.url)
        if u.hostname != 'app.ssotica.com.br': return route.abort()
        if m == 'login' and est['posts'] >= 0 and u.path != '/': return route.fulfill(status=200, content_type='text/html; charset=utf-8', body='<form><input type="password"></form>')
        if m == 'queda' and 'page=2' in u.query: return route.abort()
        if m == 'filtro' and u.path != '/': return route.fulfill(status=200, content_type='text/html; charset=utf-8', body='<form id="formFilter"></form>')
        if q.method == 'POST': est['sit'] = urllib.parse.parse_qs(q.post_data).get('filterForm[situacao][]', ['NORMAL'])[0]; est['posts'] += 1
        p = int((urllib.parse.parse_qs(u.query).get('page') or ['1'])[0])
        route.fulfill(status=500 if m == 'erro500' and p == 2 else 200, content_type='text/html; charset=utf-8', body='<html><body>%s</body></html>' % ('' if u.path == '/' else pagina(p, est['sit'], m)))
    pg.unroute_all(); pg.route('**/*', rota); pg.goto('https://app.ssotica.com.br/'); return pg.evaluate('async()=>{%s\nreturn await naveLeVendasSS(%s)}' % (JS, op))
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), ); pg = b.new_page()
    r = roda(pg, ''); d = json.loads(r['texto'])
    ok(r['estado'] == 'OK' and r['n'] == 40 and d['resumo']['liquido'] == sum(v['valor'] for v in V), '40 vendas em 3 páginas, iguais ao resumo do SS: %s %s' % (r['estado'], r.get('motivo')))
    ok(hashlib.sha256(r['texto'].encode()).hexdigest() == r['sha'], 'a conferência do pacote confere')
    x = {v['num']: v for v in d['vendas']}; ok(x[90005]['troca'] == 28000 and x[90005]['valor'] == 1800 and x[90005]['itens'][0]['total'] == 29800, 'venda com crédito de troca separa troca e dinheiro')
    ok([p['valor'] for p in x[90004]['pagamentos']] == [60000, 60000] and x[90004]['func'] == 'Teste' and 'Cliente Inventado' not in r['texto'], 'pagamentos e funcionária certos; nome do cliente não vai sem pedir')
    r2 = roda(pg, '', '{de:"22/12/2026",ate:"22/12/2026",completas:%s}' % [v['num'] for v in V[:39]]); ok(r2['estado'] == 'OK' and len(r2['texto']) < len(r['texto']) / 2 and sum(1 for v in json.loads(r2['texto'])['vendas'] if 'itens' in v) == 1, 'vendas já completas vão resumidas (%d → %d letras)' % (len(r['texto']), len(r2['texto'])))
    ok(roda(pg, 'cancelada')['canceladas'] == [91000], 'venda cancelada no SS é avisada'); r = roda(pg, 'vazio'); ok(r['estado'] == 'OK' and r['n'] == 0, 'dia sem venda é diferente de falha')
    for m, tipo, nome in [('login', 'SEM_LOGIN', 'SS fora do login'), ('filtro', 'ESTRUTURA_MUDOU', 'filtro da página mudou'), ('coluna', 'ESTRUTURA_MUDOU', 'coluna mudou de nome'), ('sem-resumo', 'ESTRUTURA_MUDOU', 'resumo sumiu'), ('interrompe', 'INTERROMPIDA', 'página 2 veio vazia'),
                          ('queda', 'INTERROMPIDA', 'internet caiu no meio'), ('erro500', 'INTERROMPIDA', 'SS deu erro no meio'), ('corta', 'INTERROMPIDA', 'faltou uma página'), ('sem-itens', 'DADOS_AUSENTES', 'venda sem itens'), ('centavo', 'DIVERGENCIA', '1 centavo de diferença')]:
        r = roda(pg, m); ok(r['estado'] == 'FALHA' and r['tipo'] == tipo, '%s → %s: %s' % (nome, r.get('tipo'), r.get('motivo')))
    b.close()
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
