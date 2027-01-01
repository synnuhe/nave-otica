"""GES-003: OS sem limite. Aplica a proposta num banco DESCARTÁVEL (cópia da réplica só de estrutura), carrega OS FICTÍCIAS e confere:
precisão (contra uma conta independente feita em JavaScript, com as regras do app), paginação sem repetir nem pular, permissões, dado estranho, reversão e tempo.
Uso: python3 testes/banco/teste_os_sem_limite.py [500,5000,...]   (padrão: 500,5000)   VOLUME_JSON=arquivo grava as medições"""
import csv, hashlib, io, json, os, subprocess, sys, tempfile, time
import psycopg2
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'volume'))
from gera_os import gera
RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PROP = RAIZ + '/supabase/propostas/PROPOSTA_20261231_os_sem_limite'
SERV = dict(host=os.environ.get('PGHOST', '/var/run/postgresql'), user='postgres'); BD = 'nave_volume'; LOJA = '11111111-1111-4111-8111-111111111111'; DIA = 86400000
TAM = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '500,5000').split(',')]; falhas = 0; med = {}
def ok(c, m):
    global falhas; print(('ok   ' if c else 'FALHOU: ') + m, flush=True); falhas += 0 if c else 1
def con(bd=BD): c = psycopg2.connect(dbname=bd, **SERV); c.autocommit = True; return c
def cria():
    c = con('postgres'); k = c.cursor(); k.execute('drop database if exists %s with (force)' % BD); k.execute('create database %s template nave_teste' % BD); c.close()
    subprocess.run(['psql', '-qX', '-U', 'postgres', '-h', SERV['host'], '-d', BD, '-v', 'ON_ERROR_STOP=1', '-c', "insert into auth.users(id,email) values ('%s','loja@teste.invalid') on conflict do nothing; insert into public.acesso_loja(user_id,nome) values ('%s','Loja (teste)') on conflict do nothing; truncate public.registros, public.registros_hist, public.estado, public.estado_hist" % (LOJA, LOJA)], check=True, stdout=subprocess.DEVNULL)
def sql(arq): subprocess.run(['psql', '-qX', '-U', 'postgres', '-h', SERV['host'], '-d', BD, '-v', 'ON_ERROR_STOP=1', '-f', arq], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def api(k, q, p=(), papel='authenticated', sub=LOJA):
    k.execute('begin'); k.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps({'sub': sub}),)); k.execute('set local role ' + papel)
    k.execute("set local statement_timeout = '8s'")  # o mesmo limite do Supabase para quem usa o app
    try: k.execute(q, p); r = k.fetchall() if k.description else None; k.execute('commit'); return r
    except Exception as e: k.execute('rollback'); return e
def tempo(k, nome, q, p=(), n=5):
    ts = []
    for _ in range(n): t = time.time(); r = api(k, q, p); ts.append((time.time() - t) * 1000)
    if isinstance(r, Exception): ok(False, '%s: %s' % (nome, r)); return None
    ts.sort(); med.setdefault(nome, {})[N] = [round(ts[n // 2], 1), len(json.dumps(r[0][0], default=str)) if len(r) == 1 else sum(len(json.dumps(x, default=str)) for x in r)]; return r[0][0] if len(r) == 1 and len(r[0]) == 1 else r
LISTA = "select public.ges_os_lista(p_fase=>%s,p_busca=>%s,p_apos_data=>%s,p_apos_os=>%s,p_limite=>%s,p_donas=>%s)"
def tudo(k, fase, busca='', lim=200):
    a = b = None; L = []; tot = None
    while True:
        r = api(k, LISTA, (fase, busca, a, b, lim, []))[0][0]; tot = tot or r; L += [x['os'] for x in r['itens']]
        if not r['mais']: return L, tot
        a, b = r['itens'][-1]['data'], r['itens'][-1]['os']
for N in TAM:
    print('\n== %d OS fictícias' % N); cria(); c = con(); k = c.cursor(); agora = int(time.time() * 1000); tmp = tempfile.NamedTemporaryFile('w', suffix='.jsonl', delete=False, encoding='utf-8'); buf = io.StringIO(); w = csv.writer(buf)
    k.execute("set session_replication_role = replica")
    def manda():
        buf.seek(0); k.copy_expert("copy public.registros(os,dados,versao,atualizado_em) from stdin with csv", buf); buf.seek(0); buf.truncate()
    FOTOS = bool(os.environ.get('VOLUME_FOTOS')) or N <= 500
    for i, (o, d) in enumerate(gera(N, agora, fotos=FOTOS)):
        j = json.dumps(d, ensure_ascii=False); tmp.write(j + '\n'); w.writerow([o, j, 1, time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(max(e[0] for e in d['eventos']) / 1000))])
        if i % (200 if FOTOS else 5000) == 199 or i % 5000 == 4999: manda()
    manda(); tmp.close(); k.execute('set session_replication_role = origin'); k.execute('select md5(string_agg(md5(os||dados::text),%s order by os)) from public.registros', ('|',)); antes = k.fetchone()[0]
    k.execute('select public._caixa_acum()'); cx0 = k.fetchone()[0]
    t = time.time(); sql(PROP + '.sql'); med.setdefault('aplicar a proposta', {})[N] = [round((time.time() - t) * 1000), 0]; k.execute('vacuum analyze public.registros'); k.execute('select (extract(epoch from now())*1000)::bigint'); agora = k.fetchone()[0]
    R = tempo(k, 'Início da Gestão', 'select public.ges_os_resumo(%s, 0)', (agora - DIA // 2,))
    ab, _ = [x[0] for x in api(k, 'select os from public.registros where os_aberta order by os')], 0
    F = json.loads(subprocess.run(['node', RAIZ + '/testes/volume/referencia.mjs', tmp.name, str(agora), RAIZ + '/fonte/src/venda.src.html'], capture_output=True, text=True, check=True).stdout)
    ok(sorted(ab) == F['abertas'], 'todas as %d OS em aberto aparecem, a mais antiga inclusive (nenhuma a mais, nenhuma a menos)' % len(F['abertas']))
    api(k, "select 1"); k.execute("select count(*) filter (where os_aberta) from (select os_aberta from public.registros order by atualizado_em desc limit 500) x"); v500 = k.fetchone()[0]; print('     com o limite antigo de 500, apareceriam %d das %d em aberto' % (v500, len(ab))); med.setdefault('abertas (total, visíveis com o limite antigo)', {})[N] = [len(ab), v500]
    ok([R['n'], round(float(R['vendido']), 2), round(float(R['recebido']), 2), R['por']] == [F['hoje']['n'], F['hoje']['vendido'], F['hoje']['recebido'], F['hoje']['por']], 'vendido, recebido e vendas por atendente iguais à conta de referência (%d vendas)' % R['n'])
    ok([R['atras'], R['prontas'], sorted(x['os'] for x in R['lab'])] == [F['atras'], F['prontas'], F['labSub']], 'laboratório atrasado (%d) e óculos prontos (%d) iguais' % (R['atras'], R['prontas']))
    ok([R['sempag_n'], R['fiscal_n']] == [len(F['sempag']), len(F['fiscal'])], 'vendas sem pagamento (%d) e pendência fiscal (%d) iguais' % (R['sempag_n'], R['fiscal_n']))
    L = tempo(k, 'Lista de OS (1ª página)', LISTA, ('todas', '', None, None, 50, [])); ok({a: b for a, b in L['n'].items()} == F['fase'] and L['atr'] == len(F['atrOS']), 'contagem de cada fase igual: %s, atrasadas %d' % (L['n'], L['atr']))
    todas, _ = tudo(k, 'todas'); ok(len(todas) == len(set(todas)) == N - F['fase'].get('4', 0), 'paginação percorre as %d OS sem repetir nem pular' % len(todas))
    x, _ = tudo(k, 'atr'); y, tb = tudo(k, 'todas', 'João Concei'); z, _ = tudo(k, '2', 'joao concei'); pe, _ = tudo(k, 'pend'); ok(sorted(pe) == F['pendEnt'] and L['pend'] == len(pe), 'entregues com pendência (falta receber ou assistência) iguais: %d' % len(pe)); ok(sorted(x) == F['atrOS'] and sorted(y) == [o for o in F['busca'] if o in set(todas)] and sorted(z) == F['buscaPronta'], 'filtro de atrasadas e pesquisa com e sem acento iguais (%d achadas)' % len(y))
    tempo(k, 'Pesquisa por nome', LISTA, ('todas', 'joao concei', None, None, 50, [])); m = todas[len(todas) // 2]; k.execute('select os_data from public.registros where os=%s', (m,)); dm = k.fetchone()[0]; tempo(k, 'Página do meio do histórico', LISTA, ('3', '', dm, m, 50, []))
    D = tempo(k, 'Fluxo do dia', 'select public.ges_os_dia(%s,%s)', (agora - DIA // 2, agora + DIA)); ok(sorted(x['os'] for x in D) == F['dia'], 'Fluxo do dia: as mesmas %d vendas' % len(D))
    E = tempo(k, 'Quem mexeu, 30 dias', 'select public.ges_os_eventos(%s)', (agora - 30 * DIA,), 3); E7 = tempo(k, 'Quem mexeu, 7 dias', 'select public.ges_os_eventos(%s)', (agora - 7 * DIA,), 3); ok([len(E), len(E7)] == [F['eventos'], F['eventos7']], 'Quem mexeu: %d e %d registros, iguais' % (len(E), len(E7)))
    tempo(k, 'Caixa: dinheiro acumulado', 'select public.caixa_ver()', (), 3); k.execute('select public._caixa_acum()'); cx1 = k.fetchone()[0]; ok(cx0 == cx1 and round(float(cx1), 2) == F['caixa'], 'Caixa: dinheiro acumulado igual antes, depois e na referência (R$ %s)' % cx1)
    k.execute("select round(sum(case when os_fase<>4 then p else 0 end),2), round(sum(case when os_fase<>4 and t-p>0 then t-p else 0 end),2), count(*) filter (where os_fase<>4 and p>0 and t-p>0) from (select os_fase, public._os_num(os_leve->'total') t, (select coalesce(sum(public._os_num(x->'valor')),0) from jsonb_array_elements(os_leve->'pags') x) p from public.registros) z"); z = k.fetchone(); ok([float(z[0]), float(z[1]), z[2]] == [F['recebido'], F['aReceber'], F['parciais']], 'pagamentos: recebido R$ %s, a receber R$ %s, %d vendas com pagamento parcial, iguais' % z)
    T = tempo(k, 'Notas fiscais (1ª página)', 'select public.ges_os_notas(%s)', (agora - 20 * DIA,)); ok([T['n']['vendas'], T['n']['pend'], T['n']['entregues']] == [F['notas'][x] for x in ('vendas', 'pend', 'entregues')], 'Notas: vendas com itens, pendências e entregues do mês iguais')
    H = tempo(k, 'App: histórico (1ª página)', 'select public.os_historico(%s,%s)', (agora - 31 * DIA, 'entregue')); ok(H['n'] == F['antigas'], 'App: contagem do histórico igual: %s' % H['n'])
    ok(all('fotos' not in x for x in H['itens']), 'App: histórico vem sem as fotos'); V = tempo(k, 'App: vendido por atendente', 'select public.os_vendido(%s,%s)', (agora - 20 * DIA, agora + DIA)); ok({a: round(float(b), 2) for a, b in V.items()} == F['vendidoMes'], 'App: vendido por atendente no período igual')
    tempo(k, 'App: aparelho novo, 1ª leva', "select json_agg(x) from (select os,versao,atualizado_em,os_leve from public.registros where os_aberta or os_data >= %s order by atualizado_em, os limit 500) x", (agora - 31 * DIA,), 3)
    k.execute("select count(*), pg_size_pretty(pg_total_relation_size('public.registros')), count(*) filter (where os_aberta or os_data >= %s) from public.registros", (agora - 31 * DIA,)); q = k.fetchone(); med.setdefault('OS que um aparelho novo baixa (antes, agora)', {})[N] = [q[0], q[2]]; print('     tabela com índices: %s; aparelho novo baixa %d OS em vez de %d' % (q[1], q[2], q[0]))
    if FOTOS:
        k.execute("select os, dados, versao from public.registros where jsonb_array_length(dados->'fotos') > 0 and jsonb_array_length(dados->'recFotos') > 0 order by os_data desc limit 1"); o1, d1, v1 = k.fetchone()
        k.execute("select coalesce(sum(pg_column_size(dados)),0)/1024, sum(length(dados::text))/1024, sum(length(os_leve::text))/1024, count(*) from public.registros where os_leve::text like '%%data:image%%' or true"); z = k.fetchone(); print('     OS completas: %d KB; sem fotos: %d KB (%.1f%%)' % (z[1], z[2], z[2] * 100 / z[1])); med.setdefault('OS que texto KB (com fotos, sem fotos)', {})[N] = [int(z[1]), int(z[2])]
        k.execute("select count(*) from public.registros where position('data:image' in os_leve::text) > 0"); ok(k.fetchone()[0] == 0, 'nenhuma foto viaja na lista nem na sincronização')
        k.execute('select os_leve from public.registros where os=%s', (o1,)); lv = k.fetchone()[0]; im = d1['fotos'] + d1['recFotos']; cod = lv['fotos'] + lv['recFotos']; ok(cod == ['idb:h%s_%d' % (hashlib.md5(x.encode()).hexdigest(), len(x)) for x in im], 'código da foto = o que o aparelho calcula')
        X = tempo(k, 'Abrir OS: baixar as fotos dela', 'select public.os_fotos(%s,%s)', (o1, cod)); ok([X[c] for c in cod] == im, 'abrir a OS traz as fotos certas, inteiras'); ok(api(k, 'select public.os_fotos(%s,%s)', (o1, cod), sub='22222222-2222-4222-8222-222222222222')[0][0] == {}, 'conta sem acesso à loja não baixa foto')
        GV = "insert into public.registros(os,dados,versao_base,atualizado_por,aparelho) values (%s,%s,%s,'t','ap') on conflict (os) do update set dados=excluded.dados, versao_base=excluded.versao_base, aparelho=excluded.aparelho returning versao"
        le = lambda: (k.execute('select dados, versao from public.registros where os=%s', (o1,)), k.fetchone())[1]
        ed = dict(lv, obs='editada'); r = api(k, GV, (o1, json.dumps(ed), v1)); d2, v2 = le(); ok(r == [(v1 + 1,)] and d2 == dict(d1, obs='editada'), 'editar mandando só os códigos: o banco repõe as fotos, nada se perde')
        k.execute('select public.os_hist_completa(id), length(dados::text), count(*) over () from public.registros_hist where os=%s order by id desc limit 1', (o1,)); z = k.fetchone(); ok(z[0] == d2 and z[1] < 20000 and z[2] == 1, 'histórico: 1 gravação = 1 linha de %d KB, que devolve a OS inteira com as fotos' % (z[1] // 1024))
        nova = im[0][:-12] + 'Zm90b25vdmEx'; r = api(k, GV, (o1, json.dumps(dict(ed, fotos=lv['fotos'] + [nova], recFotos=[])), v2)); d3, v3 = le(); ok(d3['fotos'] == d1['fotos'] + [nova] and d3['recFotos'] == [], 'foto nova entra, foto tirada sai, as outras ficam')
        r = api(k, GV, (o1, json.dumps(ed), v1)); ok(isinstance(r, Exception) and 'conflito_versao' in str(r) and le()[1] == v3, 'aparelho atrasado continua sendo recusado')
        r = api(k, "insert into public.registros(os,dados) values (%s,%s) on conflict (os) do update set dados=excluded.dados", (o1, json.dumps(ed))); ok(le()[0]['recFotos'] == d1['recFotos'], 'foto tirada e gravada por cima de propósito: volta do histórico')
        r = api(k, "insert into public.registros(os,dados) values ('OSTE7777',%s) returning dados", (json.dumps({'os': 'OSTE7777', 'fotos': ['idb:h' + 'a' * 32 + '_5000']}),)); ok(not isinstance(r, Exception), 'foto desconhecida nunca impede a venda de ser gravada')
        k.execute("delete from public.registros where os='OSTE7777'"); k.execute("set session_replication_role=replica"); k.execute('update public.registros set dados=%s, versao=%s where os=%s', (json.dumps(d1), v1, o1)); k.execute('set session_replication_role=origin')
    # gravar uma venda continua funcionando e rápido
    d0 = json.dumps(next(gera(1, agora, 99, FOTOS))[1]); GR = "insert into public.registros(os,dados,atualizado_por,aparelho) values ('OSTE9999',%s,'teste','ap') on conflict (os) do update set dados=excluded.dados"; tempo(k, 'Gravar uma OS', GR + ' returning versao', (d0,)); 
    pior = max(v[N][0] for a, v in med.items() if N in v and not a.startswith(('aplicar', 'abertas', 'OS que'))); ok(pior < 1500, 'a leitura mais lenta levou %.0f ms (limite do teste: 1500 ms)' % pior)
    if N == TAM[0]:
        ruins = ['[]', '1', '"x"', 'null', '{}', '{"data":"ontem","fichas":{},"pags":5,"total":"abc","cli":[1],"sub":"x","eventos":[1,[],["a"],null],"fiscal":[]}', '{"data":-5,"fichas":[1,null,"x",{"st":"a","ass":[1]}],"grau":true,"pags":[null,{"valor":"9"}],"eventos":{"a":1}}', '{"data":1e300,"total":1e300,"etapa":[],"fiscal":{"pend":3,"alerta":{"a":1}},"cli":{"nome":{"a":1},"tel":5}}', '{"data":%d,"cli":{"nome":"%s"}}' % (agora, 'Ç' * 9000)]
        rs = [api(k, "insert into public.registros(os,dados) values (%s,%s::jsonb) returning os_aberta", ('OSTE%04d' % i, x)) for i, x in enumerate(ruins)]; ok(not any(isinstance(x, Exception) for x in rs), 'dado estranho nunca impede de gravar a venda (%d casos)' % len(ruins))
        z0 = 0 if N <= 5000 else agora - DIA; ls = [api(k, q) for q in ('select public.ges_os_resumo(%d)' % z0, 'select public.ges_os_lista()', 'select public.ges_os_dia(0,9000000000000000)', 'select public.ges_os_eventos(%d)' % z0, 'select public.ges_os_notas(0)', 'select public.os_historico(9000000000000000)', 'select public.os_vendido(0,9000000000000000)')]
        ok(not any(isinstance(x, Exception) for x in ls), 'nem quebra as telas: %s' % [str(x)[:80] for x in ls if isinstance(x, Exception)])
        api(k, "update public.registros set dados = dados where os='OSTE0004'")
        x = api(k, "insert into public.registros(os,dados,versao_base) values ('OSTE0004','{}',0) on conflict (os) do update set dados=excluded.dados, versao_base=excluded.versao_base"); ok(isinstance(x, Exception) and 'conflito_versao' in str(x), 'a proteção contra um aparelho gravar por cima do outro continua valendo')
        est = '22222222-2222-4222-8222-222222222222'; ok(all(isinstance(api(k, q, papel='anon'), Exception) for q in ('select public.ges_os_lista()', 'select public.os_historico(1)', 'select public.ges_os_resumo(0)')), 'sem login: recusado')
        r = api(k, 'select public.ges_os_lista()', sub=est)[0][0]; r2 = api(k, 'select public.ges_os_resumo(0)', sub=est)[0][0]; ok(r['itens'] == [] and r['n'] is None and r2['abertas'] == 0, 'conta sem acesso à loja: não vê nada')
        k.execute("delete from public.registros where os like 'OSTE%'"); sql(PROP + '_DESFAZER.sql'); k.execute('select md5(string_agg(md5(os||dados::text),%s order by os)) from public.registros', ('|',)); depois = k.fetchone()[0]
        k.execute("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname <> '_os_repoe' and (proname like '\\_os\\_%' or proname like 'ges\\_os\\_%' or proname in ('os_historico','os_vendido'))"); ok(antes == depois and k.fetchone()[0] == 0, 'desfazer devolve o banco como era e nenhuma venda mudou (fica só o guarda-fotos do histórico)'); sql(PROP + '.sql'); ok(True, 'aplicar de novo depois de desfazer funciona')
    c.close(); os.unlink(tmp.name)
c = con('postgres'); 
if not os.environ.get('VOLUME_FICA'): c.cursor().execute('drop database if exists %s with (force)' % BD)
print('\nTempo mediano no banco (ms) e tamanho da resposta (KB)'); 
for a, v in med.items(): print('  %-46s' % a + '  '.join('%d: %s/%s' % (n, x[0], round(x[1] / 1024) if not a.startswith(('abertas', 'OS que')) else x[1]) for n, x in v.items()))
if os.environ.get('VOLUME_JSON'): json.dump(med, open(os.environ['VOLUME_JSON'], 'w'), ensure_ascii=False, indent=1)
print('\n%s' % ('TUDO CERTO' if not falhas else '%d FALHA(S)' % falhas)); sys.exit(1 if falhas else 0)
