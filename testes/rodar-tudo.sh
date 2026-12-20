#!/bin/sh
# Auditoria 20/12/2026 — roda todos os testes automatizados (sem tocar no banco real). Uso: sh testes/rodar-tudo.sh
set -e; cd "$(dirname "$0")/.."
echo "== build do app e da Gestão (conferem sintaxe e param se houver erro)"; NAVE_REPO=1 python3 fonte/build/build.py; python3 fonte/gestao/build_gestao.py
echo "== nota fiscal (montador)"; node --experimental-strip-types supabase/functions/nfe/teste.mjs | tail -1; node --experimental-strip-types testes/nfe-monta-auditoria.test.mjs | tail -1
echo "== camada de nuvem"; node testes/nuvem-auditoria.test.mjs | tail -1
echo "== carga das páginas e fluxo do número da OS (Chrome sem cabeça, banco bloqueado)"; python3 testes/carga_paginas.py | tail -3; python3 testes/fluxo_numero_os.py | tail -1
