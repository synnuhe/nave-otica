#!/bin/bash
# Confere um pedido de "Voltar versão" e monta a pasta _site. Não publica nada. Usado por .github/workflows/voltar.yml e testado por testes/voltar_versao.py.
# Só volta o que JÁ passou no portão, dentro da main. A regra da main, o Pages e o portão não são desligados em momento nenhum.
set -u
nao() { echo "::error::$1"; exit 1; }
[ "${CONFIRMA:-}" = VOLTAR ] || nao "Faltou escrever VOLTAR."
[ "$(printf %s "${MOTIVO:-}" | wc -m)" -ge 10 ] || nao "Escreva o motivo (pelo menos 10 letras)."
printf %s "${COMMIT:-}" | grep -Eq '^[0-9a-f]{40}$' || nao "Código do commit inválido: são 40 letras e números."
git rev-list --first-parent origin/main | grep -qx "$COMMIT" || nao "Este commit nunca foi a main."
P=$(gh api "repos/$GITHUB_REPOSITORY/commits/$COMMIT/check-runs?check_name=portao" --jq '[.check_runs[] | select(.app.id == 15368)] | sort_by(.completed_at) | last | .conclusion') || nao "Não consegui conferir os testes desta versão."
[ "$P" = success ] || nao "Esta versão não tem o portão aprovado (resultado: ${P:-nenhum}). Escolha outra."
T=$(gh api "repos/$GITHUB_REPOSITORY/pages" --jq .build_type) || nao "Não consegui conferir o Pages."
[ "$T" = workflow ] || nao "O Pages não está em GitHub Actions."
N=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/portao.yml/runs?branch=main&event=push&per_page=20" --jq '[.workflow_runs[] | select(.status != "completed")] | length') || nao "Não consegui ver as rodadas da main."
[ "$N" = 0 ] || nao "Há uma publicação da main em andamento. Ela passaria por cima da volta. Espere terminar ou cancele, e tente de novo."
rm -rf _site _atual && mkdir _site _atual && git archive "$COMMIT" | tar -x -C _site && git archive origin/main | tar -x -C _atual || nao "Não consegui montar a versão."
rm -rf _site/.github
python3 "$(dirname "$0")/contrato_banco.py" compara _site _atual || nao "Esta versão pede ao banco algo que a atual não usa mais. Conferir o banco antes de voltar."
echo "PODE VOLTAR para $(cat _site/versao.txt) (main hoje: $(cat _atual/versao.txt))"; rm -rf _atual
