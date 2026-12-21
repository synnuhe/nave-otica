import json,sys
def carrega(p):
    t=open(p).read()
    try: r=json.loads(t)['result']; return json.loads(r[r.index('['):r.rindex(']')+1])
    except Exception: return json.loads(t)
a={(x['cat'],x['nome']):x['h'] for x in carrega(sys.argv[1])}; b={(x['cat'],x['nome']):x['h'] for x in carrega(sys.argv[2])}
so_a=sorted(set(a)-set(b)); so_b=sorted(set(b)-set(a)); dif=sorted(k for k in set(a)&set(b) if a[k]!=b[k])
print('itens', len(a), len(b), '| só no 1º:', len(so_a), '| só no 2º:', len(so_b), '| definição diferente:', len(dif))
for k in so_a: print('  SÓ 1º', *k)
for k in so_b: print('  SÓ 2º', *k)
for k in dif: print('  DIFERE', *k)
