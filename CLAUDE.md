# NAVE Litz — regras obrigatórias para qualquer sessão do Claude

O app (app.navelitz.com.br) e a Gestão (/gestao) estão publicados para desenvolvimento e testes. Em 21/12/2026 ainda não há uso comercial pela equipe.
O Synnuhê vai trocar o SS Ótica por este sistema:
**nenhuma versão quebrada pode ser publicada.** Regra dele (16/12/2026), depois de um erro de sintaxe que travou a tela do PIN.

## Antes de TODO push (sem exceção)
1. Rodar os três builds: `NAVE_REPO=1 python3 fonte/build/build.py`, `python3 fonte/gestao/build_gestao.py` e `python3 fonte/gestao/build_painel.py`
   (o painel embute o nave-nuvem.js; sem rodar, ele fica com a versão antiga — achado BLD-03 da auditoria).
   Os dois conferem a sintaxe de todo o JavaScript com `node --check` e PARAM se houver erro. Se parar: corrigir, nunca contornar.
   Testes automáticos (sem tocar no banco real): `sh testes/rodar-tudo.sh`. **Só vale se terminar em "PORTÃO LIBERADO" e código de saída 0.**
   Nunca encadear com `| tail` ou `|| true` (foi assim que falhas ficaram escondidas até 23/12/2026). NAO EXECUTADO não é aprovado.
2. Teste de carga: abrir a página gerada num navegador sem cabeça (Playwright) e confirmar **zero `pageerror`** e que as funções
   principais existem (app: `TODOS`, `iniciaSess`, `entrou`; gestão: `GESFX`).
3. Testar o fluxo que foi mexido (com dados de exemplo) e olhar a captura de tela.
4. Só então `git push` e conferir o deploy com `gh run list -L 1`.

## Várias conversas ao mesmo tempo (regra do Synnuhê, 23/12/2026)
- **Antes de mexer:** ler `claude/nave-coordenacao-frentes.md` do Projeto "Nave Litz" e reservar ali a branch, os arquivos e as migrações planejadas. Ao terminar, liberar.
- Trabalhar em branch própria (`comercial/…`, `fiscal/…`, `auditoria/…`, `guardian/…`). Ninguém commita direto na `main`.
- Antes de publicar: `git fetch`, juntar a `main` atual na branch, rodar o portão de novo e publicar só o que foi autorizado. Se vier junto mudança de outra frente, avisar o Synnuhê antes.
- Teste novo entra na lista de `testes/portao.py`. Mudança de tela aprovada entra em `testes/mudancas-aprovadas.json`, com a pendência. Nunca alterar teste para passar.
- O Guardian só observa e avisa: não altera venda, dinheiro, estoque, comissão nem nota, e não publica.

## Cuidados que já causaram bug
- Nunca usar comentário `//` em código de uma linha só: ele apaga o resto da linha. Use `/* … */`.
- Arquivos da raiz (`index.html`, `sw.js`, `versao.txt`, `gestao/`) são gerados pelo build: não editar à mão.
- Repositório público: nunca commitar nomes reais de clientes, CPF, telefone, PINs, senhas ou chaves.
- Nada destrutivo no banco sem confirmação explícita do Synnuhê. "Zerar a base" = só testes (ver documento master).

## Memória técnica permanente: `PENDENCIAS_NAVE.md` (regra do Synnuhê, 21/12/2026)
- **Antes de mexer no projeto:** ler `PENDENCIAS_NAVE.md` e identificar as pendências ligadas ao pedido. Avisar antes os bloqueadores dessa operação.
- **Respeitar as decisões de negócio já aprovadas** listadas no topo do arquivo. Não reabrir sem justificativa técnica.
- **Antes de implantação, migração ou liberação comercial:** consultar o checklist do momento correspondente (seções A a D).
- **Antes de qualquer alteração ou ativação do módulo fiscal:** consultar a seção E. Quando ele pedir para entrar em operação comercial,
  listar o que ainda não foi atendido nas seções D e E.
- **Ao terminar cada intervenção relevante:** atualizar as pendências afetadas e registrar as novas.
  - Concluída só com evidência (data, commit, teste), movida para o Histórico, nunca apagada.
- Diferenciar funcionalidade ainda em desenvolvimento de defeito comprovado.
- Não executar melhorias futuras sem autorização. Não excluir funcionalidade para simplificar correção.
- **Repositório público:** o arquivo é sanitizado. Detalhe sensível (credenciais, falhas exploráveis, comandos de administração, valores comerciais)
  vai para o documento privado `claude/nave-pendencias-privadas.md` do Projeto "Nave Litz" no claude.ai, nunca para o repositório.
- **Regras do banco (seção G do arquivo):**
  - migração não grava credencial;
  - ambiente novo neutraliza credenciais herdadas (`testes/homolog/neutraliza_credenciais_herdadas.sql`), nunca no projeto principal;
  - permissões do principal copiadas e conferidas com a impressão digital (`testes/homolog/`);
  - histórico de migrações do principal não é reescrito.

Documento completo: "NAVE Litz — Documento Master de Replicação" (projeto Nave Litz) e a pasta NAVE-Recuperacao no PC dele.
