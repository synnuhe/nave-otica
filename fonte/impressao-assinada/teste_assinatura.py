"""Testes da atualização assinada da impressora — chaves FICTÍCIAS criadas na hora numa pasta temporária (nada é guardado).
Rodar: python3 fonte/impressao-assinada/teste_assinatura.py"""
import os, sys, tempfile, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import assinar, verificador as V
falhas = 0
def ok(c, m):
    global falhas
    print(('ok   ' if c else 'FALHOU: ') + m); falhas += 0 if c else 1
T = tempfile.mkdtemp(prefix='nave-assina-')
assinar.gera_chave(os.path.join(T, 'k1')); assinar.gera_chave(os.path.join(T, 'k2'))
priv = open(os.path.join(T, 'k1', 'privada-TESTE.pem'), 'rb').read(); pub = open(os.path.join(T, 'k1', 'publica-TESTE.pem'), 'rb').read()
priv_outra = open(os.path.join(T, 'k2', 'privada-TESTE.pem'), 'rb').read()
s2, s3, s4 = b"$VERSAO = '2'\n" + b'x' * 3000, b"$VERSAO = '3'\n" + b'y' * 3000, b"$VERSAO = '4'\n" + b'z' * 3000
m2, g2 = assinar.assina(priv, 2, s2); m3, g3 = assinar.assina(priv, 3, s3); m4, g4 = assinar.assina(priv, 4, s4)
def pasta_v2():
    P = V.Pasta(tempfile.mkdtemp(dir=T), pub)
    P.grava_atomico('nave-impressoras.ps1', s2); P.grava_atomico('atual.json', m2); P.grava_atomico('atual.json.sig', g2.encode()); P.grava_estado({'maior_versao': 2, 'pendente': False, 'falhas': 0, 'ruins': []})
    return P
P = pasta_v2(); ok(P.qual_executar() == 'nave-impressoras.ps1', 'instalação v2 assinada: executa')
P.grava_atomico('nave-impressoras.ps1', s2.replace(b'xxxx', b'IEX!', 1)); ok(P.qual_executar() is None, 'script alterado no disco (1 byte): NÃO executa')
P = pasta_v2(); ok(P.atualiza(m3, g3, s3) == 'ok' and P.estado()['maior_versao'] == 3 and P.qual_executar(), 'atualização v3 assinada: instala e executa')
P = pasta_v2(); ok(P.atualiza(m3, g3, s3 + b'#') == 'tamanho' and P.le('nave-impressoras.ps1') == s2, 'script trocado no caminho (tamanho/sha256 não batem): recusa, nada é mexido')
P = pasta_v2(); mx = m3.replace(b'"versao":3', b'"versao":9'); ok(P.atualiza(mx, g3, s3) == 'assinatura', 'manifesto adulterado: assinatura não confere')
P = pasta_v2(); mo, go = assinar.assina(priv_outra, 5, s3); ok(P.atualiza(mo, go, s3) == 'assinatura', 'pacote assinado com OUTRA chave: recusa')
P = pasta_v2(); ok(P.atualiza(m3, '', s3) == 'assinatura', 'sem assinatura: recusa')
P = pasta_v2(); P.atualiza(m4, g4, s4); ok(P.atualiza(m3, g3, s3) == 'versao_antiga' and P.estado()['maior_versao'] == 4, 'downgrade para v3 (assinada, mas antiga): recusa')
P = pasta_v2(); ok(P.atualiza(m2, g2, s2) == 'versao_antiga', 'reenviar a mesma versão: recusa (replay)')
P = pasta_v2(); r = P.atualiza(m3, g3, s3, interromper_em='script')
ok(r == 'interrompido' and P.qual_executar() == 'nave-impressoras.ps1' and P.le('nave-impressoras.ps1') == s2 and 3 not in P.estado()['ruins'], 'queda de energia no meio da gravação do script: volta sozinho para a v2 assinada')
ok(P.atualiza(m3, g3, s3) == 'ok' and P.qual_executar(), 'depois da queda, a v3 é instalada de novo no próximo ciclo')
P = pasta_v2(); P.atualiza(m3, g3, s3, interromper_em='manifesto'); ok(P.qual_executar() and P.le('nave-impressoras.ps1') == s2, 'queda entre o script e o manifesto: volta para a v2')
P = pasta_v2(); P.atualiza(m3, g3, s3); [P.resultado_execucao(10) for _ in range(3)]
ok(P.le('nave-impressoras.ps1') == s2 and P.estado()['ruins'] == [3] and P.qual_executar(), 'versão nova que cai 3× em menos de 2 min: volta para a anterior e não tenta de novo')
ok(P.atualiza(m3, g3, s3) in ('versao_antiga', 'versao_ruim'), 'a versão ruim não é reinstalada')
P = pasta_v2(); P.atualiza(m3, g3, s3); ok(P.resultado_execucao(400) == 'confirmada' and not P.estado()['pendente'], 'versão nova com 5 min no ar: confirmada')
P = pasta_v2(); P.grava_atomico('atual.json', m3); ok(P.qual_executar() is None, 'manifesto de outra versão com script antigo (sem atualização em andamento): NÃO executa')
ok(assinar.xml_publica(pub).startswith('<RSAKeyValue><Modulus>'), 'gera a chave pública no formato do .NET para o iniciador .ps1')
ok(not any(f.endswith('.pem') for f in os.listdir(os.path.dirname(os.path.abspath(__file__)))), 'nenhuma chave guardada na pasta do repositório')

# --- revisão final ---
P = pasta_v2(); P.atualiza(m3, g3, s3); P.resultado_execucao(400)
P.grava_atomico('nave-impressoras.ps1', b'# programa antigo sobrescreveu\n' + s2)   # o programa v2 antigo (que se atualiza sozinho) sobrescreveu o arquivo
ok(P.qual_executar() == 'nave-impressoras.ps1' and P.le('nave-impressoras.ps1') == s2, 'programa estragado SEM atualização pendente: usa a anterior assinada (loja não fica sem impressão)')
P = pasta_v2(); [os.remove(P.p(n)) for n in ('nave-impressoras.ps1',)]
ok(P.qual_executar() is None and P.atualiza(m2, g2, s2) == 'ok' and P.qual_executar(), 'nada válido no disco: reinstala a mesma versão assinada do site (reparo)')
P = pasta_v2(); P.atualiza(m3, g3, s3); e = P.estado(); e['maior_versao'] = 2; P.grava_estado(e)   # caiu entre gravar o manifesto e o estado
ok(P.atualiza(m3, g3, s3) == 'versao_antiga' and P.le('nave-impressoras.anterior.ps1') == s2, 'queda entre manifesto e estado: não reinstala a v3 e a anterior (v2) continua guardada')
mb, gb = (lambda m: (m, __import__('base64').b64encode(__import__('cryptography.hazmat.primitives.serialization', fromlist=['x']).load_pem_private_key(priv, None).sign(m, __import__('cryptography.hazmat.primitives.asymmetric.padding', fromlist=['x']).PKCS1v15(), __import__('cryptography.hazmat.primitives.hashes', fromlist=['x']).SHA256())).decode()))(json.dumps({'programa': 'nave-impressoras', 'versao': True, 'sha256': '', 'tamanho': 0}).encode())
P = pasta_v2(); ok(P.atualiza(mb, gb, b'') == 'manifesto', 'manifesto com versao=true (assinado) é recusado, igual ao .ps1')

print('\nTODOS OS TESTES OK' if not falhas else '\n%d FALHA(S)' % falhas); sys.exit(1 if falhas else 0)
