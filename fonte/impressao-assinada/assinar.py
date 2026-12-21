"""Assina uma versão do programa da impressora (roda no computador do Synnuhê, NUNCA no servidor e nunca com a chave no repositório).
  python3 assinar.py --chave /caminho/privada.pem --versao 3 ../publico/nave-impressoras.ps1 SAIDA/
  python3 assinar.py --gerar-chave-teste PASTA     (só para TESTE: cria um par de chaves fictício)
  python3 assinar.py --chave-publica-xml publica.pem   (gera o texto <RSAKeyValue> para colar no iniciador .ps1)
Saída: SAIDA/nave-impressoras.ps1, SAIDA/atual.json, SAIDA/atual.json.sig (publicar os três juntos)."""
import sys, os, json, hashlib, base64, datetime, argparse
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

def gera_chave(pasta):
    os.makedirs(pasta, exist_ok=True); k = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    open(os.path.join(pasta, 'privada-TESTE.pem'), 'wb').write(k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    open(os.path.join(pasta, 'publica-TESTE.pem'), 'wb').write(k.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo))

def assina(priv_pem, versao, script_bytes, publicado_em=None):
    k = serialization.load_pem_private_key(priv_pem, password=None)
    m = json.dumps({'programa': 'nave-impressoras', 'versao': int(versao), 'sha256': hashlib.sha256(script_bytes).hexdigest(), 'tamanho': len(script_bytes),
                    'publicado_em': publicado_em or datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')}, separators=(',', ':')).encode()
    return m, base64.b64encode(k.sign(m, padding.PKCS1v15(), hashes.SHA256())).decode()

def xml_publica(pub_pem):
    n = serialization.load_pem_public_key(pub_pem).public_numbers(); b = lambda x: base64.b64encode(x.to_bytes((x.bit_length() + 7) // 8, 'big')).decode()
    return '<RSAKeyValue><Modulus>%s</Modulus><Exponent>%s</Exponent></RSAKeyValue>' % (b(n.n), b(n.e))

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('--gerar-chave-teste'); a.add_argument('--chave'); a.add_argument('--versao', type=int); a.add_argument('--chave-publica-xml')
    a.add_argument('script', nargs='?'); a.add_argument('saida', nargs='?'); o = a.parse_args()
    if o.gerar_chave_teste: gera_chave(o.gerar_chave_teste); print('chaves de TESTE criadas em', o.gerar_chave_teste); sys.exit()
    if o.chave_publica_xml: print(xml_publica(open(o.chave_publica_xml, 'rb').read())); sys.exit()
    s = open(o.script, 'rb').read(); m, sig = assina(open(o.chave, 'rb').read(), o.versao, s); os.makedirs(o.saida, exist_ok=True)
    open(os.path.join(o.saida, 'nave-impressoras.ps1'), 'wb').write(s); open(os.path.join(o.saida, 'atual.json'), 'wb').write(m); open(os.path.join(o.saida, 'atual.json.sig'), 'w').write(sig)
    print('assinado: versão', o.versao, hashlib.sha256(s).hexdigest())
