#!/usr/bin/env python3
"""Guardian: testa a proposta de banco (sinal de vida) num Postgres DESCARTÁVEL criado na hora, com tabelas fictícias.
Confere cada estado, a porta pública, as permissões, a ausência de mudança nas tabelas da NAVE e o desfazer. Nunca conecta no Supabase."""
import glob, os, re, shutil, subprocess, sys, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); falhas = 0
BIN = sorted(glob.glob('/usr/lib/postgresql/*/bin'))
if not BIN: sys.exit('Postgres não instalado: o teste não pôde rodar (isso é reprovação, não aprovação)')
BIN = BIN[-1]; d = tempfile.mkdtemp(prefix='nave-pg-'); root = os.geteuid() == 0
def cmd(a, **k): return subprocess.run((['runuser', '-u', 'postgres', '--'] if root else []) + a, capture_output=True, text=True, cwd='/tmp', **k)
if root: shutil.chown(d, 'postgres')
def sql(q, papel=None):
    r = cmd([BIN + '/psql', '-h', d, '-U', 'postgres', '-d', 'postgres', '-XAtq', '-v', 'ON_ERROR_STOP=1'], input=('set role %s;\n' % papel if papel else '') + q)
    return r.returncode, r.stdout.strip(), r.stderr.strip()
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
FALSO = """create role anon; create role authenticated;
create schema cron; create table cron.job(jobid serial primary key, jobname text, schedule text, command text); create table cron.job_run_details(jobid int, end_time timestamptz);
create function cron.schedule(a text,b text,c text) returns bigint language sql as 'insert into cron.job(jobname,schedule,command) values (a,b,c) returning jobid';
create function cron.unschedule(i int) returns boolean language sql as 'delete from cron.job where jobid=i returning true';
create schema net; create table net.pedidos(url text); create function net.http_get(url text, timeout_milliseconds int default 2000) returns bigint language sql as 'insert into net.pedidos values (url); select 1::bigint';
create schema vault; create table vault.decrypted_secrets(name text, decrypted_secret text);
create table registros(os text, dados jsonb); create table estado(chave text); create table contadores(k text);
create table nave_perfis(quem text, ativo boolean); create table estacoes_impressao(impressora text primary key, visto_em timestamptz); create table nave_config(chave text primary key, valor jsonb);
create function pin_entrar(p text) returns text language sql as 'select p';
insert into nave_perfis values ('a',true); insert into registros values ('OSTESTE1','{"cliente":"FULANO DE TESTE"}');
grant usage on schema public to anon, authenticated;"""
DIGITAL = """select md5((select string_agg(c.relname::text||coalesce(c.relacl::text,'')||c.relrowsecurity::text,'|' order by c.relname::text) from pg_class c where relnamespace='public'::regnamespace)
 ||(select string_agg(p.oid::regprocedure::text||md5(p.prosrc)||coalesce(p.proacl::text,''),'|' order by p.oid::regprocedure::text) from pg_proc p where pronamespace='public'::regnamespace and proname<>'guardian_saude')
 ||(select coalesce(string_agg(tgname::text,'|'),'') from pg_trigger where not tgisinternal))||(select md5(string_agg(r::text,'')) from registros r)"""
try:
    r = cmd([BIN + '/initdb', '-D', d + '/dados', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C']); assert r.returncode == 0, r.stderr
    r = cmd([BIN + '/pg_ctl', '-D', d + '/dados', '-w', '-o', "-c listen_addresses='' -k " + d, '-l', d + '/log', 'start'], timeout=60); assert r.returncode == 0, r.stdout + r.stderr
    assert sql(FALSO)[0] == 0, sql('select 1')
    fonte = open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261223_guardian_sinal_de_vida.sql'), encoding='utf-8').read()
    desfaz = open(os.path.join(RAIZ, 'supabase/propostas/PROPOSTA_20261223_guardian_DESFAZER.sql'), encoding='utf-8').read()
    ok(len(re.findall(r'create extension', fonte)) == 2, 'só duas extensões são ligadas')
    proposta = re.sub(r'(?m)^create extension.*$', '', fonte); antes = sql(DIGITAL)[1]
    c, _, e = sql('begin;' + proposta + 'commit;'); ok(c == 0, 'a proposta aplica sem erro ' + e[:200]); ok(sql(DIGITAL)[1] == antes, 'tabelas, funções, permissões, gatilhos e dados da NAVE idênticos depois de aplicar')
    def est(quando): return dict(l.split('|')[:2] for l in sql("select componente,estado from guardian.avalia('%s')" % quando)[1].splitlines())
    x = est('2026-12-22 15:05-03'); ok(x == {'banco': 'SAUDAVEL', 'venda': 'SAUDAVEL', 'impressao': 'NAO MONITORADO', 'importacao_ss': 'NAO MONITORADO'}, 'sem sinal nenhum ainda: NÃO MONITORADO, nunca saudável %s' % x)
    sql("insert into estacoes_impressao values ('termica','2026-12-22 15:00-03'),('ficha','2026-12-22 15:00-03'); insert into nave_config values ('ss_painel','{\"em\":\"2026-12-22T15:00:00-03:00\"}')")
    x = est('2026-12-22 15:05-03'); ok(set(x.values()) == {'SAUDAVEL'}, 'terça 15h05 com sinais: tudo saudável')
    ok(est('2026-12-22 15:20-03')['impressao'] == 'INDISPONIVEL', 'impressora calada há 20 min no expediente: indisponível')
    ok(est('2026-12-22 17:40-03')['importacao_ss'] == 'INDISPONIVEL', 'cópia do SS parada há 2h40: indisponível')
    for q, n in (('2026-12-22 22:00-03', 'à noite'), ('2026-12-27 15:00-03', 'no domingo'), ('2026-12-25 15:00-03', 'no Natal')): ok(est(q)['impressao'] == est(q)['importacao_ss'] == 'FORA DO HORARIO', 'loja fechada %s não gera alarme' % n)
    saude = "select guardian_saude()::text||' '||coalesce(nullif(current_setting('response.status',true),''),'200')"
    s = lambda: sql(saude, 'anon')[1]
    ok(s() in ('{"nave" : "NORMAL"} 200', '{"nave" : "DEGRADADO"} 200'), 'porta pública responde uma palavra: ' + s())
    sql("update guardian.publico set em=now()-interval '20 minutes'"); ok(s() == '{"nave" : "DESATUALIZADO"} 503', 'Guardian parado há 20 min: DESATUALIZADO e 503, nunca NORMAL')
    sql('truncate guardian.publico'); ok(s() == '{"nave" : "DESATUALIZADO"} 503', 'Guardian que nunca rodou: DESATUALIZADO e 503')
    sql('update nave_perfis set ativo=false; select guardian.batida()'); ok(s() == '{"nave" : "CRITICO"} 503', 'ninguém consegue entrar com PIN: CRITICO e 503')
    sql('update nave_perfis set ativo=true; alter table registros rename to registros_x; select guardian.batida()'); ok(s() == '{"nave" : "CRITICO"} 503', 'tabela de vendas sumida: CRITICO e 503')
    sql('alter table registros_x rename to registros; select guardian.batida()'); ok(' 200' in s(), 'voltou: sai do crítico sozinho')
    sql("insert into vault.decrypted_secrets values ('guardian_ping_banco','https://hc-ping.com/teste'),('guardian_ping_venda','https://outro.exemplo/roubo'); truncate net.pedidos; select guardian.batida()")
    ok(sql('select string_agg(url,\',\') from net.pedidos')[1] == 'https://hc-ping.com/teste', 'só avisa endereço do Healthchecks; qualquer outro é ignorado')
    sql("update vault.decrypted_secrets set name='guardian_ping_venda' where name='guardian_ping_banco'; delete from vault.decrypted_secrets where decrypted_secret like '%roubo'; update nave_perfis set ativo=false; truncate net.pedidos; select guardian.batida()")
    ok(sql("select string_agg(url,',') from net.pedidos")[1] == 'https://hc-ping.com/teste/fail', 'componente indisponível manda /fail'); sql('update nave_perfis set ativo=true')
    for papel in ('anon', 'authenticated'):
        for q, n in (('select * from guardian.componentes', 'detalhe interno'), ('select * from guardian.dias_fechados', 'dias fechados'), ('select guardian.batida()', 'rodar a verificação'), ('select * from guardian.avalia()', 'ver a avaliação'), ("update guardian.publico set estado='NORMAL'", 'falsificar o estado'), ('select * from registros', 'ler vendas')):
            c, o, e = sql(q, papel); ok(c != 0 and 'permission denied' in e, '%s não pode: %s' % (papel, n))
    ok(sql("select prosecdef from pg_proc where proname in ('guardian_saude','batida','avalia')")[1].split() == ['f', 'f', 'f'], 'nenhuma função roda com poder emprestado (security definer)')
    ok(sql(DIGITAL)[1] == antes, 'depois de tudo, tabelas da NAVE seguem idênticas')
    c, _, e = sql(desfaz); ok(c == 0 and sql("select count(*) from pg_namespace where nspname='guardian'")[1] == '0' and sql('select count(*) from cron.job')[1] == '0' and sql(DIGITAL)[1] == antes, 'o desfazer remove tudo e não toca na NAVE ' + e[:200])
    c, _, e = sql('begin;' + proposta + 'commit;'); ok(c == 0, 'reaplica depois de desfazer ' + e[:200])
finally:
    cmd([BIN + '/pg_ctl', '-D', d + '/dados', '-m', 'immediate', 'stop']); shutil.rmtree(d, ignore_errors=True)
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
