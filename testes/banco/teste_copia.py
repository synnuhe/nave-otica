"""A cópia independente do banco (pg_dump, o mesmo do roteiro do PC) traz as fotos, as receitas e o histórico, e volta inteira num banco novo?
Dados FICTÍCIOS, só na réplica local. Uso: python3 testes/banco/teste_copia.py"""
import json, os, subprocess, sys, tempfile, time, glob
import psycopg2
RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); sys.path.insert(0, RAIZ + '/testes/volume'); from gera_os import gera, foto
import random
H = os.environ.get('PGHOST', '/var/run/postgresql'); A, B = 'nave_copia_a', 'nave_copia_b'; falhas = 0; BIN = sorted(glob.glob('/usr/lib/postgresql/*/bin'), key=lambda x: int(x.split('/')[-2]))[-1]
def ok(c, m):
    global falhas; print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
def con(bd): c = psycopg2.connect(dbname=bd, host=H, user='postgres'); c.autocommit = True; return c
def roda(*a): r = subprocess.run(a, capture_output=True, text=True); assert r.returncode == 0, r.stderr[-800:]
p = con('postgres').cursor()
for b in (A, B): p.execute('drop database if exists %s with (force)' % b)
p.execute('create database %s template nave_teste' % A); roda('psql', '-qX', '-U', 'postgres', '-h', H, '-d', A, '-v', 'ON_ERROR_STOP=1', '-f', RAIZ + '/supabase/propostas/PROPOSTA_20261231_os_sem_limite.sql')
k = con(A).cursor(); k.execute('truncate public.registros, public.registros_hist, public.estado, public.estado_hist, public.registros_fotos'); r = random.Random(1)
for o, d in gera(40, int(time.time() * 1000), 4, True):
    for i in range(3): d['i'] = i; k.execute("insert into public.registros(os,dados) values (%s,%s) on conflict (os) do update set dados=excluded.dados", (o, json.dumps(d)))
f = foto(r, 'rosto'); k.execute("insert into public.estado(chave,dados) values ('foto:x',%s)", (json.dumps({'u': f, 'os': 'OSX'}),)); k.execute("select column_name from information_schema.columns where table_name='reservas' and column_name='fotos'"); ok(bool(k.fetchone()), 'fotos das reservas ficam no mesmo banco')
def retrato(bd):
    k = con(bd).cursor(); k.execute("select (select md5(string_agg(md5(os||dados::text||versao||os_leve::text||os_aberta||os_fase),'' order by os)) from public.registros), (select md5(string_agg(md5(id||os||versao||public.os_hist_completa(id)::text),'' order by id)) from public.registros_hist), (select count(*)||md5(string_agg(md5(img),'' order by os,ref)) from public.registros_fotos), (select md5(string_agg(chave||dados::text,'' order by chave)) from public.estado), (select count(*) from public.registros), (select count(*) from public.registros_hist), (select count(*) from pg_trigger where not tgisinternal), (select count(*) from pg_policies where schemaname='public')"); return k.fetchone()
a = retrato(A); t = tempfile.mktemp(suffix='.dump'); roda(BIN + '/pg_dump', '-h', H, '-U', 'postgres', '-d', A, '-Fc', '-f', t); p.execute('create database %s' % B)
for fase in ('pre-data', 'data', 'post-data'): subprocess.run([BIN + '/pg_restore', '-h', H, '-U', 'postgres', '-d', B, '--section=' + fase, *(['--exit-on-error'] if fase != 'pre-data' else []), t], capture_output=True, text=True, check=fase != 'pre-data')
b = retrato(B); ok(a[0] == b[0] and a[4] == 40, 'as %d OS voltam idênticas, com as fotos e as receitas' % b[4]); ok(a[1] == b[1] and b[5] == 120, 'as %d linhas do histórico voltam, cada uma inteira com as fotos' % b[5]); ok(a[2] == b[2], 'guarda-fotos idêntico'); ok(a[3] == b[3], 'foto de venda em andamento volta'); ok(a[6:] == b[6:], 'gatilhos e regras de acesso voltam (%d e %d)' % b[6:])
k = con(B).cursor(); k.execute("select os, os_leve from public.registros where jsonb_array_length(dados->'fotos')>0 limit 1"); o, lv = k.fetchone(); k.execute('update public.registros set dados=%s where os=%s', (json.dumps(lv), o)); k.execute("select dados->'fotos'->>0 like 'data:image%%' from public.registros where os=%s", (o,)); ok(k.fetchone()[0], 'o banco restaurado continua funcionando: editar só com o código mantém a foto')
os.unlink(t)
for x in (A, B): p.execute('drop database if exists %s with (force)' % x)
print('TUDO CERTO' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
