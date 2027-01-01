#!/bin/bash
# Prepara o banco de testes numa máquina vazia (GitHub Actions) e roda os testes de segurança e o de volume (OS sem limite) do banco.
# A ESTRUTURA do banco (tabelas, funções, permissões; nenhum dado) NÃO fica no repositório, que é público: vem do Secret NAVE_ESTRUTURA (xz + base64).
# Regra: com o Secret presente, qualquer problema aqui REPROVA. Sem o Secret, sai com 3 = NÃO EXECUTADO (nunca aparece como aprovado).
# Uso: NAVE_ESTRUTURA=... bash testes/banco/ci.sh   (como root ou com sudo; Postgres 16 instalado, como nas máquinas ubuntu-24.04 do GitHub)
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -n "${NAVE_ESTRUTURA:-}" ] || { echo 'NAO EXECUTADO: falta o Secret NAVE_ESTRUTURA'; exit 3; }
S=; [ "$(id -u)" = 0 ] || S=sudo
B=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1); T=$(mktemp -d); chmod 755 "$T"
fim() { $S runuser -u postgres -- "$B/pg_ctl" -D "$T/d" -m immediate stop >/dev/null 2>&1 || true; $S rm -rf "$T"; }; trap fim EXIT
printf %s "$NAVE_ESTRUTURA" | base64 -d | xz -dc > "$T/estrutura.sql"
quer=$(tr -d ' \r\n' < testes/banco/ESTRUTURA.sha256); tem=$(sha256sum "$T/estrutura.sql" | cut -d' ' -f1)
[ "$quer" = "$tem" ] || { echo "REPROVADO: a estrutura do Secret ($tem) não é a registrada no repositório ($quer). Atualizar os dois juntos."; exit 1; }
$S systemctl stop postgresql >/dev/null 2>&1 || true
$S install -d -o postgres "$T/d" /var/run/postgresql
$S runuser -u postgres -- "$B/initdb" -D "$T/d" -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
$S runuser -u postgres -- "$B/pg_ctl" -D "$T/d" -w -o "-c listen_addresses='' -k /var/run/postgresql" -l /dev/null start >/dev/null
export PGHOST=/var/run/postgresql PGUSER=postgres
psql -qX -v ON_ERROR_STOP=1 -d postgres -c 'create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;' -c 'create database nave_teste'
psql -qX -v ON_ERROR_STOP=1 -d nave_teste -f "$T/estrutura.sql" >/dev/null
echo "Banco de teste montado: $(psql -XAtd nave_teste -c "select count(*)||' funções, '||(select count(*) from pg_policies)||' políticas' from pg_proc where pronamespace='public'::regnamespace")"
r=0; portas=$(psql -XAtq -v ON_ERROR_STOP=1 -d nave_teste -f testes/banco/portas.sql); [ -z "$portas" ] && echo "ok   nenhuma porta aberta na estrutura" || { echo "$portas"; echo "REPROVADO: portas abertas"; r=1; }
for t in teste_seguranca teste_adversarial teste_os_sem_limite teste_copia; do python3 "testes/banco/$t.py" || { echo "REPROVADO: $t"; r=1; }; done; exit $r
