"""Homologação PELA INTERNET (API real do Supabase: PostgREST, Auth e Edge Functions) — SOMENTE na branch de teste.
Não chama serviço externo: nas funções de IA só testa CORS e recusas; na nota fiscal só a ação "status" (não fala com a Focus).
Uso: NAVE_HOMOLOG_REF=<ref> NAVE_HOMOLOG_CHAVE=<chave publicável> NAVE_HOMOLOG_SENHA_ARQ=<arquivo com a senha de teste> \
     python3 testes/homolog/teste_http.py <fase>      (fase: rótulo livre, ex.: funcoes_antigas / funcoes_novas)
A senha de teste fica num arquivo fora do repositório e nunca é impressa."""
import os, sys, json, time, uuid, urllib.request, urllib.error
PROD = 'ypysfxtfwxjsnwfktivj'
REF = os.environ.get('NAVE_HOMOLOG_REF', ''); CHAVE = os.environ.get('NAVE_HOMOLOG_CHAVE', '')
if not REF or REF == PROD or len(REF) != 20: sys.exit('PARADO: ambiente de teste não declarado ou igual ao projeto real')
SENHA = open(os.environ['NAVE_HOMOLOG_SENHA_ARQ']).read().strip()
BASE = f'https://{REF}.supabase.co'; ORIGEM = 'https://app.navelitz.com.br'; FASE = sys.argv[1] if len(sys.argv) > 1 else 'teste'
res = []
def ok(c, m): res.append((bool(c), m)); print(('ok   ' if c else 'FALHOU: ') + m)

def req(metodo, caminho, corpo=None, cab=None, token=None):
    h = {'apikey': CHAVE, 'Content-Type': 'application/json', 'Origin': ORIGEM}
    if token: h['Authorization'] = 'Bearer ' + token
    h.update(cab or {})
    r = urllib.request.Request(BASE + caminho, data=None if corpo is None else json.dumps(corpo).encode(), method=metodo, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=30) as x:
            t = x.read().decode(); return x.status, (json.loads(t) if t.strip() else None), dict(x.headers)
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        try: j = json.loads(t)
        except Exception: j = t
        return e.code, j, dict(e.headers)

def preflight(caminho, cabs='authorization,apikey,content-type,x-nave-sessao,x-nave-aparelho'):
    r = urllib.request.Request(BASE + caminho, method='OPTIONS', headers={'Origin': ORIGEM, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': cabs})
    try:
        with urllib.request.urlopen(r, timeout=30) as x: return x.status, {k.lower(): v for k, v in x.headers.items()}
    except urllib.error.HTTPError as e: return e.code, {k.lower(): v for k, v in e.headers.items()}

# login da conta fictícia da loja (Auth real)
st, j, _ = req('POST', '/auth/v1/token?grant_type=password', {'email': 'loja@teste.invalid', 'password': SENHA})
ok(st == 200 and j and j.get('access_token'), f'[{FASE}] login da conta fictícia da loja pelo Auth real (HTTP {st})')
TK = (j or {}).get('access_token', '')
novo = req('POST', '/rest/v1/rpc/pin_entrar', {'p_pin': '0000', 'p_quem': None, 'p_aparelho': 'ap-http-sonda'}, token=TK)[0] != 404
print(f'   banco {"NOVO (com sessões)" if novo else "ANTIGO (sem sessões)"}')

# CORS (pré-checagem do navegador) com os cabeçalhos personalizados
for cam in ('/rest/v1/rpc/tem_acesso', '/rest/v1/registros'):
    s, h = preflight(cam); ah = h.get('access-control-allow-headers', '').lower()
    ok(s in (200, 204) and ('x-nave-sessao' in ah or ah == '*'), f'[{FASE}] CORS PostgREST {cam}: HTTP {s}, cabeçalhos x-nave-* aceitos')
for fn in ('nfe', 'ia-chat', 'ia-voz', 'ia-gestao', 'ia-receita'):
    s, h = preflight('/functions/v1/' + fn); ah = h.get('access-control-allow-headers', '').lower()
    ok(s in (200, 204) and 'x-nave-sessao' in ah and 'x-nave-aparelho' in ah, f'[{FASE}] CORS Edge Function {fn}: HTTP {s}, x-nave-* {"aceitos" if "x-nave-sessao" in ah else "NÃO listados"}')

def entra(pin, quem=None, ap=None):
    s, j, _ = req('POST', '/rest/v1/rpc/pin_entrar', {'p_pin': pin, 'p_quem': quem, 'p_aparelho': ap}, token=TK); return s, j
def cab(tok, ap): return {'x-nave-sessao': tok, 'x-nave-aparelho': ap}

if novo:
    s, jj = entra('1470', None, 'ap-http-1'); tj = (jj or {}).get('token', '')
    ok(s == 200 and jj.get('quem') == 'juliana', f'[{FASE}] PIN pela API: sessão criada para a funcionária (HTTP {s})')
    s, q, _ = req('POST', '/rest/v1/rpc/sessao_quem', {}, cab(tj, 'ap-http-1'), TK)
    ok(q == 'juliana', f'[{FASE}] cabeçalhos x-nave-* passam pelo PostgREST e chegam ao banco (sessao_quem = {q})')
    s, q, _ = req('POST', '/rest/v1/rpc/sessao_quem', {}, cab(tj, 'ap-copiado'), TK)
    ok(q is None, f'[{FASE}] token com outro id de aparelho não vale pela API')
    s, jj = entra('1470', None, 'ap-http-2'); tj2 = (jj or {}).get('token', '')
    s, g = entra('2580', 'pai', 'ap-http-ger'); tg = (g or {}).get('token', '')
    s, _, _ = req('POST', '/rest/v1/rpc/ges_fin', {'p_mes': '2026-12'}, cab(tj, 'ap-http-1'), TK)
    ok(s == 403, f'[{FASE}] financeiro com sessão de funcionária → HTTP {s} (esperado 403)')
    s, _, _ = req('POST', '/rest/v1/rpc/ges_fin', {'p_mes': '2026-12'}, cab(tg, 'ap-http-ger'), TK)
    ok(s == 200, f'[{FASE}] financeiro com sessão de gerência → HTTP {s}')
    s, est, _ = req('POST', '/rest/v1/rpc/ges_estoque', {}, cab(tj, 'ap-http-1'), TK)
    ok(s == 200, f'[{FASE}] estoque com custo para funcionária → HTTP {s} (decisão comercial)')
    s, b, _ = req('GET', '/rest/v1/pessoas_pin?select=id,sal,hash', None, None, TK)
    ok(s in (401, 403), f'[{FASE}] resumos dos PINs pela API → HTTP {s} (negado)')
    # gravação de OS e 409 real
    os_ = 'OSHT' + uuid.uuid4().hex[:6].upper()
    up = {'Prefer': 'resolution=merge-duplicates,return=representation'}
    s, r, _ = req('POST', '/rest/v1/registros?on_conflict=os', [{'os': os_, 'dados': {'os': os_, 'v': 'A', 'total': 250.5}, 'atualizado_por': 'juliana', 'versao_base': 0}], {**cab(tj, 'ap-http-1'), **up}, TK)
    ok(s in (200, 201) and r and r[0].get('versao') == 1 and r[0].get('por_verificado') is True, f'[{FASE}] OS nova gravada pela API (HTTP {s}, versão 1, autoria verificada)')
    s, r, _ = req('POST', '/rest/v1/registros?on_conflict=os', [{'os': os_, 'dados': {'os': os_, 'v': 'B', 'total': 250.5}, 'atualizado_por': 'juliana', 'versao_base': 1}], {**cab(tj, 'ap-http-1'), **up}, TK)
    ok(s in (200, 201) and r and r[0].get('versao') == 2, f'[{FASE}] edição com a versão certa (HTTP {s}, versão 2)')
    s, r, _ = req('POST', '/rest/v1/registros?on_conflict=os', [{'os': os_, 'dados': {'os': os_, 'v': 'C', 'total': 999}, 'atualizado_por': 'juliana', 'versao_base': 1}], {**cab(tj2, 'ap-http-2'), **up}, TK)
    ok(s == 409 and isinstance(r, dict) and r.get('code') == 'PT409', f'[{FASE}] edição com versão velha → **HTTP {s}** código {isinstance(r, dict) and r.get("code")} (esperado 409 PT409)')
    s, r, _ = req('GET', f'/rest/v1/registros?os=eq.{os_}&select=versao,dados', None, None, TK)
    ok(s == 200 and r and r[0]['dados'].get('v') == 'B' and r[0]['versao'] == 2, f'[{FASE}] depois do 409 a OS ficou com a edição válida (persistida, versão 2)')
    s, h, _ = req('GET', f'/rest/v1/registros_hist?os=eq.{os_}&select=versao', None, None, TK)
    ok(s == 200 and len(h or []) >= 1, f'[{FASE}] histórico da OS gravado ({len(h or [])} registro(s))')
    # Edge Functions com sessão (sem serviço externo)
    s, n, _ = req('POST', '/functions/v1/nfe', {'acao': 'status', 'os': os_, 'quem': 'glaucia'}, cab(tj, 'ap-http-1'), TK)
    ok(s == 200 and isinstance(n, dict) and n.get('ativo') is False and n.get('ambiente') == 'homologacao', f'[{FASE}] nfe "status" pela Edge Function: HTTP {s}, emissão desligada, ambiente homologação')
    s, c, _ = req('POST', '/functions/v1/ia-chat', {'quem': 'glaucia', 'mensagens': [{'role': 'user', 'content': 'teste'}]}, cab(tj, 'ap-http-1'), TK)
    ok(s in (403, 503), f'[{FASE}] ia-chat em nome de OUTRA pessoa com sessão da Juliana: HTTP {s} {isinstance(c, dict) and c.get("erro")} (não chama a IA)')
    s, c, _ = req('POST', '/functions/v1/ia-gestao', {'dia': '2026-12-21'}, cab(tj, 'ap-http-1'), TK)
    ok(s in (401, 403, 503), f'[{FASE}] ia-gestao com sessão de funcionária: HTTP {s} {isinstance(c, dict) and c.get("erro")}')
    # sair
    req('POST', '/rest/v1/rpc/pin_sair', {}, cab(tj, 'ap-http-1'), TK)
    s, q, _ = req('POST', '/rest/v1/rpc/sessao_quem', {}, cab(tj, 'ap-http-1'), TK); s2, q2, _ = req('POST', '/rest/v1/rpc/sessao_quem', {}, cab(tj2, 'ap-http-2'), TK)
    ok(q is None and q2 == 'juliana', f'[{FASE}] troca de funcionária: sair encerra só aquele aparelho (outro aparelho continua)')
else:
    s, b, _ = req('GET', '/rest/v1/pessoas_pin?select=id,sal,hash', None, None, TK)
    ok(s == 200 and len(b or []) >= 1, f'[{FASE}] banco antigo: app antigo lê a lista de PINs (HTTP {s})')
    s, n, _ = req('POST', '/functions/v1/nfe', {'acao': 'status', 'os': 'OSHM0001', 'quem': 'juliana'}, None, TK)
    ok(s == 200 and isinstance(n, dict) and n.get('ativo') is False, f'[{FASE}] nfe "status" com banco antigo: HTTP {s}')
    # funções novas com o banco antigo (intervalo entre publicar as funções e aplicar a migração): sem a função sessao_quem/eh_gerencia
    # elas seguem como antes (não recusam por falta de sessão). Sem chave de IA na branch → param em "sem_chave", sem chamar serviço externo.
    for fn, corpo in (('ia-chat', {'quem': 'glaucia', 'mensagens': [{'role': 'user', 'content': 'teste'}]}),
                      ('ia-gestao', {'dia': '2026-12-21'}), ('ia-voz', {'acao': 'falar', 'texto': 'teste'})):
        s, c, _ = req('POST', '/functions/v1/' + fn, corpo, {'x-nave-aparelho': 'ap-http-antigo'}, TK)
        txt = json.dumps(c, ensure_ascii=False) if not isinstance(c, str) else c
        ok(s != 500 and 'so_gerencia' not in txt and 'gerencia_sem_sessao' not in txt and 'sem_sessao' not in txt,
           f'[{FASE}] {fn} com banco antigo segue como antes (HTTP {s}: {txt[:60]})')
    s, n, _ = req('POST', '/functions/v1/nfe', {'acao': 'status', 'os': 'OSHM0001', 'quem': 'juliana'}, {'x-nave-aparelho': 'ap-http-antigo'}, TK)
    ok(s == 200 and isinstance(n, dict) and n.get('ativo') is False, f'[{FASE}] nfe com cabeçalho de aparelho e banco antigo: HTTP {s}')
    s, b, _ = req('POST', '/rest/v1/registros?on_conflict=os', {'os': 'OSHI0001', 'dados': {'os': 'OSHI0001', 'total': 10}, 'atualizado_por': 'juliana'},
                  {'Prefer': 'resolution=merge-duplicates,return=minimal'}, TK)
    ok(s in (200, 201, 204), f'[{FASE}] gravação de OS como o app novo faz no banco antigo (sem versao_base): HTTP {s}')
print(f'\n[{FASE}] {sum(1 for c, _ in res if c)}/{len(res)} ok')
json.dump(res, open(f'/home/claude/homolog/http_{FASE}.json', 'w'), ensure_ascii=False)
sys.exit(0 if all(c for c, _ in res) else 1)
