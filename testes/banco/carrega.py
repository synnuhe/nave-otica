"""Carrega replica.sql no banco isolado, repetindo os comandos que dependem de outros até tudo entrar."""
import psycopg2, re, sys
sql=open('replica.sql').read()
cmds=[c for c in re.split(r';\n(?=(?:create |CREATE |alter |revoke |grant |set ))', sql) if c.strip()]
cx=psycopg2.connect(dbname='nave_teste', user='postgres', host='/var/run/postgresql'); cx.autocommit=True; cur=cx.cursor()
cur.execute('set check_function_bodies=off')
pend=cmds
for rodada in range(8):
    falhou=[]
    for c in pend:
        try: cur.execute(c)
        except Exception as e: falhou.append((c,str(e).split('\n')[0]))
    if not falhou: break
    if len(falhou)==len(pend): break
    pend=[c for c,_ in falhou]
for c,e in (falhou if falhou else []): print('FALHOU:', e, '|', c[:120].replace('\n',' '))
print('comandos', len(cmds), 'falharam', len(falhou) if falhou else 0)
