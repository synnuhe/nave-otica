"""Testes de segurança e concorrência no banco ISOLADO (Postgres local "nave_teste", réplica só da estrutura, dados fictícios).
Nunca conecta no Supabase. Simula o que a API (PostgREST) faz: papel authenticated, token do login da loja e cabeçalhos.
Uso: python3 testes/banco/teste_seguranca.py [--antes]   (--antes = roda só a parte que mostra as falhas no banco atual)
"""
import json, os, sys, threading, uuid
import psycopg2, psycopg2.errors

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI))
MIG = os.path.join(RAIZ, 'supabase', 'propostas', 'PROPOSTA_20261221_seguranca_sessoes.sql')
DESF = os.path.join(RAIZ, 'supabase', 'propostas', 'PROPOSTA_20261221_seguranca_sessoes_DESFAZER.sql')
DB = dict(dbname=os.environ.get('NAVE_TESTE_DB', 'nave_teste'), user='postgres', host='/var/run/postgresql')
LOJA = '11111111-1111-1111-1111-111111111111'; ESTRANHO = '22222222-2222-2222-2222-222222222222'
# PINs fictícios (só existem neste banco de teste)
PINS = {'pai': '2580', 'mae': '3691', 'juliana': '1470', 'glaucia': '8520'}
falhas = 0; resultados = []

def ok(cond, msg):
    global falhas
    resultados.append((bool(cond), msg)); print(('ok   ' if cond else 'FALHOU: ') + msg)
    if not cond: falhas += 1

def conexao():
    c = psycopg2.connect(**DB); c.autocommit = False; return c

def api(sql, params=(), usuario=LOJA, cab=None, papel='authenticated', conn=None, commit=True):
    """Executa como a API faria: papel + token (sub) + cabeçalhos. Devolve (linhas, erro)."""
    c = conn or conexao(); cur = c.cursor()
    try:
        cur.execute("select set_config('request.jwt.claims', %s, true), set_config('request.headers', %s, true)",
                    (json.dumps({'sub': usuario, 'role': papel}) if usuario else '{}', json.dumps(cab or {})))
        cur.execute('set local role ' + papel)
        cur.execute(sql, params)
        linhas = cur.fetchall() if cur.description else None
        (c.commit() if commit else None); return linhas, None
    except Exception as e:
        c.rollback(); return None, e
    finally:
        if not conn: c.close()

def adm(sql, params=()):
    c = conexao(); cur = c.cursor(); cur.execute(sql, params or None); r = cur.fetchall() if cur.description else None; c.commit(); c.close(); return r

def limpa():
    """permite rodar de novo na mesma réplica: desfaz a proposta (se aplicada) e apaga o que os testes criaram"""
    if adm("select count(*) from pg_proc where proname='pin_entrar'")[0][0]: aplica(DESF)
    for sql in ("truncate public.pin_tentativas, public.nave_sessoes" , "delete from public.registros where os like 'OSTE%%'", "delete from public.registros_hist where os like 'OSTE%%'",
                "delete from public.escala_trocas", "delete from public.escala_folga", "delete from public.escala_almoco", "delete from public.eventos",
                "delete from public.ia_conversas where texto like '%%(teste)%%'", "delete from public.patrimonio", "delete from public.ia_perguntas_chefe", "delete from public.pessoas_pin where id='novata'"):
        try: adm(sql)
        except Exception: pass

def dados_ficticios():
    adm("insert into auth.users(id,email) values (%s,'loja@teste.invalid'),(%s,'outro@teste.invalid') on conflict do nothing", (LOJA, ESTRANHO))
    adm("insert into public.acesso_loja(user_id,nome) values (%s,'Loja (teste)') on conflict do nothing", (LOJA,))
    for q, p in PINS.items():
        adm("insert into public.pessoas_pin(id,sal,hash) values (%s,'00ab'||%s, encode(extensions.digest('00ab'||%s||':'||%s,'sha256'),'hex')) on conflict (id) do update set sal=excluded.sal, hash=excluded.hash", (q, q, q, p))
    adm("insert into public.nave_config(chave,valor) values ('financeiro','{\"pro_labore\":[3.5,5]}'),('metas','{}') on conflict (chave) do nothing")
    adm("insert into public.ia_conversas(quem,papel,texto) values ('juliana','user','oi (teste)'),('glaucia','user','olá (teste)')")

def aplica(arq):
    c = conexao(); c.autocommit = True; c.cursor().execute(open(arq, encoding='utf8').read()); c.close()

def entra(pin, quem=None, ap='ap-teste1'):
    r, e = api('select public.pin_entrar(%s,%s,%s)', (pin, quem, ap))
    return (r[0][0] if r else {'erro': str(e)})

def S(token, ap='ap-teste1'): return {'x-nave-sessao': token, 'x-nave-aparelho': ap}

# ------------------------------------------------------------------------------------------------ ANTES
def antes():
    print('\n== BANCO ATUAL (antes da migração): falhas que a auditoria apontou')
    r, e = api('select id, sal, hash from public.pessoas_pin')
    ok(r and len(r) == len(PINS), 'ANTES SEG-01: qualquer aparelho logado lê sal e hash de TODOS os PINs (%s linhas)' % (len(r) if r else e))
    r, e = api("select public.ges_fin('2026-12')")
    ok(r is not None and r[0][0] is not None, 'ANTES SEG-02: ges_fin (financeiro) responde só com o login da loja, sem PIN')
    r, e = api("insert into public.escala_folga(data, quem) values ('2026-12-24','juliana')")
    ok(e is None, 'ANTES SEG-04: funcionária grava folga direto pela API, sem PIN (%s)' % (e or 'gravou'))
    adm("insert into public.escala_trocas(tipo,quem,com,data_de) values ('folga','juliana','glaucia','2026-12-26')")
    r, e = api("update public.escala_trocas set status='aprovada' where quem='juliana' returning id")
    ok(r, 'ANTES SEG-04: funcionária aprova a própria troca de folga direto pela API')
    api("insert into public.registros(os,dados,atualizado_por) values ('OSTE0001','{\"v\":\"A\"}','juliana')")
    api("update public.registros set dados='{\"v\":\"B\"}' where os='OSTE0001'")
    r, e = api("update public.registros set dados='{\"v\":\"C\"}' where os='OSTE0001' returning dados->>'v'")
    ok(r and r[0][0] == 'C', 'ANTES concorrência: o 2º aparelho sobrescreve a OS sem perceber a mudança do 1º')

# ------------------------------------------------------------------------------------------------ DEPOIS
def depois():
    print('\n== DEPOIS da migração (PROPOSTA_20261221_seguranca_sessoes.sql)')
    # SEG-01
    r, e = api('select id, sal, hash from public.pessoas_pin')
    ok(e is not None and 'permission denied' in str(e), 'SEG-01: ler sal/hash pela API é negado (%s)' % str(e).split('\n')[0])
    r, e = api('select id, atualizado_em from public.pessoas_pin'); ok(r and len(r) == len(PINS), 'SEG-01: lista de quem tem PIN (sem segredo) continua')
    r, e = api('select count(*) from public.pins_cadastrados()'); ok(r and r[0][0] == len(PINS), 'SEG-01: pins_cadastrados() devolve só id/data')
    # entrar com PIN
    j = entra('0000'); ok(j.get('erro') == 'pin', 'PIN errado é recusado pelo servidor')
    j = entra(PINS['juliana']); ok(j.get('ok') and j['quem'] == 'juliana' and j['perfil'] == 'funcionaria' and len(j['token']) == 64, 'Entrar com PIN (sem dizer quem) acha a funcionária e devolve sessão')
    tj = j['token']
    r, e = api('select public.sessao_quem(), public.eh_gerencia()', cab=S(tj)); ok(r and r[0] == ('juliana', False), 'sessão da funcionária: quem=juliana, gerência=não')
    r, e = api('select public.sessao_quem()', cab=S(tj[:-1] + ('0' if tj[-1] != '0' else '1'))); ok(r and r[0][0] is None, 'token adulterado não vale')
    r, e = api('select token_hash from public.nave_sessoes'); ok(e is not None, 'tabela de sessões fechada para a API')
    jg = entra(PINS['pai'], 'pai', 'ap-ger'); tg = jg['token']; ok(jg.get('perfil') == 'gerencia', 'PIN do Synnuhê dá sessão de gerência')
    # SEG-02
    for nome, sql in (('ges_fin', "select public.ges_fin('2026-12')"), ('ges_financeiro', 'select public.ges_financeiro()'), ('ges_painel', 'select public.ges_painel(2026,12)'),
                      ('ges_comissoes', 'select public.ges_comissoes(2026,12)'), ('ges_vendas', "select public.ges_vendas('2026-12-01','2026-12-31')"), ('ges_dia', "select public.ges_dia('2026-12-20')")):
        r, e = api(sql); ok(e is not None and 'so_gerencia' in str(e), 'SEG-02: %s sem sessão → negado' % nome)
        r, e = api(sql, cab=S(tj)); ok(e is not None and 'so_gerencia' in str(e), 'SEG-02: %s com sessão de FUNCIONÁRIA → negado' % nome)
        r, e = api(sql, cab=S(tg, 'ap-ger')); ok(e is None, 'SEG-02: %s com sessão de GERÊNCIA → permitido %s' % (nome, '' if e is None else e))
    r, e = api('select public._sg_ges_fin(%s)', ('2026-12',), cab=S(tg, 'ap-ger')); ok(e is not None and 'permission denied' in str(e), 'SEG-02: função original (_sg_) não é chamável pela API')
    r, e = api("select public.ges_clientes_lista('todos','',  '', 0)", cab=S(tj)); ok(e is None, 'modo Equipe da Gestão continua: ges_clientes_lista para funcionária')
    r, e = api("select public.ia_responder_chefe(1,'resposta (teste)','pai')", cab=S(tj)); ok(e is not None and 'so_gerencia' in str(e), 'SEG-02: funcionária não responde como chefe (Manual da IA)')
    r, e = api("select valor from public.nave_config where chave='financeiro'", cab=S(tj)); ok(r == [], 'SEG-02: configuração financeira (pró-labore) escondida da funcionária')
    r, e = api("select valor from public.nave_config where chave='financeiro'", cab=S(tg, 'ap-ger')); ok(r and len(r) == 1, 'SEG-02: gerência vê a configuração financeira')
    r, e = api("select valor from public.nave_config where chave='metas'"); ok(r and len(r) == 1, 'app continua lendo metas sem sessão')
    r, e = api('select distinct quem from public.ia_conversas', cab=S(tj)); ok(r == [('juliana',)], 'IA: funcionária só vê as próprias conversas (%s)' % r)
    r, e = api('select count(distinct quem) from public.ia_conversas', cab=S(tg, 'ap-ger')); ok(r and r[0][0] == 2, 'IA: gerência vê as conversas de todas')
    r, e = api("update public.ia_conhecimento set texto='x' returning 1", cab=S(tj)); ok(r == [] or e is not None, 'IA: funcionária não altera o Manual do Synnuhê')
    # PIN pelas funções antigas (compatibilidade) e limite de tentativas
    r, e = api("select public.salvar_meta('2026-12', 1000, 'pai', %s, 'equipe')", (PINS['pai'],)); ok(e is None and r[0][0] not in ('pin',), 'compatível: salvar_meta com PIN correto continua (%s)' % (r and r[0][0]))
    r, e = api("select public.salvar_meta('2026-12', 1000, 'pai', '', 'equipe')", cab=S(tg, 'ap-ger')); ok(e is None and r[0][0] != 'pin', 'gerência com sessão não precisa reenviar o PIN (%s)' % (r and r[0][0]))
    r, e = api("select public.salvar_meta('2026-12', 1000, 'pai', '', 'equipe')", cab=S(tj)); ok(r and r[0][0] == 'pin', 'sessão de funcionária não serve para salvar meta como gerência (%s)' % (r and r[0][0]))
    for i in range(5): entra('99%02d' % i, 'mae', 'ap-ataque')
    j = entra(PINS['mae'], 'mae', 'ap-ataque'); ok(j.get('erro') == 'bloqueado', 'SEG-01: 5 PINs errados → bloqueia (mesmo com o PIN certo depois)')
    r, e = api("select public.salvar_meta('2026-12', 1, 'mae', %s, 'equipe')", (PINS['mae'],), cab={'x-nave-aparelho': 'ap-ataque'}); ok(r and r[0][0] == 'pin', 'SEG-01: bloqueio vale também nas funções antigas com PIN (%s)' % (r and r[0][0]))
    r, e = api("select public.salvar_preco_atacado('00000000000191','Cliente teste','{}', 'mae', '0000')", cab={'x-nave-aparelho': 'ap-x'}); ok(r and r[0][0] == 'pin', 'salvar_preco_atacado agora conta tentativa (PIN errado → pin) (%s)' % (r and r[0][0]))
    n = adm("select count(*) from public.pin_tentativas where quem='mae' and not ok")[0][0]; ok(n == 5, 'com a pessoa bloqueada, novas tentativas nem são conferidas (erradas registradas: %d)' % n)
    # sair / trocar PIN derruba sessão
    r, e = api('select public.pin_sair()', cab=S(tj)); r, e = api('select public.sessao_quem()', cab=S(tj)); ok(r and r[0][0] is None, 'Sair derruba a sessão no servidor')
    j2 = entra(PINS['glaucia'], None, 'ap-g'); r, e = api("select public.trocar_pin('glaucia', %s, '5174')", (PINS['glaucia'],))
    r, e = api('select public.sessao_quem()', cab=S(j2['token'], 'ap-g')); ok(r and r[0][0] is None, 'trocar o PIN derruba as sessões da pessoa'); PINS['glaucia'] = '5174'
    # SEG-03
    j = entra(PINS['juliana'], None, 'ap-j'); tj = j['token']
    r, e = api("insert into public.eventos(acao,quem) values ('teste_falso','mae')", cab=S(tj, 'ap-j'))
    api("insert into public.eventos(acao,quem) values ('teste_ok','juliana')", cab=S(tj, 'ap-j'))
    api("insert into public.eventos(acao,quem) values ('teste_sem','juliana')")
    r = adm("select acao, quem_verificado, quem_sessao from public.eventos where acao like 'teste_%' order by id")
    ok(r == [('teste_falso', False, 'juliana'), ('teste_ok', True, 'juliana'), ('teste_sem', False, None)], 'SEG-03: auditoria marca quem foi validado pelo servidor %s' % r)
    # SEG-04
    r, e = api("insert into public.escala_folga(data, quem) values ('2026-12-27','juliana')", cab=S(tj, 'ap-j')); ok(e is not None, 'SEG-04: gravar folga direto → negado')
    r, e = api("delete from public.escala_folga returning 1", cab=S(tj, 'ap-j')); ok(r == [] or e is not None, 'SEG-04: apagar folgas direto → nada apagado')
    r, e = api("insert into public.escala_almoco(mes, dia_semana) values ('2026-12', 2)", cab=S(tj, 'ap-j')); ok(e is not None, 'SEG-04: gravar escala de almoço direto → negado')
    r, e = api("insert into public.escala_trocas(tipo,quem,com,data_de,data_para) values ('folga','juliana','glaucia','2026-12-28','2026-12-30') returning id", cab=S(tj, 'ap-j')); ok(r, 'SEG-04: pedir troca (pendente) continua')
    pid = r[0][0] if r else 0
    r, e = api("insert into public.escala_trocas(tipo,quem,com,data_de,status) values ('folga','juliana','glaucia','2026-12-29','aprovada')", cab=S(tj, 'ap-j')); ok(e is not None, 'SEG-04: criar pedido já "aprovada" → negado')
    r, e = api("insert into public.escala_trocas(tipo,quem,com,data_de,status) values ('folga','glaucia','juliana','2026-12-29','pendente')", cab=S(tj, 'ap-j')); ok(e is not None, 'SEG-04: pedir troca em nome de outra pessoa → negado')
    r, e = api("insert into public.escala_trocas(tipo,quem,com,data_de,status,motivo) values ('almoco','juliana','glaucia','2026-12-28','feita','troca de almoço no dia')", cab=S(tj, 'ap-j')); ok(e is None, 'troca de almoço no dia (já "feita") continua permitida')
    r, e = api("update public.escala_trocas set status='aprovada' where id=%s returning 1", (pid,), cab=S(tj, 'ap-j')); ok(r == [] or e is not None, 'SEG-04: funcionária NÃO aprova a própria troca')
    r, e = api("select public.escala_decidir(%s, true, 'ok (teste)', 'juliana', %s)", (pid, PINS['juliana'])); ok(r is None or r[0][0] != 'ok', 'SEG-04: escala_decidir com PIN de funcionária → negado (%s)' % (r and r[0][0]))
    r, e = api("select public.escala_decidir(%s, true, 'ok (teste)', 'pai', '')", (pid,), cab=S(tg, 'ap-ger')); r2 = adm('select status from public.escala_trocas where id=%s', (pid,))
    ok(r2 and r2[0][0] == 'aprovada', 'SEG-04: gerência aprova pela função com sessão (%s / %s)' % (r and r[0][0], r2))
    # SEG-05
    r = adm("select proname, proconfig from pg_proc where proname in ('_func_id','_litzcam_ref') order by 1")
    ok(all(x[1] and any(c.startswith('search_path=') for c in x[1]) for x in r), 'SEG-05: search_path fixo em _func_id e _litzcam_ref')
    # sem login da loja
    r, e = api("select public.pin_entrar(%s)", (PINS['pai'],), usuario=ESTRANHO); ok(r and r[0][0].get('erro') == 'sem_acesso', 'conta fora da loja não consegue sessão')
    r, e = api("select public.ges_fin('2026-12')", usuario=ESTRANHO, cab=S(tg, 'ap-ger')); ok(e is not None, 'conta fora da loja com token roubado da gerência → negado (precisa do login da loja também)')
    r, e = api("select public.pin_entrar(%s)", (PINS['pai'],), usuario=None, papel='anon'); ok(e is not None, 'sem login nenhum (anon) → negado')

def revisao():
    print('\n== Achados da revisão independente (corrigidos)')
    jj = entra(PINS['juliana'], None, 'ap-r'); tj = jj['token']
    # 1. trocar_pin como oráculo: palpites seguidos com o PIN atual certo
    atual = PINS['juliana']; achou = []; resp = []
    for palpite in ['%04d' % i for i in range(1000, 1060)]:
        r, e = api("select public.trocar_pin('juliana', %s, %s)", (atual, palpite), cab=S(tj, 'ap-r'))
        v = r[0][0] if r else str(e); resp.append(v)
        if v == 'ok': atual = palpite
        if v == 'repetido': achou.append(palpite)
    PINS['juliana'] = atual
    ok(resp.count('limite') + resp.count('bloqueado') >= 55, 'trocar_pin: depois de 3 trocas no dia, o resto é recusado (%s)' % {k: resp.count(k) for k in set(resp)})
    # 2. tabelas do SS e eventos
    jj = entra(PINS['juliana'], None, 'ap-r2'); tj = jj['token']; tg = entra(PINS['pai'], 'pai', 'ap-g2')['token']
    adm("insert into public.ss_notas_compra(chave, emissao, valor, dados) values ('teste-'||md5(random()::text), '2026-12-01', 123, '{}')")
    for t in ('ss_vendas', 'ss_notas_compra', 'ss_vendas_pagamentos', 'ss_produtos', 'ss_clientes'):
        r, e = api('select count(*) from public.%s' % t, cab=S(tj, 'ap-r2')); r2, e2 = api('select count(*) from public.%s' % t, cab=S(tg, 'ap-g2'))
        ok(r == [(0,)] and e2 is None, '%s: funcionária não lê direto pela API (vê %s); gerência lê' % (t, r and r[0][0]))
    r, e = api("select public.salvar_patrimonio('{\"item\":\"Cofre (teste)\",\"valor\":98765}'::jsonb, 'pai', '')", cab=S(tg, 'ap-g2'))
    r, e = api("select count(*) from public.eventos where detalhes::text like '%%98765%%'", cab=S(tj, 'ap-r2')); ok(r == [(0,)], 'eventos: funcionária não vê o valor do patrimônio no registro (%s)' % (r or e))
    r, e = api("select count(*) from public.eventos", cab=S(tg, 'ap-g2')); ok(r and r[0][0] > 0, 'eventos: gerência vê o registro completo')
    adm("insert into public.ia_perguntas_chefe(quem, pergunta) values ('juliana', 'Posso dar 30%% de desconto? (teste)')")
    r, e = api("update public.ia_perguntas_chefe set resposta='Sim, autorizado', respondido_por='pai' returning 1", cab=S(tj, 'ap-r2'))
    ok(r == [] or e is not None, 'funcionária não forja a resposta do chefe (%s)' % (r or e))
    r, e = api("update public.ia_perguntas_chefe set resposta='Não (teste)' returning 1", cab=S(tg, 'ap-g2')); ok(r, 'gerência responde a pergunta')
    # 5. confirmação de colega não troca a sessão do aparelho
    r, e = api("select public.pin_conferir(%s, 'glaucia')", (PINS['glaucia'],), cab=S(tj, 'ap-r2'))
    ok(r and r[0][0].get('ok'), 'pin_conferir confere o PIN da colega'); r, e = api('select public.sessao_quem()', cab=S(tj, 'ap-r2')); ok(r == [('juliana',)], 'depois de a colega confirmar, a sessão do aparelho continua da Juliana')
    r, e = api("insert into public.escala_trocas(tipo,quem,com,data_de,status,motivo) values ('almoco','juliana','glaucia','2026-12-30','feita','troca de almoço no dia')", cab=S(tj, 'ap-r2'))
    ok(e is None, 'troca de almoço confirmada pela colega grava normalmente')
    r, e = api("select public.pin_conferir('0000', 'glaucia')", cab=S(tj, 'ap-r2')); ok(r and r[0][0].get('erro') == 'pin', 'pin_conferir recusa PIN errado')
    # sessões de outro aparelho não caem com id de aparelho falsificado
    ta = entra(PINS['pai'], 'pai', 'ap-vitima')['token']; entra(PINS['glaucia'], 'glaucia', 'ap-vitima')
    r, e = api('select public.sessao_quem()', cab=S(ta, 'ap-vitima')); ok(r == [('pai',)], 'entrar com o id de aparelho de outra pessoa não derruba a sessão dela')
    # pessoa nova
    adm("insert into public.pessoas_pin(id, sal, hash) values ('novata', '00ab', encode(extensions.digest('00ab:4826', 'sha256'), 'hex'))")
    j = entra('4826', 'novata', 'ap-n'); ok(j.get('ok') and j['perfil'] == 'funcionaria', 'pessoa que ganha PIN depois da migração entra como funcionária (%s)' % j)
    # limite diário da gerência
    for lote in range(2):   # 5 erros, passa a janela de 15 min (simulado), mais 5 erros
        for i in range(5): api("select public.pin_conferir(%s, 'pai')", ('77%d%d' % (lote, i),), cab={'x-nave-aparelho': 'ap-d%d%d' % (lote, i)})
        adm("update public.pin_tentativas set em = em - interval '1 hour' where quem = 'pai' and not ok")
    j = entra(PINS['pai'], 'pai', 'ap-outro'); ok(j.get('erro') == 'bloqueado', 'PIN da gerência: 10 erros no dia (em vários aparelhos e horários) → bloqueado (%s)' % j)
    adm("update public.pin_tentativas set em = em - interval '25 hours' where quem = 'pai'")
    j = entra(PINS['pai'], 'pai', 'ap-outro'); ok(j.get('ok'), 'no dia seguinte o PIN da gerência volta a funcionar')

def varredura():
    print('\n== Varredura: TODA função administrativa chamada direto pela API por uma funcionária (sessão + PIN dela)')
    j = entra(PINS['juliana'], None, 'ap-v'); tj = j['token']
    funcs = adm("""select p.proname, pg_get_function_identity_arguments(p.oid), coalesce(p.proargnames, '{}'), p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute')
                     and (p.prosrc like '%%so_gerencia%%' or p.prosrc like '%%_ger_pin_ok(%%' or p.prosrc like '%%_litz_ok(%%') order by 1""")
    tabelas = ['nave_config', 'fin_gastos', 'despesas', 'patrimonio', 'escala_folga', 'escala_almoco', 'escala_trocas', 'caixa', 'caixa_saidas', 'ges_chaves', 'litzcam', 'atac_clientes', 'triagem_cnpj', 'ia_perguntas_chefe', 'ia_conhecimento']
    conta = lambda: {t: adm('select md5(coalesce(string_agg(x::text, \'|\' order by x::text), \'\')) from public.%s x' % t)[0][0] for t in tabelas}
    antes = conta(); negadas = 0
    for nome, ident, nomes, src in funcs:
        args = []
        for a in nomes:
            if a == 'p_por': args.append("p_por => 'juliana'")
            elif a == 'p_pin': args.append("p_pin => '%s'" % PINS['juliana'])
            else: args.append('%s => null' % a)
        r, e = api('select public.%s(%s)' % (nome, ', '.join(args)), cab=S(tj, 'ap-v'))
        txt = str(e if e else r[0][0])
        aceito = e is None and (r[0][0] in ('ok', True) or (isinstance(r[0][0], dict) and r[0][0].get('r') in ('fechado', 'aguardando')) or (isinstance(r[0][0], str) and len(r[0][0]) > 30))
        if not aceito: negadas += 1
        else: print('   ACEITA:', nome, txt[:120])
    ok(antes == conta(), 'nenhuma tabela administrativa mudou depois de %d chamadas da funcionária' % len(funcs))
    ok(negadas == len(funcs), 'todas as %d funções da gerência negaram a funcionária (%d negadas)' % (len(funcs), negadas))

def concorrencia():
    print('\n== Concorrência das OS (versão)')
    api("insert into public.registros(os,dados,atualizado_por,versao_base) values ('OSTE0100','{\"v\":\"A\"}','juliana',0)")
    v = adm("select versao from public.registros where os='OSTE0100'")[0][0]
    up = "insert into public.registros(os,dados,atualizado_por,versao_base) values ('OSTE0100',%s,%s,%s) on conflict (os) do update set dados=excluded.dados, atualizado_por=excluded.atualizado_por, versao_base=excluded.versao_base returning versao"
    r1, e1 = api(up, ('{"v":"B"}', 'juliana', v)); ok(e1 is None and r1[0][0] == v + 1, 'aparelho 1 grava em cima da versão que viu (%s→%s)' % (v, r1 and r1[0][0]))
    r2, e2 = api(up, ('{"v":"C"}', 'glaucia', v)); ok(e2 is not None and getattr(e2, 'pgcode', '') == 'PT409', 'aparelho 2 com versão velha → conflito PT409 (HTTP 409), nada sobrescrito')
    ok(adm("select dados->>'v' from public.registros where os='OSTE0100'")[0][0] == 'B', 'a OS continua com a gravação do aparelho 1')
    r3, e3 = api(up, ('{"v":"X"}', 'glaucia', 0)); ok(e3 is not None and getattr(e3, 'pgcode', '') == 'PT409', 'OS "nova" com número que já existe (versao_base 0) → conflito, não apaga a venda existente')
    r4, e4 = api("update public.registros set dados='{\"v\":\"G\"}' where os='OSTE0100' returning versao"); ok(e4 is None, 'gravação sem versão (Gestão/rotinas antigas) continua funcionando')
    # duas gravações AO MESMO TEMPO com a mesma versão: só uma pode passar
    v = adm("select versao from public.registros where os='OSTE0100'")[0][0]; res = []
    c1, c2 = conexao(), conexao(); bar = threading.Barrier(2)
    def grava(c, txt):
        bar.wait(); res.append(api(up, (json.dumps({'v': txt}), 'x', v), conn=c))
    t1 = threading.Thread(target=grava, args=(c1, 'P')); t2 = threading.Thread(target=grava, args=(c2, 'Q')); t1.start(); t2.start(); t1.join(); t2.join()
    bons = [x for x in res if x[1] is None]; conf = [x for x in res if x[1] is not None and getattr(x[1], 'pgcode', '') == 'PT409']
    ok(len(bons) == 1 and len(conf) == 1, 'duas gravações simultâneas na mesma versão: 1 grava e 1 recebe conflito (%d/%d)' % (len(bons), len(conf)))
    h = adm("select count(*) from public.registros_hist where os='OSTE0100'")[0][0]; ok(h >= 3, 'histórico guarda todas as versões gravadas (%d)' % h)
    # carga: 20 aparelhos x 25 gravações concorrentes na mesma OS, cada um usando a versão que leu
    api("insert into public.registros(os,dados,versao_base) values ('OSTE0200','{\"n\":0}',0)")
    cont = {'ok': 0, 'conflito': 0, 'outro': 0}; trava = threading.Lock()
    def aparelho(i):
        c = conexao()
        for k in range(25):
            vv = adm("select versao from public.registros where os='OSTE0200'")[0][0]
            r, e = api(up.replace('OSTE0100', 'OSTE0200'), (json.dumps({'n': i * 100 + k}), 'ap%d' % i, vv), conn=c)
            with trava: cont['ok' if e is None else 'conflito' if getattr(e, 'pgcode', '') == 'PT409' else 'outro'] += 1
        c.close()
    ts = [threading.Thread(target=aparelho, args=(i,)) for i in range(20)]; [t.start() for t in ts]; [t.join() for t in ts]
    vf = adm("select versao from public.registros where os='OSTE0200'")[0][0]
    ok(cont['outro'] == 0 and vf == 1 + cont['ok'], 'carga 20×25: %d gravações, %d conflitos detectados, 0 erros; versão final %d = 1 + gravações aceitas (nenhuma perdida em silêncio)' % (cont['ok'], cont['conflito'], vf))

def desfazer():
    print('\n== DESFAZER')
    aplica(DESF)
    r, e = api('select id, sal, hash from public.pessoas_pin'); ok(r and len(r) >= len(PINS), 'DESFAZER: leitura antiga de pessoas_pin volta (app antigo funciona)')
    r, e = api("select public.ges_fin('2026-12')"); ok(e is None, 'DESFAZER: ges_fin volta a responder com o login da loja')
    r = adm("select count(*) from pg_proc where proname like '\\_sg\\_%'"); ok(r[0][0] == 0, 'DESFAZER: nenhuma função _sg_ sobra')
    aplica(MIG); r, e = api('select id, sal from public.pessoas_pin'); ok(e is not None, 'reaplicar a migração depois de desfazer funciona')

if __name__ == '__main__':
    limpa(); dados_ficticios(); antes()
    if '--antes' not in sys.argv:
        aplica(MIG); aplica(MIG)  # duas vezes: a migração pode ser rodada de novo sem quebrar
        print('migração aplicada 2× (idempotente)')
        depois(); revisao(); varredura(); concorrencia(); desfazer()
    print('\n%d verificações, %d falha(s)' % (len(resultados), falhas)); sys.exit(1 if falhas else 0)
