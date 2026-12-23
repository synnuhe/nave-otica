#!/bin/sh
# Roda todos os testes automatizados (sem tocar no banco real) e SAI COM ERRO se algum falhar. Uso: sh testes/rodar-tudo.sh
# 23/12/2026: a versão anterior passava cada teste por "| tail" e perdia a falha. A lista de testes agora fica em testes/portao.py.
cd "$(dirname "$0")/.." && exec python3 testes/portao.py "$@"
