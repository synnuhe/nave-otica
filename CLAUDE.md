# NAVE Litz — regras obrigatórias para qualquer sessão do Claude

O app (app.navelitz.com.br) e a Gestão (/gestao) estão em uso real na loja. O Synnuhê vai trocar o SS Ótica por este sistema:
**nenhuma versão quebrada pode ser publicada.** Regra dele (16/12/2026), depois de um erro de sintaxe que travou a tela do PIN.

## Antes de TODO push (sem exceção)
1. Rodar os três builds: `NAVE_REPO=1 python3 fonte/build/build.py`, `python3 fonte/gestao/build_gestao.py` e `python3 fonte/gestao/build_painel.py`
   (o painel embute o nave-nuvem.js; sem rodar, ele fica com a versão antiga — achado BLD-03 da auditoria).
   Os dois conferem a sintaxe de todo o JavaScript com `node --check` e PARAM se houver erro. Se parar: corrigir, nunca contornar.
   Testes automáticos (sem tocar no banco real): `sh testes/rodar-tudo.sh`.
2. Teste de carga: abrir a página gerada num navegador sem cabeça (Playwright) e confirmar **zero `pageerror`** e que as funções
   principais existem (app: `TODOS`, `iniciaSess`, `entrou`; gestão: `GESFX`).
3. Testar o fluxo que foi mexido (com dados de exemplo) e olhar a captura de tela.
4. Só então `git push` e conferir o deploy com `gh run list -L 1`.

## Cuidados que já causaram bug
- Nunca usar comentário `//` em código de uma linha só: ele apaga o resto da linha. Use `/* … */`.
- Arquivos da raiz (`index.html`, `sw.js`, `versao.txt`, `gestao/`) são gerados pelo build: não editar à mão.
- Repositório público: nunca commitar nomes reais de clientes, CPF, telefone, PINs, senhas ou chaves.
- Nada destrutivo no banco sem confirmação explícita do Synnuhê. "Zerar a base" = só testes (ver documento master).

Documento completo: "NAVE Litz — Documento Master de Replicação" (projeto Nave Litz) e a pasta NAVE-Recuperacao no PC dele.
