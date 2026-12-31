#!/usr/bin/env python3
"""SS-003: testa a importação completa das vendas do SS num Postgres descartável, com vendas inventadas. Nunca conecta no Supabase.
Com NAVE_SS_REAL=<pacote.json> NAVE_SS_NAVE=<vendas da NAVE.json> roda também o ensaio com o pacote verdadeiro (arquivos privados, fora do repositório)."""
import glob, hashlib, json, os, shutil, subprocess, sys, tempfile, time
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); falhas = 0
BIN = sorted(glob.glob('/usr/lib/postgresql/*/bin'))
if not BIN: sys.exit('Postgres não instalado: o teste não pôde rodar (isso é reprovação, não aprovação)')
BIN = BIN[-1]; d = tempfile.mkdtemp(prefix='nave-pg-'); root = os.geteuid() == 0; PRE = ['runuser', '-u', 'postgres', '--'] if root else []
PSQL = PRE + [BIN + '/psql', '-h', d, '-U', 'postgres', '-d', 'postgres', '-XAtq', '-v', 'ON_ERROR_STOP=1']
def cmd(a, **k): return subprocess.run(PRE + a, capture_output=True, text=True, cwd='/tmp', **k)
if root: shutil.chown(d, 'postgres')
def sql(q):
    r = subprocess.run(PSQL, input=q, capture_output=True, text=True, cwd='/tmp'); return r.returncode, r.stdout.strip(), r.stderr.strip()
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + str(m)); falhas += 0 if c else 1
def venda(n, valor, itens, pags, troca=0, **k):
    return dict({'num': n, 'data': '2026-12-22', 'hora': '10:00', 'func': 'Teste', 'os': '', 'valor': valor, 'troca': troca, 'itens': [{'ref': 'T%d' % i, 'produto': "Armação d'teste", 'qtd': 1, 'tabela': t, 'ajuste': '-', 'unit': t, 'desc_acres': '-', 'total': t} for i, t in enumerate(itens)],
            'pagamentos': [{'tipo': 'C', 'forma': 'Pix', 'valor': p, 'lancamento': '22/12/2026', 'credito': '22/12/2026', 'natureza': 'Venda', 'descricao': ''} for p in pags]}, **k)
def pacote(vs, **k):
    b = lambda v: v['bruto'] if 'bruto' in v else sum(round(i.get('qtd', 0) * i['unit']) for i in v['itens'])
    return dict({'estado': 'OK', 'de': '2026-12-22', 'ate': '2026-12-22', 'canceladas': [], 'vendas': vs, 'resumo': {'n': len(vs), 'liquido': sum(v['valor'] or 0 for v in vs), 'trocas': sum(v['troca'] for v in vs), 'bruto': sum(b(v) for v in vs), 'fora': 0}}, **k)
def chama(texto, lote, sha=None): return "select public.ss_importa_completa($nave$%s$nave$,'%s','%s');" % (texto, sha or hashlib.sha256(texto.encode()).hexdigest(), lote)
def importa(p, lote='L1', sha=None):
    c, o, e = sql(chama(p if isinstance(p, str) else json.dumps(p, ensure_ascii=False), lote, sha)); return json.loads(o) if c == 0 else {'estado': 'ERRO', 'motivo': e}
conta = lambda: sql('select (select count(*) from ss_vendas),(select count(*) from ss_vendas_itens),(select count(*) from ss_vendas_pagamentos)')[1]
foto = lambda: sql("select md5(coalesce(string_agg(x,'|' order by x),'')) from (select t::text x from ss_vendas t union all select i::text from ss_vendas_itens i union all select p::text from ss_vendas_pagamentos p) z")[1]
TAB = """create table ss_vendas(num int primary key,ss_hash text,data date,hora text,cliente text,cli_hash text,tel text,funcionaria text,valor numeric,obs text,os_ids text,dados jsonb,importado_em timestamptz default now(),liq numeric);
    create table ss_vendas_itens(id bigserial primary key,venda int,data date,ref text,produto text,qtd numeric,unit numeric,total numeric,funcionaria text,dados jsonb);
    create table ss_vendas_pagamentos(id bigserial primary key,venda int,forma text,valor numeric,lancamento text,dados jsonb,dt date);
    create table ss_importacoes(id bigserial primary key,quando timestamptz,fonte text,linhas int,corte text,obs text);
    create table ss_clientes(ss_id bigint primary key,nome text,n_vendas int,ultima_venda timestamptz,total_vendas numeric); insert into ss_clientes values (1,'Cliente Inventado',null,null,null),(2,'Outro Inventado',9,'2026-01-01',900);
    create function tem_acesso() returns boolean language sql stable as $$select current_setting('t.acesso',true)='1'$$; create schema extensions; create extension pgcrypto schema extensions;"""
PROP = open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261223_ss_importacao_completa.sql'), encoding='utf-8').read(); DESF = open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261223_ss_importacao_DESFAZER.sql'), encoding='utf-8').read()
def queda(texto, lote, tab, depois):
    """Derruba a conexão no meio da gravação: um gatilho só de teste segura a linha nº "depois" e o processo é morto."""
    sql("create sequence if not exists q; alter sequence q restart; create or replace function trava() returns trigger language plpgsql set search_path = public as $$begin if nextval('q')=%d then perform pg_sleep(60); end if; return new; end$$; create trigger trava before insert on %s for each row execute function trava();" % (depois, tab))
    p = subprocess.Popen(PSQL, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, cwd='/tmp'); p.stdin.write(chama(texto, lote)); p.stdin.close()
    for _ in range(100):
        time.sleep(.1)
        if sql("select count(*) from pg_stat_activity where wait_event='PgSleep'")[1] == '1': break
    n = sql("select count(pg_terminate_backend(pid)) from pg_stat_activity where wait_event='PgSleep'")[1]; p.wait(); sql('drop trigger trava on %s' % tab); return n == '1' and p.returncode != 0
try:
    r = cmd([BIN + '/initdb', '-D', d + '/dados', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C']); assert r.returncode == 0, r.stderr
    r = cmd([BIN + '/pg_ctl', '-D', d + '/dados', '-w', '-o', "-c listen_addresses='' -k " + d, '-l', d + '/log', 'start'], timeout=60); assert r.returncode == 0, r.stdout
    c, _, e = sql('create role anon; create role authenticated;' + TAB + "insert into ss_vendas(num,data,valor,liq,obs) values (101,'2026-12-22',100,100,'original'),(102,'2026-12-22',50,50,'original');" + PROP); assert c == 0, e
    ok(sql('select estado from ss_saude()')[1] == 'NAO MONITORADO', 'antes da primeira rodada: não monitorado, nunca "tudo bem"')
    L = [venda(101, 10000, [6000, 4000], [10000]), venda(102, 5000, [5000], [5000]), venda(103, 3030, [1010, 1010, 1010], [3030])]
    x = importa(pacote(L)); ok(x['estado'] == 'OK' and (x['vendas_novas'], x['itens'], x['pagamentos'], x['situacao']) == (1, 6, 3, {'COMPLETA': 3}), 'completa as antigas e cria a nova: %s' % x)
    ok(sql('select valor,obs from ss_vendas where num=101')[1] == '100|original' and sql('select sum(total) from ss_vendas_itens where venda=103')[1].startswith('30.30'), 'venda antiga intacta; centavos certos')
    f = foto(); x = importa(pacote(L), 'L2'); ok(foto() == f and x['itens'] == x['pagamentos'] == x['vendas_novas'] == 0 and x['estado'] == 'OK', 'rodar de novo não muda uma vírgula')
    x = importa(pacote(L + [venda(104, 1800, [29800], [1800], troca=28000)]), 'L3'); ok(x['situacao'] == {'COMPLETA': 4}, 'troca com crédito: item inteiro, pagamento só do dinheiro')
    CURTAS = [{'num': v['num'], 'data': v['data'], 'valor': v['valor'], 'troca': 0, 'bruto': v['valor'], 'fora': 0, 'curta': True} for v in L]; T4 = venda(104, 1800, [29800], [1800], troca=28000)
    x = importa(pacote(CURTAS + [T4, venda(105, 700, [700], [700])]), 'L4'); ok(x['situacao'] == {'COMPLETA': 5} and x['itens'] == 1, 'rodada de hora em hora com as antigas resumidas')
    base = CURTAS + [T4, venda(105, 700, [700], [700])]; f = foto()
    x = importa(pacote([dict(base[0], valor=9000, bruto=9000)] + base[1:]), 'L5'); ok(x['situacao'].get('VALOR OU DATA MUDOU NO SS') == 1 and foto() == f and x['pendentes'] == 1, 'valor mudou no SS: avisa e não mexe na NAVE')
    x = importa(pacote(base[1:], canceladas=[101]), 'L6'); ok(x['situacao'].get('CANCELADA NO SS') == 1 and foto() == f, 'cancelada no SS: avisa e não apaga'); importa(pacote(base), 'L7')
    x = importa(pacote(base + [venda(106, 1000, [400], [1000])]), 'L8'); ok(x['situacao'].get('ITENS NAO FECHAM') == 1 and sql('select count(*) from ss_vendas_itens where venda=106')[1] == '0', 'itens que não fecham vão para conferência, sem inventar')
    ok(sql('select estado from ss_saude()')[1] == 'DEGRADADO', 'e o Guardian mostra DEGRADADO enquanto houver venda sem itens')
    x = importa(pacote(base + [venda(106, 1000, [1000], [1000])]), 'L9'); ok(x['itens'] == 1 and x['pagamentos'] == 0 and x['pendentes'] == 0 and sql('select estado from ss_saude()')[1] == 'SAUDAVEL', 'quando fecham, entram uma vez só e volta a SAUDAVEL')
    base.append(venda(106, 1000, [1000], [1000])); f = foto(); bom = pacote(base + [venda(107, 500, [500], [500])]); t = json.dumps(bom)
    ruim = lambda **k: dict(bom, **k)
    for nome, p, sha, tipo in [('uma letra trocada na cópia', t.replace('"num": 107', '"num": 108'), hashlib.sha256(t.encode()).hexdigest(), 'COPIA_ALTERADA'), ('SS fora do login', {'estado': 'FALHA', 'tipo': 'SEM_LOGIN', 'motivo': 'x'}, None, 'SEM_LOGIN'), ('página do SS mudou', {'estado': 'FALHA', 'tipo': 'ESTRUTURA_MUDOU'}, None, 'ESTRUTURA_MUDOU'),
        ('terminou sem dados', {}, None, 'SEM_DADOS'), ('lista cortada', ruim(vendas=bom['vendas'][:-1]), None, 'INTERROMPIDA'), ('venda repetida no pacote', ruim(vendas=bom['vendas'][:-1] + [bom['vendas'][0]]), None, 'INTERROMPIDA'), ('1 centavo de diferença', ruim(resumo=dict(bom['resumo'], liquido=bom['resumo']['liquido'] + 1)), None, 'DIVERGENCIA'),
        ('venda sem funcionária', pacote(base + [dict(venda(107, 500, [500], [500]), func=None)]), None, 'DADOS_AUSENTES'), ('pacote quebrado', '{"estado":', None, 'PACOTE_INVALIDO')]:
        x = importa(p, 'F', sha); ok(x['estado'] == 'FALHA' and x['tipo'] == tipo and foto() == f and sql('select estado from ss_saude()')[1] == 'INDISPONIVEL', '%s → FALHA %s, nada gravado, Guardian acusa (%s)' % (nome, x.get('tipo'), x.get('motivo')))
    ok(queda(t, 'Q', 'ss_vendas_pagamentos', 1) and foto() == f, 'conexão derrubada no meio da gravação: nada fica pela metade')
    x = importa(t, 'R'); ok(x['estado'] == 'OK' and x['vendas_novas'] == 1 and x['pendentes'] == 0, 'retomada depois da queda completa o que faltava')
    ok(sql("select estado from ss_saude(now()+interval '3 hours')")[1] == 'INDISPONIVEL', '3 horas sem rodada: INDISPONIVEL')
    # 28/12/2026: entrega direta do navegador, contagem do cliente e aviso de atraso na Gestão
    ENT = pacote(bom['vendas'] + [venda(108, 1200, [1200], [1200], cliente='Cliente Inventado'), venda(109, 300, [300], [300], cliente='Outro Inventado')]); te = json.dumps(ENT); she = hashlib.sha256(te.encode()).hexdigest()
    anon = lambda q: sql('set role anon; ' + q); k = sql('select ss_abre_entrada()')[1]; ent = lambda k, x: anon("select ss_entrega('%s',$nave$%s$nave$)" % (k, x))[1]; g = foto()
    ok(len(k) == 64 and ent('0' * 64, te) == 'recusado' and ent(k, te) == 'entregue' and ent(k, 'x') == 'recusado' and foto() == g, 'entrega: senha errada e segunda entrega recusadas; entregar não grava venda')
    for q in ('select * from ss_entrada', 'select ss_abre_entrada()', "select ss_importa_entrada('a','b','c')", 'select ss_situacao()', 'select * from ss_vendas'): c, _, e = anon(q); ok(c != 0 and 'permission denied' in e, 'visitante não acessa: ' + q[:40])
    k2 = sql('select ss_abre_entrada()')[1]; sql("update ss_entrada set vence=now()-interval '1 second' where entregue is null"); ok(ent(k2, te) == 'recusado', 'senha vencida: recusada')
    x = json.loads(sql("select ss_importa_entrada('%s','%s','E0')" % (k, 'f' * 64))[1]); ok(x['tipo'] == 'COPIA_ALTERADA' and foto() == g, 'conferência diferente da lida no SS: nada gravado')
    x = json.loads(sql("select ss_importa_entrada('%s','%s','E1')" % (k, she))[1]); ok(x['estado'] == 'OK' and x['vendas_novas'] == 2 and sql('select count(texto) from ss_entrada')[1] == '0', 'entrega conferida entra e o pacote é apagado')
    sql('create function ges_estoque() returns numeric language sql as $$select sum(coalesce(qtd,1)) filter (where true) from ss_vendas_itens$$')  # só o trecho que o ajuste troca; a função inteira é provada em testes/homolog/brinde_ss.sql
    h = lambda: sql("select string_agg(md5(prosrc),' ' order by proname) from pg_proc where proname in ('ss_importa_completa','ges_estoque')")[1]; antes = h()
    BR, BD = (open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261228_ss_brinde_%s.sql' % x), encoding='utf-8').read() for x in ('sem_quantidade', 'DESFAZER'))
    def brinde(u, total=0):
        w = venda(110, 700, [700], [700]); w['itens'].append(dict(w['itens'][0], unit=u, total=total)); w['itens'][-1].pop('qtd'); B = pacote(ENT['vendas'] + [w]); B['resumo']['bruto'] = ENT['resumo']['bruto'] + 700; tb = json.dumps(B)
        x = json.loads(sql("begin; %s rollback" % chama(tb, 'BR'))[1].split('\n')[0]); return x['tipo'] or x['estado']
    ok(brinde(0) == 'DADOS_AUSENTES', 'função atual: brinde sem quantidade é recusado'); ok(sql(BR)[0] == 0 and h() != antes, 'ajuste do brinde aplicado'); ok(brinde(0) == 'OK', 'com o ajuste: brinde sem quantidade entra em branco'); ok(brinde(500) == 'DADOS_AUSENTES', 'com o ajuste: item com valor e sem quantidade continua recusado'); ok(brinde(0, 500) == 'DADOS_AUSENTES', 'com o ajuste: unitário zero e total com valor continua recusado')
    ok(sql(BR)[0] != 0, 'aplicar duas vezes: recusa'); ok(sql(BD)[0] == 0 and h() == antes, 'desfazer devolve as duas funções idênticas (md5)')
    ok(sql('select n_vendas,total_vendas from ss_clientes order by ss_id')[1] == '1|12.00\n9|900', 'contagem do cliente sobe só quando aumenta')
    sit = lambda a: json.loads(sql("select _ss_situacao('%s-03')" % a)[1])['em_dia']
    sql("create table guarda as select * from ss_rodadas; truncate ss_rodadas; insert into ss_rodadas(em,lote,ate,estado) values ('2026-12-23 19:10-03','A','2026-12-23','OK')")
    ok([sit(a) for a in ('2026-12-23 21:00', '2026-12-24 08:00', '2026-12-24 09:30', '2026-12-24 10:05', '2026-12-28 16:00')] == [True, True, True, False, False], 'aviso: noite em dia; parada desde 23/12 acusa a partir de 24/12, 10h')
    sql("insert into ss_rodadas(em,lote,ate,estado) values ('2026-12-26 19:10-03','B','2026-12-26','OK')"); ok([sit(a) for a in ('2026-12-27 12:00', '2026-12-28 09:00', '2026-12-28 10:30')] == [True, True, False], 'aviso: domingo não cobra; segunda às 10h cobra')
    sql("insert into ss_rodadas(em,lote,ate,estado) values ('2026-12-28 15:00-03','C','2026-12-22','OK')"); ok(not sit('2026-12-28 16:00'), 'importar só dias antigos não conta como em dia')
    sql("insert into ss_rodadas(em,lote,ate,estado,tipo) values ('2026-12-28 15:30-03','D','2026-12-28','FALHA','SEM_LOGIN')"); y = json.loads(sql("select _ss_situacao('2026-12-28 16:00-03')")[1]); ok(not y['em_dia'] and y['motivo'] == 'SEM_LOGIN', 'aviso: diz que o login caiu')
    # 31/12/2026: a cópia simples em dia não pode dar alarme falso; parada continua acusando
    AV, AVD = (open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261231_ss_aviso_%s.sql' % x), encoding='utf-8').read() for x in ('leitura', 'DESFAZER'))
    hs = lambda: sql("select md5(prosrc) from pg_proc where proname='_ss_situacao'")[1]; h0 = hs()
    sql("create table nave_config(chave text primary key, valor jsonb); create table guarda2 as select * from ss_importacoes; truncate ss_importacoes")
    ok(sql(AV)[0] == 0 and hs() != h0 and not sit('2026-12-30 16:00'), 'aviso ajustado: sem leitura nenhuma, continua acusando')
    sql("insert into nave_config values ('ss_painel','{\"em\":\"2026-12-30T18:11:00-03:00\"}')"); ok([sit(a) for a in ('2026-12-30 16:00', '2026-12-30 19:00', '2026-12-31 09:00', '2026-12-31 10:30')] == [False, True, True, False], 'aviso ajustado: leitura simples das 18h11 vale à noite e cedo; às 10h30 do dia seguinte, sem leitura, acusa; leitura futura não conta')
    sql("insert into ss_importacoes(quando,fonte) values ('2026-12-31 10:10-03','vendas_lista'),('2026-12-31 13:00-03','vendas_lista_conferencia')"); ok([sit(a) for a in ('2026-12-31 11:00', '2026-12-31 14:00')] == [True, False], 'aviso ajustado: conta venda copiada pela lista, não conta registro de conferência')
    ok(sql(AV)[0] != 0 and sql(AVD)[0] == 0 and hs() == h0, 'aviso: aplicar duas vezes recusa; desfazer volta idêntico'); sql('truncate ss_importacoes; insert into ss_importacoes select * from guarda2; drop table guarda2, nave_config')
    c, o, _ = sql("set t.acesso='1'; set role authenticated; select ss_situacao()"); c2, o2, _ = sql("set role authenticated; select ss_situacao()"); ok('em_dia' in o and set(json.loads(o)) == {'em_dia', 'ultima', 'motivo'} and o2 == '', 'aviso só para quem entrou no app, sem venda nem valor (%s | %s | %s)' % (o, o2, _))
    sql('truncate ss_rodadas; insert into ss_rodadas overriding system value select * from guarda; drop table guarda'); bom = ENT
    b2 = bom['vendas'] + [venda(200, 2000, [2000], [2000])]; ps = [subprocess.Popen(PSQL + ['-c', chama(json.dumps(pacote(b2)), 'P')], stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd='/tmp') for _ in range(6)]
    [p.wait() for p in ps]; ok(sql('select (select count(*) from ss_vendas where num=200),(select count(*) from ss_vendas_itens where venda=200),(select count(*) from ss_vendas_pagamentos where venda=200)')[1] == '1|1|1', '6 rodadas ao mesmo tempo gravam uma vez só')
    for q in ("select ss_importa_completa('x','x','x')", 'select * from ss_rodadas', 'select * from ss_saude()'): c, _, e = sql('set role authenticated; ' + q); ok(c != 0 and 'permission denied' in e, 'o app não acessa: ' + q[:34])
    c, _, e = sql(DESF); ok(c == 0 and conta() == '2|0|0', 'desfazer remove só o que a importação criou: %s %s' % (conta(), e[:80])); ok(sql('select n_vendas,total_vendas from ss_clientes order by ss_id')[1] == '|\n9|900', 'desfazer devolve a contagem dos clientes')
    if os.environ.get('NAVE_SS_REAL'):
        T = open(os.environ['NAVE_SS_REAL'], encoding='utf-8').read(); N = json.load(open(os.environ['NAVE_SS_NAVE'])); P = json.loads(T); sql('truncate ss_vendas,ss_vendas_itens,ss_vendas_pagamentos,ss_importacoes')
        q = "insert into ss_vendas(num,data,hora,funcionaria,valor,liq) select (x->>0)::int,(x->>1)::date,x->>2,x->>3,(x->>4)::numeric,(x->>5)::numeric from jsonb_array_elements($j$%s$j$::jsonb) x where (x->>1)::date<='2026-12-22';" % json.dumps(N['v'])
        q += "insert into ss_vendas_itens(venda,data,ref,produto,qtd,unit,total) select (x->>0)::int,'2026-12-10',x->>1,x->>2,(x->>3)::numeric,(x->>4)::numeric,(x->>5)::numeric from jsonb_array_elements($j$%s$j$::jsonb) x;" % json.dumps(N['i10'])
        q += "insert into ss_vendas_pagamentos(venda,forma,valor,lancamento,dt) select (x->>0)::int,x->>1,(x->>2)::numeric,x->>3,to_date(x->>3,'DD/MM/YYYY') from jsonb_array_elements($j$%s$j$::jsonb) x;" % json.dumps(N['p10'])
        c, _, e = sql(q + PROP); assert c == 0, e; v0 = sql("select md5(string_agg(v::text,'|' order by num)) from ss_vendas v")[1]; print('\nREAL antes:', conta()); f = foto()
        ok(queda(T, 'REAL', 'ss_vendas_itens', 600) and foto() == f, 'REAL: queda no item 600: nada pela metade')
        t0 = time.time(); x = importa(T, 'REAL'); print('REAL (%.1fs):' % (time.time() - t0), x); ok(x['estado'] == 'OK' and x['pendentes'] == 0 and x['situacao'] == {'COMPLETA': len(P['vendas'])}, 'REAL: todas completas')
        ok(sql("select md5(string_agg(v::text,'|' order by num)) from ss_vendas v")[1] == v0, 'REAL: nenhuma venda alterada'); f = foto(); x = importa(T, 'REAL2'); ok(foto() == f and x['estado'] == 'OK', 'REAL: segunda rodada não muda nada'); print('REAL depois:', conta())
        g = json.loads(sql("select json_object_agg(v.num,json_build_object('valor',coalesce(v.valor,v.liq),'data',v.data,'i',(select json_agg(json_build_array(ref,produto,qtd,unit,total) order by id) from ss_vendas_itens i where i.venda=v.num),'p',(select json_agg(json_build_array(forma,valor,lancamento) order by id) from ss_vendas_pagamentos p where p.venda=v.num))) from ss_vendas v")[1]); dif = campos = 0
        for v in P['vendas']:
            w = g[str(v['num'])]; pares = [(round(w['valor'] * 100), v['valor']), (w['data'], v['data']), (len(w['i']), len(v['itens'])), (len(w['p']), len(v['pagamentos']))]
            for a, b in zip(w['i'], v['itens']): pares += [(a[0] or '', b['ref']), (a[1], b['produto']), (float(a[2]), float(b['qtd'])), (round(a[3] * 100), b['unit']), (round(a[4] * 100), b['total'])]
            for a, b in zip(w['p'], v['pagamentos']): pares += [(a[0], b['forma']), (round(a[1] * 100), b['valor']), (a[2], b['lancamento'])]
            campos += len(pares); er = [z for z in pares if z[0] != z[1]]; dif += len(er)
            if er: print(v['num'], er[:3])
        ok(dif == 0, 'REAL: %d campos comparados com o SS, %d diferenças' % (campos, dif))
        print('REAL por mês de recebimento:', sql("select json_object_agg(m,v) from (select to_char(dt,'YYYY-MM') m,sum(valor) v from ss_vendas_pagamentos where dados ? 'lote' group by 1 order by 1) z")[1])
finally:
    cmd([BIN + '/pg_ctl', '-D', d + '/dados', '-m', 'immediate', 'stop']); shutil.rmtree(d, ignore_errors=True)
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
