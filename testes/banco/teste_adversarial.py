"""Fase 3 (21/12/2026) — testes ADVERSARIAIS das sessões, no banco ISOLADO (réplica só da estrutura, dados fictícios).
Roda depois de teste_seguranca.py preparar a réplica (ou sozinho: aplica a proposta se precisar).
Uso: python3 testes/banco/teste_adversarial.py"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import teste_seguranca as T
from teste_seguranca import api, adm, ok, S, aplica, MIG, LOJA, ESTRANHO

def prepara():
    T.limpa(); T.dados_ficticios(); aplica(MIG)
    adm("truncate public.pin_tentativas, public.nave_sessoes")

def entra(pin, quem=None, ap='ap-1'):
    return T.entra(pin, quem, ap)

def ger_funcoes():
    return adm("""select p.proname, coalesce(p.proargnames, '{}') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute')
                    and p.prosrc like '%%so_gerencia%%' and p.prosrc like '%%eh_gerencia()%%' order by 1""")

def chama(nome, nomes, cab, usuario=LOJA):
    args = ', '.join("%s => null" % a for a in nomes)
    return api('select public.%s(%s)' % (nome, args), cab=cab, usuario=usuario)

def main():
    P = T.PINS
    prepara()
    print('\n== 1. Revisão da migração (catálogo)')
    r = adm("""select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef
               and not exists (select 1 from unnest(coalesce(p.proconfig,'{}')) c where c like 'search_path=%%') order by 1""")
    ok(r == [], 'toda função SECURITY DEFINER tem search_path fixo (%s)' % r)
    r = adm("""select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f'
               and has_function_privilege('anon', p.oid, 'execute') and p.prosecdef order by 1""")
    print('   funções SECURITY DEFINER executáveis por anon (sem login):', r)
    rs = []
    for (f,) in r:
        nomes = adm("select coalesce(proargnames,'{}') from pg_proc where proname=%s", (f,))[0][0]
        x, e = chama(f, nomes, {}, usuario=None) if False else api('select public.%s(%s)' % (f, ', '.join('%s => null' % a for a in nomes)), usuario=None, papel='anon')
        rs.append((f, 'erro' if e else x[0][0]))
    ok(all(v in ('erro', None, False, 'sem_acesso', 'sem acesso') or (isinstance(v, dict) and v.get('erro')) for _, v in rs), 'nenhuma delas entrega dado ou executa algo para quem não fez login (%s)' % rs)
    r = adm("""select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like '\\_sg\\_%%'
               and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))""")
    ok(r[0][0] == 0, 'nenhuma função antiga (_sg_) executável pela API')
    r = adm("""select tablename, policyname from pg_policies where schemaname='public' and 'public' = any(roles)""")
    ok(r == [], 'nenhuma política aberta ao papel public (anon incluso): %s' % r)
    r = adm("""select column_name, privilege_type from information_schema.column_privileges where table_name='pessoas_pin' and grantee='authenticated' order by 1,2""")
    ok(sorted(set(r)) == [('atualizado_em', 'SELECT'), ('id', 'SELECT')], 'pessoas_pin: API só lê id e data (%s)' % r)
    r = adm("""select table_name, privilege_type from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated')
               and table_name in ('nave_sessoes','pin_tentativas','nave_perfis')""")
    ok(r == [], 'tabelas de sessão, tentativas e perfis sem nenhuma permissão para a API (%s)' % r)
    for col, tab in (('quem_verificado', 'eventos'), ('por_verificado', 'registros')):
        api("insert into public.%s(%s) values (%s)" % (tab, 'acao,quem,quem_verificado' if tab == 'eventos' else 'os,dados,atualizado_por,por_verificado',
            "'forjado','mae',true" if tab == 'eventos' else "'OSTE9001','{}','mae',true"))
        v = adm("select %s from public.%s where %s" % (col, tab, "acao='forjado'" if tab == 'eventos' else "os='OSTE9001'"))
        ok(v and v[0][0] is False, '%s.%s não pode ser forjado pelo aparelho (gravado: %s)' % (tab, col, v))

    print('\n== 2. Sessões: ataques')
    tj = entra(P['juliana'], None, 'ap-j')['token']; tg = entra(P['pai'], 'pai', 'ap-g')['token']
    F = ger_funcoes(); ok(len(F) >= 17, '%d funções só de gerência encontradas' % len(F))
    neg = sum(1 for f, n in F if 'so_gerencia' in str(chama(f, n, S(tj, 'ap-j'))[1]))
    ok(neg == len(F), 'token de FUNCIONÁRIA em todas as %d funções da gerência → todas negadas (%d)' % (len(F), neg))
    neg = sum(1 for f, n in F if 'so_gerencia' in str(chama(f, n, S(tg, 'ap-g'), usuario=ESTRANHO)[1]) or chama(f, n, S(tg, 'ap-g'), usuario=ESTRANHO)[1] is not None)
    ok(neg == len(F), 'token de GERÊNCIA usado fora da loja (outra conta) → todas negadas (%d/%d)' % (neg, len(F)))
    neg = sum(1 for f, n in F if 'so_gerencia' in str(chama(f, n, S(tg, 'ap-outro'))[1]))
    ok(neg == len(F), 'token de gerência copiado para OUTRO aparelho → todas negadas (%d/%d)' % (neg, len(F)))
    r, e = api("select public.ges_fin('2026-12')", cab={'x-nave-sessao': tg}); ok(e is not None, 'token sem o id do aparelho → negado')
    r, e = api("select public.ges_fin('2026-12')", cab=S(tg, 'ap-g')); ok(e is None, 'controle: token de gerência no aparelho certo → permitido')
    adm("update public.nave_sessoes set expira_em = now() - interval '1 second' where quem='pai'")
    neg = sum(1 for f, n in F if 'so_gerencia' in str(chama(f, n, S(tg, 'ap-g'))[1]))
    ok(neg == len(F), 'sessão de gerência EXPIRADA → todas as %d funções negadas (%d)' % (len(F), neg))
    r, e = api("select public.salvar_meta('2026-12', 1, 'pai', '', 'equipe')", cab=S(tg, 'ap-g')); ok(r and r[0][0] == 'pin', 'sessão expirada não substitui o PIN nas funções antigas (%s)' % (r and r[0][0]))
    tg = entra(P['pai'], 'pai', 'ap-g')['token']; api('select public.pin_sair()', cab=S(tg, 'ap-g'))
    neg = sum(1 for f, n in F if 'so_gerencia' in str(chama(f, n, S(tg, 'ap-g'))[1]))
    ok(neg == len(F), 'sessão de gerência REVOGADA (Sair) → todas as %d funções negadas (%d)' % (len(F), neg))
    r, e = api("select public.salvar_meta('2026-12', 1, 'pai', '', 'equipe')", cab=S(tg, 'ap-g')); ok(r and r[0][0] == 'pin', 'sessão revogada não substitui o PIN (%s)' % (r and r[0][0]))
    r, e = api("select public.escala_decidir(1, true, 'x', 'pai', '')", cab=S(tg, 'ap-g')); ok(r and r[0][0] == 'pin', 'sessão revogada não aprova troca (%s)' % (r and r[0][0]))
    tg = entra(P['pai'], 'pai', 'ap-g')['token']; r, e = api('select public.sessao_quem()', cab=S(tg, 'ap-g')); ok(r == [('pai',)], 'reutilizar token velho não; novo login dá token novo')
    # isolamento entre sessões
    tg2 = entra(P['pai'], 'pai', 'ap-g2')['token']; api('select public.pin_sair()', cab=S(tg2, 'ap-g2'))
    r, e = api('select public.sessao_quem()', cab=S(tg, 'ap-g')); ok(r == [('pai',)], 'Sair num aparelho não derruba a sessão do outro aparelho da mesma pessoa')
    r, e = api('select public.pin_sair()', cab=S(tg, 'ap-outro')); r, e = api('select public.sessao_quem()', cab=S(tg, 'ap-g')); ok(r == [('pai',)], 'pin_sair com token roubado de outro aparelho não derruba a sessão')
    # troca de PIN derruba TODAS as sessões da pessoa
    ta = entra(P['glaucia'], 'glaucia', 'ap-a')['token']; tb = entra(P['glaucia'], 'glaucia', 'ap-b')['token']
    r, e = api("select public.trocar_pin('glaucia', %s, '6193')", (P['glaucia'],), cab=S(ta, 'ap-a')); ok(r and r[0][0] == 'ok', 'troca de PIN ok')
    P['glaucia'] = '6193'
    r1, _ = api('select public.sessao_quem()', cab=S(ta, 'ap-a')); r2, _ = api('select public.sessao_quem()', cab=S(tb, 'ap-b'))
    ok(r1 == [(None,)] and r2 == [(None,)], 'troca de PIN derruba TODAS as sessões da pessoa (2 aparelhos)')
    # perfil rebaixado/inativo derruba
    tm = entra(P['mae'], 'mae', 'ap-m')['token']; adm("update public.nave_perfis set ativo=false where quem='mae'")
    r, e = api("select public.ges_fin('2026-12')", cab=S(tm, 'ap-m')); ok(e is not None, 'pessoa desativada em nave_perfis perde o acesso na hora')
    adm("update public.nave_perfis set ativo=true where quem='mae'")
    # identidade
    tj = entra(P['juliana'], None, 'ap-j')['token']
    r, e = api("select public.pin_conferir(%s, 'glaucia')", (P['glaucia'],), cab=S(tj, 'ap-j')); r2, _ = api('select public.sessao_quem()', cab=S(tj, 'ap-j'))
    ok(r and r[0][0].get('ok') and r2 == [('juliana',)], 'confirmação da colega não muda a identidade da sessão')
    r, e = api("select public.caixa_saida2(10, 'outros', 'teste', false, 'glaucia', '')", cab=S(tj, 'ap-j')); ok(r and r[0][0] == 'pin', 'funcionária com sessão não age como colega numa função com PIN (%s)' % (r and r[0][0]))
    for tab, sql in (('ia_conversas', "insert into public.ia_conversas(quem,papel,texto) values ('glaucia','user','forjado (teste)')"),
                     ('ia_perguntas_chefe', "insert into public.ia_perguntas_chefe(quem,pergunta) values ('glaucia','forjada (teste)')"),
                     ('ia_lembretes', "insert into public.ia_lembretes(quem,texto,quando) values ('glaucia','forjado (teste)',now())"),
                     ('escala_trocas', "insert into public.escala_trocas(tipo,quem,com,data_de) values ('folga','glaucia','juliana','2026-12-31')")):
        r, e = api(sql, cab=S(tj, 'ap-j')); ok(e is not None, '%s: com sessão, a Juliana não grava em nome da Gláucia' % tab)
    adm("insert into public.ia_perfil(quem, memoria) values ('glaucia', '[\"gosta de lentes premium\"]') on conflict (quem) do nothing")
    r, e = api("update public.ia_perfil set memoria='[\"forjado\"]' where quem='glaucia' returning 1", cab=S(tj, 'ap-j')); ok(r == [] or e is not None, 'ia_perfil: com sessão, a Juliana não muda a memória da IA da Gláucia')
    r, e = api("insert into public.ia_perfil(quem, memoria) values ('juliana', '[]') on conflict (quem) do update set memoria=excluded.memoria returning 1", cab=S(tj, 'ap-j')); ok(e is None, 'ia_perfil: a Juliana grava a própria memória')
    api("insert into public.eventos(acao,quem) values ('teste_ident','glaucia')", cab=S(tj, 'ap-j'))
    v = adm("select quem, quem_verificado, quem_sessao from public.eventos where acao='teste_ident'")
    ok(v == [('glaucia', False, 'juliana')], 'evento com nome de outra pessoa fica marcado: não verificado, sessão real = juliana (%s)' % v)
    api("insert into public.registros(os,dados,atualizado_por) values ('OSTE9002','{}','glaucia')", cab=S(tj, 'ap-j'))
    v = adm("select atualizado_por, por_verificado from public.registros where os='OSTE9002'")
    ok(v == [('glaucia', False)], 'OS gravada com nome de outra pessoa fica marcada como não verificada (%s)' % v)
    # sessão de funcionária não lê dados da gerência por nenhuma tabela
    vaz = []
    for (t,) in adm("select tablename from pg_tables where schemaname='public'"):
        r, e = api('select count(*) from public.%s' % t, cab=S(tj, 'ap-j'))
        if r and r[0][0]: vaz.append((t, r[0][0]))
    print('   tabelas com linhas visíveis para a funcionária:', vaz)
    sens = {'nave_config', 'fin_gastos', 'despesas', 'patrimonio', 'caixa', 'caixa_saidas', 'ss_vendas', 'ss_vendas_pagamentos', 'ss_notas_compra', 'eventos', 'ges_chaves', 'litzcam', 'relatorios_loja', 'nave_sessoes', 'pin_tentativas', 'nave_perfis', 'atac_clientes'}
    adm("insert into public.nave_config(chave,valor) values ('financeiro','{}') on conflict do nothing")
    ruins = [t for t, n in vaz if t in sens and not (t == 'nave_config')]
    nc = api("select chave from public.nave_config", cab=S(tj, 'ap-j'))[0]
    ok(not ruins and ('financeiro',) not in (nc or []), 'nenhuma tabela da gerência visível para a funcionária (%s; nave_config: %s)' % (ruins, nc))

    print('\n== 3. Limites de tentativas')
    adm("truncate public.pin_tentativas")
    for i in range(5): api("select public.pin_conferir(%s, 'juliana')", ('90%02d' % i,), cab={'x-nave-aparelho': 'ap-x%d' % i})
    r, e = api("select public.pin_conferir(%s, 'juliana')", (P['juliana'],), cab={'x-nave-aparelho': 'ap-y'}); ok(r[0][0].get('erro') == 'bloqueado', 'trocar o id do aparelho a cada tentativa não escapa do limite por pessoa')
    adm("update public.pin_tentativas set em = em - interval '20 minutes'")
    for lote in range(4):
        for i in range(5): api("select public.pin_conferir(%s, 'juliana')", ('91%d%d' % (lote, i),), cab={'x-nave-aparelho': 'ap-z%d%d' % (lote, i)})
        adm("update public.pin_tentativas set em = em - interval '20 minutes'")
    r, e = api("select public.pin_conferir(%s, 'juliana')", (P['juliana'],), cab={'x-nave-aparelho': 'ap-w'}); ok(r[0][0].get('erro') == 'bloqueado', 'funcionária: 20 erros no dia → bloqueada até o dia seguinte (protege o verificador sem internet)')
    adm("truncate public.pin_tentativas")
    for i in range(45): api("select public.pin_entrar(%s)", ('8%03d' % i,), cab={'x-nave-aparelho': 'ap-q%d' % i})
    r, e = api("select public.pin_entrar(%s)", (P['pai'],), cab={'x-nave-aparelho': 'ap-q'}); ok(r[0][0].get('erro') == 'bloqueado', '"Entrar com PIN" sem nome: 40 erros na loja → bloqueia todos por 15 min')

    print('\n== 4. Revisão final (achados confirmados pelo revisor)')
    T.limpa(); T.dados_ficticios(); aplica(MIG); adm("truncate public.pin_tentativas, public.nave_sessoes")
    adm("insert into public.ia_perfil(quem, memoria) values ('pai','[\"chefe\"]'),('glaucia','[\"g\"]') on conflict (quem) do update set memoria=excluded.memoria")
    r, e = api("update public.ia_perfil set memoria='[\"injetado\"]' returning quem")   # sem cabeçalho de sessão, sem filtro
    v = adm("select count(*) from public.ia_perfil where memoria::text like '%%injetado%%'")[0][0]
    ok(v == 0, 'sem sessão: PATCH sem filtro em ia_perfil não reescreve a memória de ninguém (%d alteradas)' % v)
    for tab, sql in (('ia_conversas', "insert into public.ia_conversas(quem,papel,texto) values ('pai','user','forjado (teste)')"),
                     ('ia_perguntas_chefe', "insert into public.ia_perguntas_chefe(quem,pergunta) values ('pai','forjada (teste)')"),
                     ('ia_lembretes', "insert into public.ia_lembretes(quem,texto,quando) values ('mae','forjado (teste)',now())")):
        r, e = api(sql); ok(e is not None, '%s: sem sessão, ninguém grava em nome da gerência' % tab)
    r, e = api("insert into public.escala_trocas(tipo,quem,com,data_de) values ('folga','glaucia','juliana','2026-12-31')"); ok(e is not None, 'escala_trocas: sem sessão, pedido de troca é recusado')
    adm("insert into public.ia_lembretes(quem,texto,quando) values ('glaucia','lembrete (teste)',now())")
    r, e = api("update public.ia_lembretes set texto='alterado' returning 1"); ok(r == [] or e is not None, 'ia_lembretes: sem sessão, não altera lembrete de ninguém')
    # trava da loja inteira não atinge quem entra com nome nem as funções com PIN
    for i in range(45): api("select public.pin_entrar(%s, null, %s)", ('8%03d' % i, 'ap-q%02d' % i))
    r, e = api("select public.pin_entrar(%s, null, 'ap-qq')", (P['juliana'],)); ok(r[0][0].get('erro') == 'bloqueado', 'entrada SEM nome: 15 erros da loja bloqueiam a entrada sem nome')
    r, e = api("select public.pin_entrar(%s, 'pai', 'ap-pai')", (P['pai'],)); ok(r[0][0].get('ok'), 'mesmo assim, a gerência entra com o NOME (Gestão/Painel) e o PIN certo')
    r, e = api("select public.salvar_meta('2026-12', 1, 'mae', %s, 'equipe')", (P['mae'],)); ok(r and r[0][0] == 'ok', 'e as funções com PIN da gerência continuam funcionando (%s)' % (r and r[0][0]))
    r, e = api("select public.pin_entrar(%s, 'juliana')", (P['juliana'],)); ok(r[0][0].get('erro') == 'aparelho', 'sessão sem id de aparelho é recusada (%s)' % r[0][0])
    tj = entra(P['juliana'], 'juliana', 'ap-mm')['token']; tg = entra(P['pai'], 'pai', 'ap-mg')['token']
    for quem, cab, esperado, msg in (('glaucia', S(tj, 'ap-mm'), 'nega', 'funcionária vê as vendas da COLEGA'), ('juliana', S(tj, 'ap-mm'), 'ok', 'funcionária vê as PRÓPRIAS metas'),
                                     ('equipe', S(tj, 'ap-mm'), 'ok', 'funcionária vê a meta da EQUIPE'), ('glaucia', S(tg, 'ap-mg'), 'ok', 'gerência vê as metas de qualquer uma'),
                                     ('glaucia', {}, 'nega', 'sem sessão, ninguém vê as metas de uma colega')):
        r, e = api("select public.minhas_metas(%s, '2026-12')", (quem,), cab=cab); v = r and r[0][0]
        neg = isinstance(v, dict) and v.get('erro') == 'so_a_propria'
        ok(neg if esperado == 'nega' else (e is None and not neg), 'minhas_metas: %s → %s' % (msg, 'negado' if esperado == 'nega' else 'permitido'))
    print('\n%d verificações, %d falha(s)' % (len(T.resultados), T.falhas)); sys.exit(1 if T.falhas else 0)

if __name__ == '__main__':
    main()
