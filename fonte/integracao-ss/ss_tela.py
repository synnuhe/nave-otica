"""NAVE, integração SS (28/12/2026). Monta o pacote das vendas a partir das páginas do SS salvas pela leitura de tela (read_page) do navegador do Claude.
Existe porque o navegador desliga os scripts no SS depois que a senha é digitada por cartão seguro, e le_vendas_ss.js precisa deles.
SÓ LÊ. Não presume nada: textos de 1 ou 2 letras não aparecem na leitura de tela, então
 - quantidade = (total + desconto) / valor unitário, e a soma tem de dar o Total Bruto do próprio SS;
 - "C"/"D" do pagamento: a soma tem de dar o valor da venda (uma devolução escondida não fecharia);
 - código curto do produto vem do identificador do produto (refs_curtas.json, tirado do histórico); sem ele, fica vazio e é avisado;
 - brinde (unitário zero) com quantidade escondida: vai em branco e é avisado (ou --qtd VENDA:PRODUTO=N).
Uso: python3 ss_tela.py --de AAAA-MM-DD --ate AAAA-MM-DD [--desde ARQUIVO_MARCA] [--entrega SENHA] [--qtd ...] [--pasta GLOB]
Mostra só totais e a conferência (sha). Nunca mostra cliente."""
import argparse, glob, hashlib, json, os, re, sys, urllib.request
AQUI = os.path.dirname(os.path.abspath(__file__)); U = 'https://ypysfxtfwxjsnwfktivj.supabase.co/rest/v1/rpc/ss_entrega'; K = 'sb_publishable_L87sv-fJFhAFZcOyHVybbw_F1L-4A11'  # chave publicável, a mesma do app
LIN = re.compile(r'^( *)(\w+)(?: "(.*)")? \[ref_\d+\](?: href="([^"]*)")?(?: .*)?$', re.S); DIN = r'^-?(?:R\$ ?)?-?[\d.]*\d,\d\d$'
class Falha(Exception):
    def __init__(s, tipo, motivo): super().__init__(motivo); s.tipo = tipo
cent = lambda x: round(float(re.sub(r'[R$ .]', '', x).replace(',', '.')) * 100)
num = lambda x: bool(re.match(DIN, x)); dt = lambda x: bool(re.fullmatch(r'\d\d/\d\d/\d{4}', x)); iso = lambda x: '-'.join(reversed(x[:10].split('/')))
def carrega(f):
    t = open(f, encoding='utf8').read()
    try: return ''.join(x.get('text', '') for x in json.loads(t) if x.get('type') == 'text')
    except (ValueError, AttributeError, TypeError): return t
def resumo(t):
    r = t[t.index('"Resumo"'):][:3000]
    def g(k):
        m = re.search(re.escape(k) + r'" .*?heading "(R\$ -?[\d.,]+)"', r, re.S)
        if not m: raise Falha('ESTRUTURA_MUDOU', 'o resumo do SS mudou: ' + k)
        return cent(m.group(1))
    n = re.search(r'Número de Vendas" .*?heading "([\d.]+)"', r, re.S)
    if not n: raise Falha('ESTRUTURA_MUDOU', 'não achei o número de vendas')
    return dict(n=int(n.group(1).replace('.', '')), bruto=g('Total Bruto'), desconto=g('Desconto (-)'), acrescimo=g('Acréscimo (+)'), trocas=g('Crédito Trocas (-)'), liquido=g('Total Líquido (=)'), fora=g('Adiantamentos recebidos fora do período (-)'), periodo=g('Total recebido no período (=)'))
def blocos(t):
    N = [(len(m[1]), m[2], m[3] or '', m[4] or '') for m in map(LIN.match, t[t.index('"Resumo"'):].split('\n')) if m]
    i = [k for k, y in enumerate(N) if y[1] == 'listitem' and y[0] == 2 and any('#tabItens-' in z[3] for z in N[k:k + 90])]
    return [N[a:b] for a, b in zip(i, i[1:] + [len(N)])]
def item(n, r, qtd):
    q3 = int(r.pop(0)) if r and re.fullmatch(r'\d{3,}', r[0]) else None
    if r and dt(r[0]): r = r[1:]                                        # validade
    if q3 is None and r and re.fullmatch(r'\d{3,}', r[0]): q3 = int(r.pop(0))
    if len(r) not in (3, 4, 5) or not all(map(num, r)): raise Falha('ESTRUTURA_MUDOU', 'item com colunas diferentes na venda %d' % n)
    v = [cent(x) for x in r]; o = dict(tabela=v[0], total=v[-1]); desc = 0
    if v[-1] == 0 and 0 in v[1:-1] or v[-1] == 0 and len(v) == 3 and v[1] == 0:
        o['unit'] = 0
        if len(v) == 4: o['ajuste'] = r[1]
    elif len(v) == 5: o.update(ajuste=r[1], unit=v[2], desc_acres=r[3]); desc = v[3]
    elif len(v) == 4 and v[2] and v[3] % v[2] == 0 and abs(v[2] - v[0]) == v[1]: o.update(ajuste=r[1], unit=v[2])
    elif len(v) == 4 and v[1] and (v[2] + v[3]) % v[1] == 0: o.update(unit=v[1], desc_acres=r[2]); desc = v[2]
    else: o['unit'] = v[-2]
    if o['unit']:
        d = (o['total'] + desc) / o['unit']
        if d < 1 or abs(d - round(d)) > 1e-9: raise Falha('DADOS_AUSENTES', 'não consegui deduzir a quantidade na venda %d' % n)
        o['qtd'] = round(d)
        if q3 not in (None, o['qtd']): raise Falha('DIVERGENCIA', 'quantidade lida e calculada diferem na venda %d' % n)
    else: o['qtd'] = q3 or qtd
    return o
def venda(v, refs, qtds, avisos):
    p, T = [], []
    for y in v[1:]:
        if y[1] == 'table': T.append([]); aberta = True; continue
        if T and y[0] <= 3: aberta = False
        if not T: p.append(y)
        elif aberta: T[-1].append(y)
    i = next((k for k, y in enumerate(p) if y[2] == 'Litz Armações' and y[0] == 3), None)
    if i is None or p[i + 1][0] != 4: raise Falha('ESTRUTURA_MUDOU', 'não achei a funcionária numa venda')
    z = [y[2] for y in p[i + 1:]]; o = dict(func=z[0], os='', troca=0, itens=[], pagamentos=[]); k = 1
    while not re.fullmatch(r'\d{5,6}', z[k]):
        if z[k].startswith('Observação:'): o['obs'] = z[k][11:].strip()
        k += 1
    o['num'] = int(z[k]); k += 1
    if re.fullmatch(r'\d{3,6}', z[k]): o['os'] = z[k]; k += 1
    m = re.fullmatch(r'(\d\d/\d\d/\d{4}) (\d\d:\d\d)', z[k]); k += 1
    if not m: raise Falha('ESTRUTURA_MUDOU', 'não achei a data da venda %d' % o['num'])
    o['data'], o['hora'] = iso(m[1]), m[2]
    if z[k].startswith('Trocas:'): o['troca'] = cent(z[k][7:]); k += 1
    if not z[k].startswith('R$'): raise Falha('ESTRUTURA_MUDOU', 'não achei o valor da venda %d' % o['num'])
    o['valor'] = cent(z[k]); c = [y[2] for y in p[:i] if '/cadastro/cliente/' in y[3]]; o['cliente'] = c[0] if c else ''; n = o['num']
    for t in T:
        cab = {y[2] for y in t}
        if 'Ref. - Produto' in cab:
            t = t[next(q for q, y in enumerate(t) if y[2] == 'Val. Total') + 1:]; ls = [q for q, y in enumerate(t) if '/cadastro/produto' in y[3]]; com = [q - 1 if q and t[q][0] == 5 else q for q in ls]
            for a, b, q in zip(com, com[1:] + [len(t)], ls):
                h = t[q][3].split('/')[-1]; it = item(n, [y[2] for y in t[q + 1:b]], qtds.get('%d:%s' % (n, h))); it.update(produto=t[q][2], prod_hash=h, ref=t[a][2] if a < q else refs.get(h, ''))
                if not it['qtd']: it.pop('qtd'); avisos.append('venda %d: brinde %s sem quantidade visível, vai em branco' % (n, h))
                if not it['ref']: avisos.append('venda %d: produto %s sem código visível' % (n, h))
                o['itens'].append(it)
        elif 'Forma Recebimento' in cab:
            x = [y[2] for y in t[next(q for q, y in enumerate(t) if y[2] == 'Descrição') + 1:]]; ini = [q for q in range(len(x) - 3) if dt(x[q + 1]) and dt(x[q + 2]) and num(x[q + 3])]
            if x and (not ini or ini[0]): raise Falha('ESTRUTURA_MUDOU', 'pagamento fora do formato na venda %d' % n)
            for a, b in zip(ini, ini[1:] + [len(x)]): r = x[a:b]; o['pagamentos'].append(dict(tipo='C', natureza=r[0], lancamento=r[1], credito=r[2], valor=cent(r[3]), forma=r[-2], descricao=r[-1]))
    if sum(i['total'] for i in o['itens']) != o['valor'] + o['troca'] or sum(q['valor'] for q in o['pagamentos']) != o['valor']: raise Falha('DIVERGENCIA', 'itens ou pagamentos não fecham na venda %d' % n)
    return o
def monta(textos, de, ate, refs, qtds):
    R, V, avisos = None, {}, []
    for t in textos:
        if '"Resumo"' not in t: raise Falha('SEM_LOGIN' if 'Esqueceu a senha' in t else 'ESTRUTURA_MUDOU', 'página sem a lista de vendas')
        r = resumo(t)
        if R not in (None, r): raise Falha('INTERROMPIDA', 'entrou venda nova no meio da leitura: ler de novo')
        R = r
        for b in blocos(t): v = venda(b, refs, qtds, avisos); V[v['num']] = v
    if R is None: raise Falha('SEM_DADOS', 'nenhuma página lida')
    L = [V[k] for k in sorted(V)]
    if len(L) != R['n']: raise Falha('INTERROMPIDA', 'o SS diz %d vendas e li %d: falta página' % (R['n'], len(L)))
    if any(not de <= v['data'] <= ate for v in L): raise Falha('DIVERGENCIA', 'a lista não está no período pedido')
    s = lambda f: sum(map(f, L)); tem = dict(bruto=s(lambda v: sum(i.get('qtd', 0) * i['unit'] for i in v['itens'])), trocas=s(lambda v: v['troca']), liquido=s(lambda v: v['valor']), fora=s(lambda v: sum(p['valor'] for p in v['pagamentos'] if iso(p['lancamento']) < de)))
    tem['periodo'] = tem['liquido'] - tem['fora']; dif = ['%s: SS %.2f, lido %.2f' % (k, R[k] / 100, tem[k] / 100) for k in tem if tem[k] != R[k]]
    if dif: raise Falha('DIVERGENCIA', '; '.join(dif))
    return dict(estado='OK', de=de, ate=ate, resumo=R, vendas=L), avisos
if __name__ == '__main__':
    a = argparse.ArgumentParser(); [a.add_argument('--' + x) for x in ('de', 'ate', 'desde', 'entrega')]; a.add_argument('--qtd', action='append', default=[]); a.add_argument('--pasta', default='/tmp/claude-tool-results/*/*Claude_Browser__*'); a = a.parse_args(); avisos = []
    corte = os.path.getmtime(a.desde) if a.desde else 0; fs = [f for f in glob.glob(a.pasta) if f.endswith('.txt') and os.path.getmtime(f) >= corte]
    try: p, avisos = monta([carrega(f) for f in fs], a.de, a.ate, json.load(open(AQUI + '/refs_curtas.json')), {k: int(n) for k, n in (q.split('=') for q in a.qtd)})
    except Falha as e: p = dict(estado='FALHA', tipo=e.tipo, motivo=str(e), de=a.de, ate=a.ate)
    except Exception as e: p = dict(estado='FALHA', tipo='ESTRUTURA_MUDOU', motivo='a tela do SS mudou (%s)' % type(e).__name__, de=a.de, ate=a.ate)
    t = json.dumps(p, ensure_ascii=False); print(json.dumps(dict(estado=p['estado'], tipo=p.get('tipo'), motivo=p.get('motivo'), paginas=len(fs), n=len(p.get('vendas', [])), resumo=p.get('resumo'), avisos=avisos, sha=hashlib.sha256(t.encode()).hexdigest()), ensure_ascii=False))
    if a.entrega: print('entrega:', urllib.request.urlopen(urllib.request.Request(U, data=json.dumps(dict(p_senha=a.entrega, p_texto=t)).encode(), headers={'apikey': K, 'Content-Type': 'application/json'})).read().decode())
    sys.exit(0 if p['estado'] == 'OK' else 2)
