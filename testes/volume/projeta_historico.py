"""Projeção do espaço no banco: a vida inteira de OS FICTÍCIAS com foto, gravada como o app grava, no banco de antes e no banco com a proposta.
Cada OS: venda em andamento (8 gravações), fotos da venda, conclusão e mais 8 alterações (ficha, laboratório, volta, aviso, entrega, nota…).
Uso: python3 testes/volume/projeta_historico.py [OS por medição, padrão 60]   (precisa da réplica local; ver testes/banco/LEIA.md)"""
import json, os, subprocess, sys, time
import psycopg2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from gera_os import gera
RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); H = os.environ.get('PGHOST', '/var/run/postgresql'); N = int(sys.argv[1]) if len(sys.argv) > 1 else 60; BD = 'nave_projecao'
OS_DIA, DIAS = 40, 300; LOJA_DIA = 300; HOJE = 0.546  # 40 vendas por dia (média de dezembro/2026), 300 dias por ano, 300 mudanças de fila por dia (estimativa), 0,55 GB já em uso em 31/12/2026
FOLGA = 1.25
TAB = ('registros', 'registros_hist', 'registros_fotos', 'estado', 'estado_hist'); UP = "insert into public.%s on conflict (%s) do update set dados=excluded.dados"
def con(bd): c = psycopg2.connect(dbname=bd, host=H, user='postgres'); c.autocommit = True; return c
def mede(nova):
    a = con('postgres').cursor(); a.execute('drop database if exists %s with (force)' % BD); a.execute('create database %s template nave_teste' % BD); k = con(BD).cursor(); k.execute('truncate public.registros, public.registros_hist, public.estado, public.estado_hist')
    if nova: subprocess.run(['psql', '-qX', '-U', 'postgres', '-h', H, '-d', BD, '-v', 'ON_ERROR_STOP=1', '-f', RAIZ + '/supabase/propostas/PROPOSTA_20261231_os_sem_limite.sql'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    def tam():
        k.execute("vacuum full"); r = {}  # tamanho vivo; a sobra das regravações (que o Postgres reaproveita) entra na FOLGA
        for t in TAB: k.execute("select coalesce(pg_total_relation_size(to_regclass('public.%s')),0)" % t); r[t] = k.fetchone()[0]
        return r
    z = tam(); est = lambda c, d: k.execute(UP % ("estado(chave,dados) values (%s,%s)", 'chave'), (c, json.dumps(d)))
    for o, d in gera(N, int(time.time() * 1000), 11, True):
        fs = d['fotos'] + d['recFotos']; leve = dict(d, fotos=['idb:x'] * len(d['fotos']), recFotos=[])
        for i in range(8): est('venda:' + o, dict(leve, passo=i))
        for i, f in enumerate(fs): est('foto:%s%d' % (o, i), {'u': f, 'os': o})
        for i in range(9): d['eventos'] = d['eventos'] + [[int(time.time() * 1000), 'Alteração fictícia %d por Pessoa' % i]]; k.execute(UP % ("registros(os,dados) values (%s,%s)", 'os'), (o, json.dumps(d)))
        est('venda:' + o, {'fim': True, 'os': o}); [est('foto:%s%d' % (o, i), {'fim': True}) for i in range(len(fs))]
    f = tam(); r = {t: (f[t] - z[t]) / N * (FOLGA if t in ('registros', 'estado') else 1) for t in TAB}; z = tam(); lj = {'fila': ['a'] * 5, 'st': {}, 'log': [[int(time.time() * 1000) - i * 61007, 'juliana', 'mudança fictícia número %d de %s' % (i, 'cliente ' * 3), 'var(--cyan)'] for i in range(300)]}
    for i in range(100): lj['log'] = [[int(time.time() * 1000) + i, 'sandi', 'assumiu cliente %d' % i, 'x']] + lj['log'][:299]; est('loja', lj)
    f = tam(); r['loja'] = (f['estado_hist'] - z['estado_hist']) / 100; k.execute("select count(*) from public.registros_hist"); r['linhas'] = k.fetchone()[0] / N; return r
print('%d OS fictícias com foto, 9 gravações cada\n' % N); G = 1024 ** 3; saida = {}
for nome, nova in (('antes', False), ('com a correção', True)):
    r = mede(nova); por = sum(r[t] for t in TAB); ano = (por * OS_DIA + r['loja'] * LOJA_DIA) * DIAS / G; saida[nome] = ano
    print('%-15s %.2f MB por OS (%s); %.1f linhas de histórico por OS; fila da loja %.1f KB por mudança' % (nome, por / 1048576, ', '.join('%s %.0f KB' % (t, r[t] / 1024) for t in TAB), r['linhas'], r['loja'] / 1024))
    print('%-15s %.1f GB por ano  ->  banco em 1 ano: %.0f GB · 5 anos: %.0f GB · 10 anos: %.0f GB\n' % ('', ano, HOJE + ano, HOJE + ano * 5, HOJE + ano * 10))
con('postgres').cursor().execute('drop database if exists %s with (force)' % BD)
if saida['com a correção'] > saida['antes'] / 5: sys.exit('FALHOU: a correção devia reduzir o crescimento em pelo menos 5 vezes')
print('TUDO CERTO')
