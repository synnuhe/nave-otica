"""Gera OS FICTÍCIAS (nenhum dado real) no formato que o app grava. Cerca de 40 por dia útil, ~2,5 KB cada, com pendências antigas de propósito.
Uso: gera(n, agora_ms) -> gerador de (os, dados). Mesma semente = mesmas OS."""
import random
DIA = 86400000; DONAS = [('juliana', 'JU'), ('glaucia', 'GL'), ('sandi', 'SA'), ('nicole', 'NI'), ('gabriele', 'GA')]
N1 = 'Ana Bia Caio Davi Elisa Fabio Gina Hugo Iris João José Lia Márcia Nélio Olga Paulo Rita Saulo Tânia Ugo Vera Zélia'.split()
N2 = 'Almeida Barros Conceição Dias Esteves Farias Gonçalves Hipólito Izidoro Jardim Lima Muñoz Nogueira Ortiz Prado Queirós Ramalho Simões Tavares Uchôa'.split()
def gera(n, agora, semente=7):
    r = random.Random(semente); por_dia = 40; seq = {}
    for i in range(n):
        idade = (n - 1 - i) / por_dia; data = int(agora - idade * DIA - r.random() * DIA / por_dia); dona, pre = r.choice(DONAS); seq[pre] = seq.get(pre, 0) + 1; os_ = 'OS%s%04d' % (pre, seq[pre])
        grau = r.random() < .62; tot = r.randrange(9000, 210000) / 100; nome = '%s %s %04d' % (r.choice(N1), r.choice(N2), r.randrange(4000)); ev = [[data, 'Venda concluída por ' + dona]]
        # quanto mais velha, mais provável estar pronta; ~1% das antigas ficou parada em algum ponto (é o que não pode sumir)
        parada = r.random() < .01; alvo = 3 if idade > 25 and not parada else r.choice([0, 1, 1, 2]) if (idade < 12 or parada) else r.choice([2, 3, 3])
        fichas = []
        if grau:
            for k in range(r.choice([1, 1, 1, 2])):
                st = alvo if k == 0 or alvo == 3 else r.choice([alvo, min(3, alvo + 1)]); sub = '%sHO%d' % (os_, k + 1); f = {'os': os_, 'sub': sub, 'st': st, 'fab': 'HO', 'produto': 'Lente fictícia 1.59', 'familia': '', 'cliente': nome, 'log': [],
                     'rx': {o: {'esf': '-1,25', 'cil': '-0,50', 'eixo': '90', 'add': ''} for o in ('OD', 'OE')}, 'md': {'dnpOd': '31,0', 'dnpOe': '31,5', 'altOd': '18', 'altOe': '18', 'h': '52', 'v': '38', 'd': '54', 'p': '18'}, 'obs': 'texto fictício ' * 6}
                for q, (t, c) in enumerate([('enviado ao laboratório', 'tLab'), ('recebido do laboratório', 'tVolta'), ('entregue ao cliente', 'tEnt')]):
                    if st > q: tq = int(min(agora, data + (1 + q * 4 + r.random()) * DIA)); f[c] = tq; ev.append([tq, '%s: %s por %s' % (sub, t, dona)])
                if st == 3 and r.random() < .004: f['ass'] = [{'n': 1, 't': int(agora - DIA), 'tEnt': None}]
                fichas.append(f)
        mst = min([f['st'] for f in fichas]) if fichas else 3; ev.sort(key=lambda e: e[0])
        pago = tot if (mst == 3 and r.random() > .006) else round(tot * r.choice([.3, .5, 1]), 2)
        d = {'v': 2, 'os': os_, 'sub': [f['sub'] for f in fichas], 'avulsos': [], 'cli': {'nome': nome, 'tel': '(00) 0%04d-%04d' % (r.randrange(9999), r.randrange(9999)), 'cpf': '000.%03d.%03d-00' % (r.randrange(999), r.randrange(999)), 'ss': None}, 'dona': dona, 'fin': dona, 'comissao': True, 'data': data, 'canal': 'varejo',
             'itens': [['Lentes', tot]], 'bruto': tot, 'desc': 0, 'promo': 0, 'total': tot, 'pags': [{'meio': r.choice(['Pix', 'Crédito', 'Dinheiro']), 'valor': pago}], 'etapa': 4 if mst == 3 else mst, 'grau': grau, 'fichas': fichas, 'eventos': ev, 'nf': r.random() < .7, 'ex': False,
             'hist': [], 'fotos': [], 'recFotos': [], 'fiscal': {'v': 1, 'itens': [{'n': 1, 'desc': 'Item fictício', 'vLiq': tot, 'qtd': 1}], 'total': tot, 'soma': tot, 'alerta': '', 'pend': ['Item: sem código'] if r.random() < .02 else []}}
        x = r.random()
        if x < .015: d.update(cancelada=True, semPag=True, perdida=True, semPagMotivo='desistiu', fiscal=None, nf=True, pags=[], rasc={'inputs': {}})
        elif x < .022: d.update(semPag=True, pags=[], semPagDesde=data, **({'perdida': True} if idade > 7 else {}))
        yield os_, d
