"""Monta a réplica isolada (só estrutura, sem dados) a partir dos arquivos lidos do banco real."""
import re
T=open('tabelas.sql').read(); F=open('funcoes.sql').read()
# separa comandos de tabelas.sql
cmds=[]; cur=''
for line in T.split('\n'):
    cur+=line+'\n'
    if line.rstrip().endswith(';'): cmds.append(cur.strip()); cur=''
pre=[c for c in cmds if not c.startswith('create policy') and not c.startswith('create view')]
fk=[c for c in pre if ' FOREIGN KEY ' in c]; pre=[c for c in pre if c not in fk]
pol=[c for c in cmds if c.startswith('create policy')]; vw=[c for c in cmds if c.startswith('create view')]
funcs=re.findall(r"CREATE OR REPLACE FUNCTION.*?\$function\$\n;", F, re.S)
trig=[l for l in F.split('\n') if l.startswith('CREATE TRIGGER')]
acl=[l for l in F.split('\n') if l.startswith('-- acl ')]; tacl=[l for l in F.split('\n') if l.startswith('-- tacl ')]
seqs=sorted(set(re.findall(r"nextval\('([a-z_0-9]+)'", T)))
out=['set check_function_bodies=off;']+['create sequence if not exists public.%s;'%q for q in seqs]+funcs+pre+fk+vw+trig+pol
def grants(obj, kind, aclstr):
    s=['revoke all on %s %s from public, anon, authenticated, service_role;'%(kind,obj)]
    if aclstr=='(padrao)': aclstr='{=X/postgres}' if kind=='function' else '{}'
    for e in aclstr.strip('{}').split(','):
        if not e: continue
        who,priv=e.split('=')[0],e.split('=')[1].split('/')[0]
        who=who or 'public'
        if who=='postgres': continue
        if kind=='function' and 'X' in priv: s.append('grant execute on function %s to %s;'%(obj,who))
        if kind=='table':
            m={'a':'insert','r':'select','w':'update','d':'delete'}; p=[m[c] for c in priv if c in m]
            if p: s.append('grant %s on table %s to %s;'%(','.join(p),obj,who))
    return s
for l in acl:
    m=re.match(r'-- acl (\S+\(.*?\)) (.*)$',l); out+=grants('public.'+m.group(1),'function',m.group(2))
for l in tacl:
    m=re.match(r'-- tacl (\S+) (.*)$',l); out+=grants('public.'+m.group(1),'table',m.group(2))
out.append('grant usage, select on all sequences in schema public to anon, authenticated, service_role;')  # padrão do Supabase
open('replica.sql','w').write('\n'.join(out)+'\n')
print(len(pre),len(fk),len(vw),len(funcs),len(trig),len(pol),len(acl),len(tacl))
