#!/bin/sh
# Auditoria 20/12/2026 — roda todos os testes automatizados (sem tocar no banco real). Uso: sh testes/rodar-tudo.sh
set -e; cd "$(dirname "$0")/.."
echo "== build do app e da Gestão (conferem sintaxe e param se houver erro)"; NAVE_REPO=1 python3 fonte/build/build.py; python3 fonte/gestao/build_gestao.py; python3 fonte/gestao/build_painel.py
echo "== nota fiscal (montador)"; node --experimental-strip-types supabase/functions/nfe/teste.mjs | tail -1; node --experimental-strip-types testes/nfe-monta-auditoria.test.mjs | tail -1; node --experimental-strip-types testes/nfe-funcao.test.mjs | tail -1
echo "== camada de nuvem"; node testes/nuvem-auditoria.test.mjs | tail -1
echo "== carga das páginas e fluxo do número da OS (Chrome sem cabeça, banco bloqueado)"; python3 testes/carga_paginas.py | tail -3; python3 testes/fluxo_numero_os.py | tail -1
echo "== regressão: main × branch, mesmas telas e mesmos dados"; python3 testes/regressao_main_vs_branch.py | tail -1
echo "== PIN no servidor (app, Gestão, Painel) e nomes com código"; python3 testes/fluxo_pin.py | tail -1; python3 testes/xss_nomes.py | tail -1; python3 testes/fiscal_telas.py | tail -1; python3 testes/acessorios.py | tail -1; python3 testes/venda_cancelada.py | tail -1; python3 testes/venda_dois_aparelhos.py | tail -1; python3 testes/trofeu_meta.py | tail -1
if psql -U postgres -h /var/run/postgresql -d nave_teste -c 'select 1' >/dev/null 2>&1; then echo "== banco isolado (réplica)"; python3 testes/banco/teste_seguranca.py | tail -1; python3 testes/banco/teste_adversarial.py | tail -1; else echo "== banco isolado: pulado (sem réplica local; ver testes/banco/LEIA.md)"; fi
echo "== impressão: atualização assinada (chaves fictícias)"; python3 fonte/impressao-assinada/teste_assinatura.py | tail -1
