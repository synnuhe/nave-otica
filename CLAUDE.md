# NAVE Litz — regras obrigatórias para qualquer sessão do Claude

O app (app.navelitz.com.br) e a Gestão (/gestao) estão publicados para desenvolvimento e testes. Em 21/12/2026 ainda não há uso comercial pela equipe.
O Synnuhê vai trocar o SS Ótica por este sistema:
**nenhuma versão quebrada pode ser publicada.** Regra dele (16/12/2026), depois de um erro de sintaxe que travou a tela do PIN.

## Diretriz permanente do Synnuhê (28/12/2026): máxima autonomia técnica, máxima segurança, mínima complexidade para ele
Ele dirige: define regra de negócio, testa e aprova. O Claude administra desenvolvimento, testes, segurança, documentação, publicação e recuperação.
- **Um projeto só (Nave Litz), um código só (este repositório), uma documentação, um controle, uma governança (NAVE Guardian).** O repositório `nave-homolog` só monta a cópia de teste: nunca recebe código do app.
- **Dois ambientes do mesmo código:** NAVE OFICIAL (`app.navelitz.com.br`, dados reais, só o aprovado) e NAVE TESTE (endereço fixo, ícone e identificação vermelhos, dados fictícios, nada chega à produção).
- **Fluxo de todo pedido:** entender a regra de negócio → ver o impacto no que existe → desenvolver isolado → testar (técnico, funcional, segurança, regressão) → pôr na NAVE TESTE → dizer onde e como testar → aprovação ou ajuste → publicar → acompanhar depois → registrar.
- **Nada novo vai para a NAVE OFICIAL sem a aprovação dele.** Passar nos testes técnicos não basta: a qualidade da operação da loja tem de ser preservada. Nunca enfraquecer a segurança para ir mais rápido.
- **Não pedir que ele cuide de branch, commit, pull request ou GitHub Actions**, salvo se for tecnicamente indispensável. Pedir intervenção só para autorização, decisão relevante ou teste físico.
- **Painel único:** documento "NAVE: painel central" (link em `claude/nave-diretriz-permanente.md` do Projeto). Toda conversa lê antes e atualiza ao terminar: situação, versão ou commit, data e ambiente.
  Situações: 🔵 SOLICITADO · 🟡 EM DESENVOLVIMENTO · 🔴 DISPONÍVEL NA NAVE TESTE · 🟣 AGUARDANDO APROVAÇÃO · 🟢 PUBLICADO NA NAVE OFICIAL.
- **Ao concluir, dizer só:** o que foi feito, que problema resolve, onde testar, o que ele precisa fazer, risco relevante. A evidência técnica fica na documentação.

## Antes de TODO push (sem exceção)
1. Rodar os três builds: `NAVE_REPO=1 python3 fonte/build/build.py`, `python3 fonte/gestao/build_gestao.py` e `python3 fonte/gestao/build_painel.py`
   (o painel embute o nave-nuvem.js; sem rodar, ele fica com a versão antiga — achado BLD-03 da auditoria).
   Os dois conferem a sintaxe de todo o JavaScript com `node --check` e PARAM se houver erro. Se parar: corrigir, nunca contornar.
   Testes automáticos (sem tocar no banco real): `sh testes/rodar-tudo.sh`. **Só vale se terminar em "PORTÃO LIBERADO" e código de saída 0.**
   Nunca encadear com `| tail` ou `|| true` (foi assim que falhas ficaram escondidas até 23/12/2026). NAO EXECUTADO não é aprovado.
2. Teste de carga: abrir a página gerada num navegador sem cabeça (Playwright) e confirmar **zero `pageerror`** e que as funções
   principais existem (app: `TODOS`, `iniciaSess`, `entrou`; gestão: `GESFX`).
3. Testar o fluxo que foi mexido (com dados de exemplo) e olhar a captura de tela.
4. Só então abrir o pull request para a `main` (ver "Proteção da publicação"). Depois de juntar, conferir o deploy com `gh run list -L 3`.

## Várias conversas ao mesmo tempo (regra do Synnuhê, 23/12/2026)
- **Antes de mexer:** ler `claude/nave-coordenacao-frentes.md` do Projeto "Nave Litz" e reservar ali a branch, os arquivos e as migrações planejadas. Ao terminar, liberar.
- Trabalhar em branch própria (`comercial/…`, `fiscal/…`, `auditoria/…`, `guardian/…`). Ninguém commita direto na `main`.
- Antes de publicar: `git fetch`, juntar a `main` atual na branch, rodar o portão de novo e publicar só o que foi autorizado. Se vier junto mudança de outra frente, avisar o Synnuhê antes.
- Teste novo entra na lista de `testes/portao.py`. Mudança de tela aprovada entra em `testes/mudancas-aprovadas.json`, com a pendência. Nunca alterar teste para passar.
- O Guardian só observa e avisa: não altera venda, dinheiro, estoque, comissão nem nota, e não publica.

## Proteção da publicação: vale para TODAS as frentes (ordem do Synnuhê, 23/12/2026)
**Nenhuma frente (comercial, fiscal, auditoria, Guardian ou outra) pode contornar estas verificações, nem com pressa, nem em correção pequena.**
- A `main` só recebe mudança por pull request com a verificação `portao` aprovada. O app só vai para o ar pelo job `publicar`, que depende dela.
- Juntar à `main` = publicar. Só com o OK do Synnuhê, depois de dizer a ele **tudo** o que vai junto: listar `git log --oneline origin/main..HEAD` e as mudanças de cada frente.
- Mudou área fiscal, `fluxo.js` da Gestão ou segurança? O portão reprova em `liberacoes` até a autorização dele ser registrada em `testes/liberacoes.json`
  (impressão digital: `python3 testes/portao.py --digitais`). Registrar **só depois** da autorização e com as palavras dela. Nunca registrar por conta própria.
- **Regra "Main protegida (NAVE)" ativa desde 23/12/2026, 13h57, sem exceções, nem para a conta de dono.** Provado no mesmo dia: push direto recusado, pull request reprovado bloqueado, aprovado integrado sem outra pessoa.
- **Passo a passo para integrar (qualquer frente):**
  1. `git fetch`; na sua branch, juntar a `origin/main` atual; rodar o portão local; enviar a branch.
  2. Abrir o pull request: `gh api -X POST repos/synnuhe/nave-otica/pulls -f title=… -f head=… -f base=main -f body=…`. O corpo lista tudo o que vai junto, por frente.
  3. Esperar o `portao` (cerca de 7 minutos). "Reprovado" se corrige na alteração, nunca na regra.
  4. Se a `main` andou, atualizar a branch e esperar de novo: só entra branch atualizada. Uma frente integra por vez.
  5. Com o OK do Synnuhê: juntar por merge ou squash, com o `sha` conferido. Depois, anotar no quadro das frentes.
- **O GitHub NÃO protege o Supabase.** Migração e Edge Function vão direto para o banco. Continuam valendo: prova em homologação, desfazer pronto, uma por vez e autorização específica do Synnuhê.
- Proibido: desligar ou mudar a regra da `main`, o workflow ou a fonte do Pages; push direto ou forçado; `continue-on-error`; tirar teste da lista; alterar teste ou evidência para passar.
- Emergência: Actions > "Voltar versão" volta o app a um commit que já foi a `main`, sem tocar no banco.

## Preservar as funcionalidades existentes (diretriz permanente do Synnuhê, 23/12/2026)
- A NAVE evolui sem perder funcionalidade, desempenho nem qualidade operacional. Vale para todas as frentes, inclusive segurança. Corrigir o efeito colateral, não desfazer a proteção.
- Antes de publicar, mostrar a ele: o que muda para a funcionária; os mesmos fluxos com internet rápida, lenta, instável, sem resposta e desligada, e com a sessão vencida; tempo e toques iguais ou menores.
- Testes permanentes: `testes/nuvem-rede.test.mjs` (fila e sincronização) e `testes/rede_ruim.py` (telas). Todo pedido novo ao banco pela fila precisa de limite de espera; gravação de dinheiro fora da fila NÃO se repete sozinha.
- A Gestão nunca mostra zero, "tudo em dia" ou dado de exemplo quando não conseguiu conferir: mostra traço ou aviso.

## Homologação nos aparelhos reais (procedimento permanente do Guardian, ordem do Synnuhê, 28/12/2026)
Mudança que a loja sente (PIN, venda, OS, internet, impressão, Gestão, metas) passa pelo **NAVE TESTE** antes de pedir a publicação. O PR fica aberto e intacto.
1. `portao` do PR sem falha de funcionamento (só `liberacoes` pode faltar).
2. No repositório `nave-homolog`: Actions > "Montar versão de teste" > número do PR. O app oficial não participa.
3. Synnuhê segue o roteiro (`central.html`) no iPhone e no PC, no Wi-Fi da loja, e cola o resultado na conversa. Passo que falhou se corrige no PR e a versão é montada e testada de novo.
4. Relatório (versão e commit testados, passos, falhas, riscos, como desfazer) e autorização específica dele. Homologação aprovada não é autorização de publicar.
5. O commit publicado tem de ser o testado. Se a `main` andou ou o PR mudou, repetir pelo menos os passos afetados.
- `testes/homolog/`: `monta_homolog.py` (para se sobrar referência à produção), `camada.js` (travas, identificação, internet ruim), `central.html` (roteiro), `acesso_de_teste.sql` (ele define senha e PINs de teste; nunca na conversa), `repositorio/` (modelo do `nave-homolog`).
- Nunca pôr dado real, PIN real ou chave secreta no ambiente de teste. Nunca publicar a cópia dentro de `app.navelitz.com.br` (dividiria a memória do aparelho com o app oficial).
- Migração de banco: primeiro no banco de homologação, depois testar o PR contra ela.

## Cuidados que já causaram bug
- Tirar da fila sempre o item enviado, nunca "o primeiro": a mesma venda editada durante o envio derrubava outra venda da fila (até 23/12/2026).
- Nunca usar comentário `//` em código de uma linha só: ele apaga o resto da linha. Use `/* … */`.
- Arquivos da raiz (`index.html`, `sw.js`, `versao.txt`, `gestao/`) são gerados pelo build: não editar à mão.
- Repositório público: nunca commitar nomes reais de clientes, CPF, telefone, PINs, senhas ou chaves.
- Nada destrutivo no banco sem confirmação explícita do Synnuhê. "Zerar a base" = só testes (ver documento master).

## Memória técnica permanente: `PENDENCIAS_NAVE.md` (regra do Synnuhê, 21/12/2026)
- **Duas IAs, uma referência (30/12/2026):** o ChatGPT consulta este repositório. Todo trabalho tem pull request (rascunho desde o começo) com a etiqueta da situação. Regras em "Onde ver o estado mais recente", no início do arquivo.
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
