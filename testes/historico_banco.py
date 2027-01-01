"""BD-024 (29/12/2026): uma gravação + uma alteração = 2 linhas no histórico, não 3.
Cria um Postgres descartável (nunca conecta no Supabase) com tabelas mínimas e fictícias, só com o que os gatilhos usam, e grava como o app grava:
upsert com INSERT … ON CONFLICT DO UPDATE, pelo papel da loja, sem permissão de escrever no histórico.
Ordem: estado antigo (tem de mostrar o defeito) → proposta → desfazer (estrutura idêntica) → proposta de novo.
Sem Postgres na máquina o teste REPROVA: não pode virar "não executado" em silêncio.
Rodar: python3 testes/historico_banco.py"""
import glob, json, os, re, shutil, subprocess, sys, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = os.path.join(RAIZ, 'supabase', 'propostas')
le = lambda n: open(os.path.join(P, n), encoding='utf-8').read()
NOVO, VOLTA = le('PROPOSTA_20261231_os_sem_limite.sql'), le('PROPOSTA_20261231_os_sem_limite_DESFAZER.sql')  # 01/01/2027: pull requests 16 e 20 numa migração só
VERSAO = re.search(r"create or replace function public\.tg_registros_versao\(\).*?for each row execute function public\.tg_registros_versao\(\);", le('PROPOSTA_20261221_seguranca_sessoes.sql'), re.S).group(0)
falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m, flush=True); falhas += 0 if c else 1
bins = sorted(glob.glob('/usr/lib/postgresql/*/bin'), key=lambda x: int(x.split('/')[-2])) or [os.path.dirname(shutil.which('initdb') or '')]
B = bins[-1]
if not os.path.exists(os.path.join(B, 'initdb')): print('FALHOU: esta máquina não tem Postgres para o teste do histórico'); sys.exit(1)
T = tempfile.mkdtemp(prefix='nave-hist-'); como = []
if os.getuid() == 0: shutil.chown(T, 'postgres'); como = ['runuser', '-u', 'postgres', '--']
def cmd(*a): r = subprocess.run([*como, *a], capture_output=True, text=True, cwd='/'); assert r.returncode == 0, r.stderr + r.stdout; return r.stdout
def sql(q, erro=False):
    r = subprocess.run([*como, os.path.join(B, 'psql'), '-h', T, '-U', 'postgres', '-d', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'], input=q, capture_output=True, text=True, cwd='/')
    if erro: return r.returncode, r.stderr
    assert r.returncode == 0, r.stderr; return r.stdout.strip()
LOJA = "set role authenticated;"
def os_(num, d, base=None, extra=''):   # o mesmo comando que a API monta para o app
    return LOJA + f"""insert into public.registros(os,dados,atualizado_por,aparelho,versao_base) values ('{num}','{json.dumps(d)}','Pessoa Ficticia','ap-teste',{'null' if base is None else base})
      on conflict (os) do update set os=excluded.os,dados=excluded.dados,atualizado_por=excluded.atualizado_por,aparelho=excluded.aparelho,versao_base=excluded.versao_base returning versao;"""
def est(ch, d): return LOJA + f"insert into public.estado(chave,dados,atualizado_por) values ('{ch}','{json.dumps(d)}','Pessoa Ficticia') on conflict (chave) do update set chave=excluded.chave,dados=excluded.dados,atualizado_por=excluded.atualizado_por;"
hist = lambda n: sql(f"select string_agg(operacao||' v'||versao, ', ' order by id) from public.registros_hist where os='{n}'")
nest = lambda c: sql(f"select string_agg(dados->>'x', ',' order by id) from public.estado_hist where chave='{c}'")
digital = lambda: sql("""select string_agg(d, E'\\n' order by d) from (select pg_get_triggerdef(oid)||tgenabled::text d from pg_trigger where not tgisinternal
  union all select pg_get_functiondef(oid)||coalesce(proacl::text,'-')||proowner::regrole from pg_proc where pronamespace='public'::regnamespace and proname not in ('_os_repoe','os_hist_completa')) z""")
def confere(r, f):
    """r = rodada; todos os caminhos de gravação com a proposta aplicada"""
    n, c = f'OSTE{r}01', f'teste:{r}'
    v1 = sql(os_(n, {'x': 1}, 0)); v2 = sql(os_(n, {'x': 2}, 1))
    ok(hist(n) == 'INSERT v1, UPDATE v2', f'{f}: OS, 1 gravação + 1 alteração = 2 linhas ({hist(n)})'); ok((v1, v2) == ('1', '2'), f'{f}: o app recebe a versão nova na resposta ({v1}, {v2})')
    ok(sql(f"select versao||' '||(dados->>'x')||' '||(versao_base is null) from public.registros where os='{n}'") == '2 2 true', f'{f}: a OS ficou na versão 2, com os dados novos')
    cod, e = sql(os_(n, {'x': 'velha'}, 1), erro=True); ok(cod != 0 and 'PT409' in e and 'conflito_versao' in e, f'{f}: edição velha continua barrada (409, conflito_versao)')
    cod, e = sql(os_(n, {'x': 'nova'}, 0), erro=True); ok(cod != 0 and 'PT409' in e, f'{f}: OS "nova" com número que já existe continua barrada')
    ok(hist(n) == 'INSERT v1, UPDATE v2' and sql(f"select dados->>'x' from public.registros where os='{n}'") == '2', f'{f}: o que foi barrado não muda a OS nem deixa linha no histórico')
    v3 = sql(os_(n, {'x': 3})); ok(v3 == '3' and hist(n).endswith('UPDATE v2, UPDATE v3'), f'{f}: gravação sem versão (Gestão, rotinas) segue valendo, com 1 linha')
    sql(f"update public.registros set dados='{{\"x\":4}}', versao=99 where os='{n}'"); ok(hist(n).endswith('UPDATE v3, UPDATE v4'), f'{f}: UPDATE direto sobe uma versão e ignora número forçado')
    ok(sql(f"select (r.dados=h.dados and r.versao=h.versao and r.atualizado_em=h.em) from public.registros r join public.registros_hist h on h.os=r.os where r.os='{n}' order by h.id desc limit 1") == 't', f'{f}: a última linha do histórico é igual à OS gravada')
    ok(sql(f"insert into public.registros(os,dados) values ('{n}','{{}}') on conflict do nothing; select count(*) from public.registros_hist where os='{n}'") == '4', f'{f}: gravação ignorada (do nothing) não deixa linha')
    sql(f"delete from public.registros where os='{n}'"); ok(hist(n).endswith('UPDATE v4, DELETE v4') and sql(f"select count(*) from public.registros where os='{n}'") == '0', f'{f}: DELETE apaga a OS e continua registrado')
    sql(est(c, {'x': 1})); sql(f"update public.estado set atualizado_em='2000-01-01' where chave='{c}'"); ok(sql(f"select atualizado_em > now() - interval '1 minute' from public.estado where chave='{c}'") == 't', f'{f}: estado sempre leva a hora do servidor')
    sql(f"delete from public.estado where chave='{c}'; delete from public.estado_hist where chave='{c}'")
    sql(est(c, {'x': 1})); sql(est(c, {'x': 2})); ok(nest(c) == '1,2', f'{f}: estado, 1 gravação + 1 alteração = 2 linhas ({nest(c)})')
    sql(f"delete from public.estado where chave='{c}'"); ok(nest(c) == '1,2,2' and sql(f"select count(*) from public.estado where chave='{c}'") == '0', f'{f}: DELETE do estado continua registrado')
    # fotos: uma vez só no histórico, e cada gravação pode ser vista inteira
    F1, F2 = ['data:image/jpeg;base64,' + x * 3000 for x in ('Ab1/', 'Cd2+')]; m = f'OSTE{r}02'; img = lambda x: sql(f"select count(*)||' '||count(distinct ref) from public.registros_fotos where os='{x}'"); inteira = lambda k: json.loads(sql(f"select public.os_hist_completa(id) from public.registros_hist where os='{m}' order by id offset {k} limit 1"))
    sql(est(f'foto:{r}', {'u': F1, 'os': m})); ds = [{'x': 1, 'fotos': [F1]}, {'x': 2, 'fotos': [F1, F2], 'recFotos': [F1]}, {'x': 3, 'fotos': [F2]}, {'x': 4, 'fotos': [F2], 'fichas': [{'st': 1}]}]
    for i, d in enumerate(ds): sql(os_(m, d, i))
    sql(f"delete from public.registros where os='{m}'"); ok(img(m) == '2 2', f'{f}: 2 fotos em 5 gravações e na venda aberta: cada uma guardada uma vez ({img(m)})')
    ok([inteira(k) for k in range(5)] == ds + [ds[3]], f'{f}: cada linha do histórico devolve a OS inteira, com as fotos daquele momento'); ok(sql(f"select max(length(dados::text)) < 400 from public.registros_hist where os='{m}'") == 't' and sql(f"select length(dados::text) < 400 from public.estado_hist where chave='foto:{r}'") == 't', f'{f}: as linhas do histórico não carregam foto')
    lv = json.loads(sql(f"select dados from public.registros_hist where os='{m}' order by id limit 1")); sql(os_(m, lv)); ok(json.loads(sql(f"select dados from public.registros where os='{m}'")) == ds[0], f'{f}: OS apagada e gravada de novo só com o código: a foto volta do guarda-fotos')
    cod, e = sql(LOJA + f"delete from public.registros_fotos where os='{m}'", erro=True); ok(cod != 0 and '42501' in e, f'{f}: a loja não apaga nem troca foto guardada')
    sql(f"delete from public.registros where os='{m}'; delete from public.estado where chave='foto:{r}'")
    cod, e = sql(LOJA + "insert into public.registros_hist(os,operacao) values ('OSTEX','INSERT')", erro=True); ok(cod != 0 and '42501' in e, f'{f}: a loja continua sem poder escrever direto no histórico')
try:
    cmd(os.path.join(B, 'initdb'), '-D', T + '/d', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8')
    cmd(os.path.join(B, 'pg_ctl'), '-D', T + '/d', '-w', '-o', f"-c listen_addresses='' -k {T}", '-l', T + '/log', 'start')
    sql("""create role anon nologin; create role authenticated nologin; create role service_role nologin;
      create table public.registros(os text primary key, dados jsonb not null, versao int not null default 1, atualizado_em timestamptz not null default now(), atualizado_por text, aparelho text, por_verificado boolean not null default false, versao_base int);
      create table public.registros_hist(id bigint generated always as identity primary key, os text not null, dados jsonb, versao int, operacao text not null, em timestamptz not null default now(), por text, aparelho text);
      create table public.estado(chave text primary key, dados jsonb not null, atualizado_em timestamptz not null default now(), atualizado_por text);
      create table public.estado_hist(id bigint generated always as identity primary key, chave text not null, dados jsonb, em timestamptz not null default now(), por text);
      grant select, insert, update on public.registros, public.estado to authenticated;
      create function public._quem_validado() returns text language sql as 'select null::text'; create function public._func_id(text) returns text language sql as 'select null::text'; create function public.tem_acesso() returns boolean language sql as 'select true';
      create table public.notas_fiscais(os text, status text, numero int, ambiente text, criado_em timestamptz); create function public._caixa_acum() returns numeric language sql security definer as 'select 0::numeric';""")
    sql(VERSAO); sql(VOLTA); antes = digital()
    sql(os_('OSTE001', {'x': 1}, 0)); sql(os_('OSTE001', {'x': 2}, 1)); sql(est('teste:0', {'x': 1})); sql(est('teste:0', {'x': 2})); velhas = lambda: sql("select md5(string_agg(h::text,'|' order by id)) from public.registros_hist h where os='OSTE001'")
    ok(hist('OSTE001') == 'INSERT v1, INSERT v1, UPDATE v2' and nest('teste:0') == '1,2,2', f"antes: o teste enxerga o defeito (OS: {hist('OSTE001')}; estado: {nest('teste:0')})"); v = velhas()
    sql(NOVO); depois = digital(); ok(depois != antes, 'proposta aplicada'); confere(1, 'aplicada')
    ok(velhas() == v, 'as linhas antigas do histórico não foram tocadas')
    cod, e = sql(NOVO, erro=True); ok(cod != 0 and digital() == depois, 'aplicar duas vezes: a segunda é recusada inteira, sem mudar nada')
    sql(VOLTA); ok(digital() == antes, 'desfazer: gatilhos, funções e permissões idênticos aos de antes'); ok(velhas() == v, 'desfazer não mexe no histórico'); ok(sql("select count(*) from public.registros_fotos") == '2' and len(json.loads(sql("select public.os_hist_completa(id) from public.registros_hist where os='OSTE102' order by id limit 1"))['fotos'][0]) > 9000, 'depois de desfazer, as fotos do histórico continuam guardadas e legíveis')
    sql(NOVO); ok(digital() == depois, 'reaplicada: estrutura igual à da primeira vez'); confere(2, 'reaplicada')
finally:
    subprocess.run([*como, os.path.join(B, 'pg_ctl'), '-D', T + '/d', '-m', 'immediate', 'stop'], capture_output=True, cwd='/'); shutil.rmtree(T, ignore_errors=True)
print('TUDO OK' if not falhas else '%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
