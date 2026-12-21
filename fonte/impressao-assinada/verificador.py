"""Referência (Python) das MESMAS regras do iniciador inicia-nave-impressoras.ps1. Os testes rodam sobre esta referência;
o .ps1 precisa ser testado num Windows na homologação (este ambiente não tem PowerShell).

Arquivos na pasta do PC da loja (%LOCALAPPDATA%/NaveImpressoras):
  nave-impressoras.ps1 + atual.json + atual.json.sig        → versão em uso (manifesto assinado)
  nave-impressoras.anterior.ps1 + anterior.json + .sig        → versão anterior (para voltar se a nova falhar)
  estado.json  {"maior_versao": int, "pendente": bool, "falhas": int, "ruins": [int]}
Manifesto: {"programa": "nave-impressoras", "versao": int, "sha256": hex, "tamanho": int, "publicado_em": iso}
Assinatura: RSA PKCS#1 v1.5 + SHA-256 sobre os bytes exatos do manifesto (compatível com o .NET Framework do Windows PowerShell 5.1).
"""
import hashlib, json, os, base64
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

PROGRAMA = 'nave-impressoras'

def confere_assinatura(pub_pem, manifesto_bytes, assinatura_b64):
    try:
        chave = serialization.load_pem_public_key(pub_pem)
        chave.verify(base64.b64decode(assinatura_b64.strip()), manifesto_bytes, padding.PKCS1v15(), hashes.SHA256())
        return True
    except Exception:
        return False

def confere_pacote(pub_pem, manifesto_bytes, assinatura_b64, script_bytes, maior_versao, ruins=(), aceitar_igual=False):
    """Devolve (ok, motivo, manifesto). Regras: assinatura válida, programa certo, versão > maior já vista (anti-downgrade),
    versão não marcada como ruim, tamanho e sha256 do script batem com o manifesto."""
    if not confere_assinatura(pub_pem, manifesto_bytes, assinatura_b64): return False, 'assinatura', None
    try: m = json.loads(manifesto_bytes.decode('utf-8'))
    except Exception: return False, 'manifesto', None
    if m.get('programa') != PROGRAMA or type(m.get('versao')) is not int: return False, 'manifesto', m   # bool não vale (igual ao .ps1)
    if m['versao'] < maior_versao or (m['versao'] == maior_versao and not aceitar_igual): return False, 'versao_antiga', m
    if m['versao'] in ruins: return False, 'versao_ruim', m
    if len(script_bytes) != m.get('tamanho'): return False, 'tamanho', m
    if hashlib.sha256(script_bytes).hexdigest() != m.get('sha256'): return False, 'sha256', m
    return True, 'ok', m

class Pasta:
    """Simula a pasta do PC da loja e o comportamento do iniciador (mesmos passos do .ps1)."""
    def __init__(self, raiz, pub_pem):
        self.r = raiz; self.pub = pub_pem; os.makedirs(raiz, exist_ok=True)
    def p(self, n): return os.path.join(self.r, n)
    def le(self, n):
        try: return open(self.p(n), 'rb').read()
        except FileNotFoundError: return None
    def grava_atomico(self, n, dados):
        tmp = self.p(n + '.tmp'); open(tmp, 'wb').write(dados); os.replace(tmp, self.p(n))   # no .ps1: [IO.File]::Replace / Move-Item -Force
    def estado(self):
        e = self.le('estado.json'); return json.loads(e) if e else {'maior_versao': 0, 'pendente': False, 'falhas': 0, 'ruins': []}
    def grava_estado(self, e): self.grava_atomico('estado.json', json.dumps(e).encode())

    def qual_executar(self):
        """Antes de cada execução: só roda script cuja assinatura e sha256 conferem. Devolve nome do arquivo ou None."""
        e = self.estado()
        ok, mot, m = confere_pacote(self.pub, self.le('atual.json') or b'', (self.le('atual.json.sig') or b'').decode(), self.le('nave-impressoras.ps1') or b'', e['maior_versao'], e['ruins'], aceitar_igual=True)
        if ok: return 'nave-impressoras.ps1'
        # revisão final: programa atual estragado (atualização interrompida, antivírus, o programa antigo sobrescreveu…): usa a anterior assinada,
        # mesmo sem atualização pendente — para a loja não ficar sem impressão. Só quem já escreve na pasta local chega aqui.
        ok2, _, _ = confere_pacote(self.pub, self.le('anterior.json') or b'', (self.le('anterior.json.sig') or b'').decode(), self.le('nave-impressoras.anterior.ps1') or b'', 0, (), aceitar_igual=True)
        if ok2: self.volta_anterior('arquivo_atual_' + mot); return 'nave-impressoras.ps1'
        self.reparo = True   # nada válido no disco: a próxima atualização pode reinstalar a mesma versão do site (assinada)
        return None

    def atualiza(self, manifesto_bytes, assinatura_b64, script_bytes, interromper_em=None):
        """Baixou do site: confere TUDO antes de mexer em qualquer arquivo; depois troca de forma atômica."""
        e = self.estado()
        try: instalada = json.loads(self.le('atual.json'))['versao'] if confere_assinatura(self.pub, self.le('atual.json') or b'', (self.le('atual.json.sig') or b'').decode()) else 0
        except Exception: instalada = 0
        maior = max(e['maior_versao'], instalada)   # revisão final: queda entre gravar o manifesto e o estado não deixa reinstalar a mesma versão (perderia a anterior)
        ok, mot, m = confere_pacote(self.pub, manifesto_bytes, assinatura_b64, script_bytes, maior, e['ruins'], aceitar_igual=getattr(self, 'reparo', False))
        if not ok: return mot
        self.reparo = False
        for a, b in (('nave-impressoras.ps1', 'nave-impressoras.anterior.ps1'), ('atual.json', 'anterior.json'), ('atual.json.sig', 'anterior.json.sig')):
            d = self.le(a)
            if d is not None: self.grava_atomico(b, d)
        e.update(pendente=True, falhas=0, nova=m['versao']); self.grava_estado(e)       # marca ANTES de trocar: se cair no meio, o iniciador sabe
        if interromper_em == 'script': open(self.p('nave-impressoras.ps1'), 'wb').write(script_bytes[: len(script_bytes) // 2]); return 'interrompido'
        self.grava_atomico('nave-impressoras.ps1', script_bytes)
        if interromper_em == 'manifesto': return 'interrompido'
        self.grava_atomico('atual.json.sig', assinatura_b64.encode()); self.grava_atomico('atual.json', manifesto_bytes)
        e['maior_versao'] = m['versao']; self.grava_estado(e)
        return 'ok'

    def resultado_execucao(self, durou_segundos):
        """O iniciador acompanha o programa: se a versão nova cair 3 vezes em menos de 2 min, volta para a anterior; com 5 min no ar, confirma."""
        e = self.estado()
        if not e.get('pendente'): return 'normal'
        if durou_segundos >= 300: e.update(pendente=False, falhas=0); self.grava_estado(e); return 'confirmada'
        if durou_segundos < 120:
            e['falhas'] = e.get('falhas', 0) + 1; self.grava_estado(e)
            if e['falhas'] >= 3: self.volta_anterior('falhou_3x'); return 'voltou'
        return 'pendente'

    def volta_anterior(self, motivo):
        e = self.estado()
        for a, b in (('nave-impressoras.anterior.ps1', 'nave-impressoras.ps1'), ('anterior.json', 'atual.json'), ('anterior.json.sig', 'atual.json.sig')):
            d = self.le(a)
            if d is not None: self.grava_atomico(b, d)
        e.setdefault('ruins', [])
        if motivo == 'falhou_3x' and e.get('nova') and e['nova'] not in e['ruins']: e['ruins'].append(e['nova'])   # queda de energia não condena a versão
        try: e['maior_versao'] = json.loads(self.le('atual.json'))['versao']   # a anterior volta a ser a referência; a ruim fica na lista
        except Exception: pass
        e.update(pendente=False, falhas=0, motivo=motivo); self.grava_estado(e)
