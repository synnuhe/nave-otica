#!/bin/bash
# Mede o app e a Gestão contra um PostgREST de verdade, com OS fictícias. Uso: PGRST=/caminho/postgrest bash testes/volume/roda.sh 500 5000 …   (RAIZ_APP=pasta de outra versão mede a versão antiga)
cd "$(dirname "$0")/../.."; SEG=$(python3 -c "print('x'*40)")
export VOLUME_API=http://127.0.0.1:3999 VOLUME_JWT=$(python3 - "$SEG" <<'P'
import sys,json,hmac,hashlib,base64
b=lambda x: base64.urlsafe_b64encode(x).rstrip(b'=').decode()
h=b(b'{"alg":"HS256","typ":"JWT"}')+'.'+b(json.dumps({'sub':'11111111-1111-4111-8111-111111111111','role':'authenticated'}).encode()); print(h+'.'+b(hmac.new(sys.argv[1].encode(),h.encode(),hashlib.sha256).digest()))
P
)
for n in "$@"; do echo "=== $n"
  [ -n "$SEM_CARGA" ] || VOLUME_FICA=1 python3 testes/banco/teste_os_sem_limite.py $n | grep -E "FALHOU|TUDO|Error|ms) e tam|  [A-Z].*: [0-9.]+/"
  PGRST_DB_URI="postgres://postgres@/nave_volume?host=/var/run/postgresql" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$SEG PGRST_SERVER_PORT=3999 PGRST_SERVER_HOST=127.0.0.1 PGRST_DB_MAX_ROWS=1000 "$PGRST" >/tmp/pgrst.log 2>&1 & pid=$!
  sleep 3; VOLUME_N=$n python3 testes/os_sem_limite.py 2>&1 | grep -E "MEDIDA|Error|FALH"; kill $pid; wait $pid 2>/dev/null; done; true
