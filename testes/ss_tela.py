"""28/12/2026: a leitura de tela do SS (sem scripts) monta o pacote certo ou recusa. Páginas inventadas. Rodar: python3 testes/ss_tela.py"""
import copy, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'fonte/integracao-ss')); import ss_tela as s
falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
r = lambda c: ('-' if c < 0 else '') + '{:,}'.format(abs(c) // 100).replace(',', '.') + ',%02d' % (abs(c) % 100)
def g(d, x): return ['%sgeneric "%s" [ref_1]' % (' ' * d, x)] if len(x) > 2 else []   # a leitura de tela esconde textos de 1 ou 2 letras
def pagina(vs, res, forma=None):
    L = [' heading "Resumo" [ref_1]', ' generic "Número de Vendas" [ref_1]', ' heading "%d" [ref_1]' % res['n']]
    for k, n in (('bruto', 'Total Bruto'), ('desconto', 'Desconto (-)'), ('acrescimo', 'Acréscimo (+)'), ('trocas', 'Crédito Trocas (-)'), ('liquido', 'Total Líquido (=)'), ('fora', 'Adiantamentos recebidos fora do período (-)'), ('periodo', 'Total recebido no período (=)')): L += g(1, n) + [' heading "R$ %s" [ref_1]' % r(res[k])]
    L += [' list [ref_1]']
    for v in vs:
        L += ['  listitem [ref_1]'] + (['   link "%s" [ref_1] href="https://x/cadastro/cliente/abc"' % v['cli']] if v.get('cli') else g(3, '** CONSUMIDOR **')) + g(3, 'Litz Armações') + g(4, v.get('func', 'Funcionária Teste'))
        if v.get('obs'): L += g(3, 'Observação: ' + v['obs'])
        L += g(3, str(v['num'])) + (g(3, v['os']) if v.get('os') else []) + g(3, v.get('data', '28/12/2026') + ' 10:00') + (g(3, 'Trocas: R$ ' + r(v['troca'])) if v.get('troca') else []) + g(4 if v.get('troca') else 3, 'R$ ' + r(v['valor']))
        L += ['   list [ref_1]', '     link "Produtos/Serviços" [ref_1] href="#tabItens-z"', '   table [ref_1]'] + [x for c in ('Ref. - Produto', 'Validade', 'Qtde', 'Val. Unit.', 'Ajuste', 'Val. Un.Liq.', 'Desc./Acres.', 'Val. Total') for x in g(4, c)]
        for i in v['itens']: L += g(4, i['ref']) + ['%slink "%s" [ref_1] href="https://x/cadastro/produto/editar/%s"' % (' ' * (5 if len(i['ref']) > 2 else 4), i['p'], i['h'])] + [x for c in i['c'] for x in g(4, c)]
        if v.get('troca'): L += ['   table [ref_1]'] + g(4, 'Crédito utilizado na venda') + g(4, 'R$ ' + r(v['troca']))
        L += ['   table [ref_1]'] + [x for c in ('Tipo', 'Natureza', 'Data Lanc.', 'Data Crédito', 'Valor', 'Taxa', 'Valor Liq.', 'Forma Recebimento', 'Descrição') for x in g(4, c)]
        for d, c in v['pag']: L += g(4, 'Venda') + g(4, d) + g(4, '29/12/2026') + g(4, r(c)) + g(4, 'Pix') + g(4, 'Recebimento de venda.')
    return '\n'.join(L)
I = lambda ref, h, *c: dict(ref=ref, p='Produto Inventado', h=h, c=c); H = '28/12/2026'
V = [dict(num=90001, valor=12450, itens=[I('92', 'ozzyGG', '5', '24,90', '-', '24,90', '-', '124,50')], pag=[(H, 12450)]),
     dict(num=90002, valor=27674, os='4500', cli='Cliente Inventado', obs='teste', itens=[I('0055', 'q', '2', '55,00', '85,00', '140,00', '3,26', '276,74')], pag=[('20/12/2026', 10000), (H, 17674)]),
     dict(num=90003, valor=1800, troca=28000, itens=[I('REF1', 'w', '1', '298,00', '-', '298,00', '-', '298,00')], pag=[(H, 1800)]),
     dict(num=90004, valor=50000, itens=[I('REF2', 'e', '200', '2,50', '-', '2,50', '-', '500,00'), I('REF3', 'r', '1', '649,00', '649,00', '0,00', '-', '0,00')], pag=[(H, 50000)])]
R = dict(n=4, bruto=12450 + 28000 + 29800 + 50000, desconto=326, acrescimo=0, trocas=28000, liquido=91924, fora=10000, periodo=81924)
def roda(vs=V, res=R, de='2026-12-28', ate='2026-12-28', pg=2):
    try: return s.monta([pagina(vs[:pg], res), pagina(vs[pg:], res)], de, ate, {'ozzyGG': '92'}, {})
    except s.Falha as e: return e.tipo, str(e)
p, av = roda(); ok(p['estado'] == 'OK' and len(p['vendas']) == 4, 'quatro vendas em duas páginas'); a, b, c, d = p['vendas']
ok(a['itens'][0]['qtd'] == 5 and a['itens'][0]['ref'] == '92', 'quantidade e código escondidos: deduzidos e conferidos'); ok(b['itens'][0]['qtd'] == 2 and b['itens'][0]['unit'] == 14000 and b['os'] == '4500' and b['obs'] == 'teste' and b['cliente'] == 'Cliente Inventado', 'ajuste + desconto, OS, observação e cliente')
ok(c['troca'] == 28000 and c['valor'] == 1800, 'venda com crédito de troca'); ok(d['itens'][0]['qtd'] == 200 and 'qtd' not in d['itens'][1] and len(av) == 1, 'brinde sem quantidade visível: em branco e avisado, nunca inventado')
def muda(f, **k): x = copy.deepcopy(V); y = dict(R); f(x, y); return roda(x, y, **k)
ok(muda(lambda x, y: x.pop())[0] == 'INTERROMPIDA', 'falta uma venda: recusa'); ok(muda(lambda x, y: y.update(bruto=y['bruto'] + 1))[0] == 'DIVERGENCIA', 'bruto difere em 1 centavo: recusa'); ok(muda(lambda x, y: x[0]['pag'].append((H, 100)))[0] == 'DIVERGENCIA', 'pagamento não fecha: recusa')
ok(muda(lambda x, y: x[0].update(data='27/12/2026'))[0] == 'DIVERGENCIA', 'venda fora do período pedido: recusa'); ok(muda(lambda x, y: x[0]['itens'][0].update(c=('24,90', '124,50')))[0] == 'ESTRUTURA_MUDOU', 'coluna a menos: recusa')
def erro(t):
    try: s.monta(t, '2026-12-28', '2026-12-28', {}, {})
    except s.Falha as e: return e.tipo
ok(erro(['Senha Esqueceu a senha? ENTRAR']) == 'SEM_LOGIN' and erro([]) == 'SEM_DADOS', 'tela de login e nenhuma página: falha com o motivo certo'); ok(erro([pagina(V[:2], R), pagina(V[2:], dict(R, n=5))]) == 'INTERROMPIDA', 'venda nova no meio da leitura: pede para ler de novo')
print('%d FALHA(S)' % falhas if falhas else 'TUDO OK'); sys.exit(1 if falhas else 0)
