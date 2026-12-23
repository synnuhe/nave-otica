#!/usr/bin/env python3
"""SS-003: testa a importação completa das vendas do SS num Postgres descartável, com vendas inventadas. Nunca conecta no Supabase."""
import glob, json, os, shutil, subprocess, sys, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); falhas = 0
BIN = sorted(glob.glob('/usr/lib/postgresql/*/bin'))
if not BIN: sys.exit('Postgres não instalado: o teste não pôde rodar (isso é reprovação, não aprovação)')
BIN = BIN[-1]; d = tempfile.mkdtemp(prefix='nave-pg-'); root = os.geteuid() == 0
def cmd(a, **k): return subprocess.run((['runuser', '-u', 'postgres', '--'] if root else []) + a, capture_output=True, text=True, cwd='/tmp', **k)
if root: shutil.chown(d, 'postgres')
def sql(q):
    r = cmd([BIN + '/psql', '-h', d, '-U', 'postgres', '-d', 'postgres', '-XAtq', '-v', 'ON_ERROR_STOP=1'], input=q); return r.returncode, r.stdout.strip(), r.stderr.strip()
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + str(m)); falhas += 0 if c else 1
def venda(n, valor, itens, pags, data='2026-12-22'):
    return {'num': n, 'data': data, 'hora': '10:00', 'func': 'Teste', 'cliente': '', 'os': '', 'valor': valor, 'itens': [{'ref': 'T%d' % i, 'produto': "Armação d'teste", 'qtd': 1, 'unit': t, 'total': t} for i, t in enumerate(itens)],
            'pagamentos': [{'forma': 'Pix', 'valor': p, 'lancamento': '22/12/2026', 'natureza': 'Venda'} for p in pags]}
def importa(v, lote='L1'):
    c, o, e = sql("select ss_importa_completa($j$%s$j$::jsonb,'%s')" % (json.dumps(v), lote)); return (json.loads(o) if c == 0 else e)
conta = lambda: sql('select (select count(*) from ss_vendas),(select count(*) from ss_vendas_itens),(select count(*) from ss_vendas_pagamentos)')[1]
try:
    r = cmd([BIN + '/initdb', '-D', d + '/dados', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C']); assert r.returncode == 0, r.stderr
    r = cmd([BIN + '/pg_ctl', '-D', d + '/dados', '-w', '-o', "-c listen_addresses='' -k " + d, '-l', d + '/log', 'start'], timeout=60); assert r.returncode == 0, r.stdout
    c, _, e = sql("""create role anon; create role authenticated;
    create table ss_vendas(num int primary key,ss_hash text,data date,hora text,cliente text,cli_hash text,tel text,funcionaria text,valor numeric,obs text,os_ids text,dados jsonb,importado_em timestamptz default now(),liq numeric);
    create table ss_vendas_itens(id bigserial primary key,venda int,data date,ref text,produto text,qtd numeric,unit numeric,total numeric,funcionaria text,dados jsonb);
    create table ss_vendas_pagamentos(id bigserial primary key,venda int,forma text,valor numeric,lancamento text,dados jsonb,dt date);
    create table ss_importacoes(id bigserial primary key,quando timestamptz,fonte text,linhas int,corte text,obs text);
    insert into ss_vendas(num,data,valor,liq,obs) values (101,'2026-12-22',100,100,'original'),(102,'2026-12-22',50,50,'original');""" + open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261223_ss_importacao_completa.sql'), encoding='utf-8').read()); assert c == 0, e
    L = [venda(101, 100, [60, 40], [100]), venda(103, 30.3, [10.1, 10.1, 10.1], [30.3])]
    x = importa(L); ok(x == {'vendas_novas': 1, 'itens': 5, 'pagamentos': 2, 'situacao': {'COMPLETA': 2}}, 'completa a venda antiga e cria a nova: %s' % x)
    antes = conta(); x = importa(L, 'L2'); ok(conta() == antes and x['itens'] == x['pagamentos'] == x['vendas_novas'] == 0, 'rodar de novo não duplica nada')
    x = importa([venda(102, 50, [30], [50])]); ok(x['itens'] == 0 and x['pagamentos'] == 1 and x['situacao'] == {'ITENS NAO FECHAM': 1}, 'itens que não fecham ficam para conferência, sem inventar')
    x = importa([venda(102, 50, [50], [50])]); ok(x['itens'] == 1 and x['pagamentos'] == 0, 'quando fecham numa rodada seguinte, entram uma vez só')
    x = importa([venda(101, 80, [80], [80])]); ok(x['situacao'] == {'VALOR OU DATA MUDOU NO SS': 1} and sql('select valor,obs from ss_vendas where num=101')[1] == '100|original', 'valor diferente no SS: avisa e não mexe na venda')
    x = importa([venda(104, 10, [], [])]); ok(x['situacao'] == {'ITENS E PAGAMENTOS NAO FECHAM': 1}, 'venda sem detalhe entra marcada como incompleta, não como completa')
    antes = conta(); x = importa([venda(105, 10, [10], [10]), dict(venda(106, 10, [10], [10]), num=None)]); ok('nada foi gravado' in str(x) and conta() == antes, 'um registro inválido desfaz o lote inteiro')
    ps = [subprocess.Popen((['runuser', '-u', 'postgres', '--'] if root else []) + [BIN + '/psql', '-h', d, '-U', 'postgres', '-d', 'postgres', '-XAtq', '-c', "select ss_importa_completa($j$%s$j$::jsonb,'P')" % json.dumps([venda(200, 20, [20], [20])])], stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd='/tmp') for _ in range(6)]
    [p.wait() for p in ps]; ok(sql('select (select count(*) from ss_vendas where num=200),(select count(*) from ss_vendas_itens where venda=200),(select count(*) from ss_vendas_pagamentos where venda=200)')[1] == '1|1|1', '6 rodadas ao mesmo tempo gravam uma vez só')
    c, _, e = sql("set role authenticated; select ss_importa_completa('[]','x')"); ok(c != 0 and 'permission denied' in e, 'o app não consegue chamar a importação')
finally:
    cmd([BIN + '/pg_ctl', '-D', d + '/dados', '-m', 'immediate', 'stop']); shutil.rmtree(d, ignore_errors=True)
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
