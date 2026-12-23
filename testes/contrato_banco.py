#!/usr/bin/env python3
"""O que uma versão do app pede ao banco: funções (com os argumentos), tabelas (com as colunas) e Edge Functions. Só lê arquivos.
Serve para o "Voltar versão": a versão antiga só volta se tudo o que ela pede ainda existir.
  python3 testes/contrato_banco.py compara <pasta antiga> <pasta atual>   sai 1 se a antiga pede algo que a atual não pede
  python3 testes/contrato_banco.py banco <pasta>                          confere numa réplica LOCAL da estrutura (NAVE_REPLICA, padrão nave_teste)
Limite: vê nomes, argumentos, colunas e permissão. Não vê mudança de significado dentro de uma função."""
import json, os, re, subprocess, sys
PAGINAS = ('index.html', 'gestao/index.html', 'gestao/painel/index.html', 'impressora.html', 'impressoras.html', 'nave-impressoras.ps1')
ENTRADA = ('pin_entrar', 'pin_conferir')
def chaves(t, i):
    """nomes dos argumentos de um objeto {a:1, b:{…}} a partir da posição da chave de abertura; None se não for literal"""
    if i >= len(t) or t[i] != '{': return None
    prof, asp, nivel0, ini, out = 0, None, [], i + 1, []
    for j in range(i, min(len(t), i + 6000)):
        c = t[j]
        if asp:
            if c == asp and t[j - 1] != '\\': asp = None
            continue
        if c in '\'"`': asp = c
        elif c in '{[(': prof += 1
        elif c in '}])':
            prof -= 1
            if prof == 0: nivel0.append(t[ini:j]); break
        elif c == ',' and prof == 1: nivel0.append(t[ini:j]); ini = j + 1
    else: return None
    for p in nivel0:
        p = p.strip()
        if not p: continue
        m = re.match(r"['\"]?([A-Za-z_]\w*)['\"]?\s*(:|$)", p)
        if not m: return None
        out.append(m.group(1))
    return sorted(out)
def extrai(pasta):
    fun, tab, edge = {}, {}, set()
    for f in PAGINAS:
        p = os.path.join(pasta, f)
        if not os.path.exists(p): continue
        t = open(p, encoding='utf-8', errors='replace').read()
        for m in re.finditer(r"rpc/([a-z_0-9]+)(['\"`])\s*(,\s*)?", t): fun.setdefault(m.group(1), set()).add(json.dumps(chaves(t, m.end()) if m.group(3) else None))
        for m in re.finditer(r"['\"`/]([a-z_]{4,40})\?(select=([a-z_0-9,]+))?(?=[a-z_]*[=&'\"`])", t):
            if m.group(2) or re.match(r"[a-z_]+=(eq|in|gt|gte|lt|lte|is|not|order)", t[m.end():m.end() + 40]): tab.setdefault(m.group(1), set()).update(c for c in (m.group(3) or '').split(',') if c)
        for m in re.finditer(r"functions/v1/([a-z\-]+)", t): edge.add(m.group(1))
    return {'funcoes': {k: sorted(v) for k, v in sorted(fun.items())}, 'tabelas': {k: sorted(v) for k, v in sorted(tab.items())}, 'edge': sorted(edge)}
def compara(velha, atual):
    a, b = extrai(velha), extrai(atual); f = []
    for k, v in a['funcoes'].items(): f += ['função %s' % k] if k not in b['funcoes'] else ['função %s com argumentos %s' % (k, x) for x in v if x not in b['funcoes'][k]]
    for k, v in a['tabelas'].items(): f += ['tabela %s' % k] if k not in b['tabelas'] else ['coluna %s.%s' % (k, x) for x in v if x not in b['tabelas'][k]]
    f += ['não usa a entrada por PIN no servidor (%s): é de antes da migração de 21/12/2026 e não entra no banco atual' % k for k in ENTRADA if k not in a['funcoes']]
    return a, f + ['Edge Function %s' % x for x in a['edge'] if x not in b['edge']]
def banco(pasta):
    a, f = extrai(pasta), []
    def sql(q):
        r = subprocess.run(['psql', '-h', '/var/run/postgresql', '-U', 'postgres', '-d', os.environ.get('NAVE_REPLICA', 'nave_teste'), '-XAtc', q], capture_output=True, text=True)
        if r.returncode: sys.exit('réplica local não respondeu: ' + r.stderr[:200])
        return json.loads(r.stdout or 'null')
    F = sql("select json_object_agg(proname,v) from (select proname,json_agg(json_build_object('args',coalesce(proargnames[1:pronargs],'{}'),'obrig',pronargs-pronargdefaults,'pode',has_function_privilege('authenticated',p.oid,'execute'))) v from pg_proc p join pg_namespace n on n.oid=pronamespace where nspname='public' group by 1) z")
    T = sql("select json_object_agg(relname,v) from (select relname,json_object_agg(attname,has_column_privilege('authenticated',c.oid,attnum,'select')) v from pg_class c join pg_namespace n on n.oid=relnamespace join pg_attribute a on attrelid=c.oid and attnum>0 and not attisdropped where nspname='public' and relkind in ('r','v') group by 1) z")
    for k, usos in a['funcoes'].items():
        if k not in F: f.append('função %s não existe' % k); continue
        for u in usos:
            u = json.loads(u)
            if not any(o['pode'] and (u is None or set(u) <= set(o['args']) and set(o['args'][:o['obrig']]) <= set(u)) for o in F[k]): f.append('função %s(%s): argumentos ou permissão não batem' % (k, u))
    for k, cols in a['tabelas'].items():
        if k not in T: f.append('tabela %s não existe' % k); continue
        if k == 'pessoas_pin' and all(e in a['funcoes'] for e in ENTRADA): continue   # a tabela foi fechada de propósito; quem tem a entrada no servidor não depende dela
        f += ['coluna %s.%s sem leitura' % (k, c) for c in cols if not T[k].get(c)]
    return a, f
if __name__ == '__main__':
    a, f = compara(*sys.argv[2:4]) if sys.argv[1] == 'compara' else banco(sys.argv[2])
    print('pede ao banco: %d funções, %d tabelas, %d Edge Functions' % (len(a['funcoes']), len(a['tabelas']), len(a['edge'])))
    for x in f: print('INCOMPATÍVEL: ' + x)
    print('COMPATÍVEL' if not f else '%d diferença(s)' % len(f)); sys.exit(1 if f else 0)
