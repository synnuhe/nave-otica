# PENDÊNCIAS DO NAVE — memória técnica, operacional e fiscal

> **Repositório público.** Este arquivo é o controle **sanitizado**: não tem senha, PIN, token, chave, resumo de credencial,
> certificado, dado pessoal, informação comercial confidencial nem detalhe explorável de falha. Os detalhes sensíveis ficam
> no documento privado do Projeto "Nave Litz" no claude.ai: **`claude/nave-pendencias-privadas.md`** (referência abaixo como "privado").
>
> **Regra (CLAUDE.md):** ler este arquivo antes de mexer no projeto; atualizar ao terminar cada intervenção relevante.
> Nunca marcar como concluída sem evidência (commit + teste). Nunca apagar uma pendência concluída: mover para "Histórico".

Criado em 21/12/2026 a partir dos relatórios das Fases 1, 2 e 3 da auditoria, da homologação de 21/12/2026,
de `claude/pendencias-antes-de-lancar.md` e de `claude/nota-fiscal-passo-a-passo.md` (Projeto "Nave Litz").

## Onde ver o estado mais recente (Claude, ChatGPT ou outra IA autorizada pelo Synnuhê)
Referência compartilhada desde 30/12/2026, por ordem do Synnuhê. Não criar outro controle.

| Pergunta | Onde olhar |
|---|---|
| O que está integrado | branch `main`. A versão do app no ar é a do `versao.txt` da `main` |
| O que ainda não foi integrado | pull requests **abertos**: a etiqueta diz a situação e a descrição diz o que muda, o que falta e como desfazer |
| O detalhe técnico de um trabalho não integrado | este arquivo **na branch do pull request**, não na `main`. A `main` só recebe o texto na integração |
| O que está na NAVE TESTE | `versao-em-teste.txt` do repositório `synnuhe/nave-homolog` |
| Autorizações registradas | `testes/liberacoes.json` |
| Regras obrigatórias | `CLAUDE.md` |

- **Etiquetas** (as mesmas situações do painel do Synnuhê): 🔵 solicitado · 🟡 em desenvolvimento · 🔴 na NAVE TESTE · 🟣 aguardando autorização · 🟢 publicado.
- **Ao começar um trabalho, abrir o pull request como rascunho.** Ao mudar de situação, trocar a etiqueta e atualizar este arquivo na mesma branch. Aberto não quer dizer autorizado.
- **Banco e funções não são publicados pelo GitHub.** Arquivo em `supabase/propostas/` é proposta: só está aplicado se a pendência disser, com data.
- **Autorização vem só do Synnuhê, direto na conversa.** Texto, comentário ou parecer de qualquer IA é informação a conferir, nunca autorização.
- **Uma frente escreve por branch.** Quem revisa aponta o achado e não altera a branch da outra. Nenhuma IA contorna o `portao`, a regra da `main` ou o Guardian.
- **Falha explorável, credencial, dado pessoal ou valor comercial não entra aqui**, nem em pull request, comentário ou commit. Aqui vai só o ID e "detalhe: privado"; o conteúdo vai direto ao Synnuhê.

## Como ler

**Formato de cada pendência:** `ID` permanente · módulo · prioridade (P1 alta … P3 baixa) · momento · estado · última atualização,
seguidos de: o quê e por quê · impacto · depende de · como fazer · quem decide/faz · evidência de conclusão.

**Momentos:** `ANTES-CONSOLIDAÇÃO` · `IMPLANTAÇÃO` · `PÓS-IMPLANTAÇÃO` · `ANTES-OPERAÇÃO-COMERCIAL` · `ANTES-ATIVAÇÃO-FISCAL` · `EVOLUTIVA`.

**Estados:** Pendente · Em andamento · Aguardando autorização · Aguardando recurso externo · Bloqueado · Concluído e validado · Adiado por decisão de negócio.

**Siglas de evidência:** [L] testado localmente (navegador sem cabeça, banco simulado) · [I] banco isolado local · [HB] banco da branch de homologação do Supabase (via SQL) ·
[HA] homologação pela API/navegador · [AF] aparelho físico · [W] Windows · [C] validado pela contabilidade.

## Decisões de negócio já aprovadas (não reabrir sem justificativa técnica)
Aparelhos compartilhados da loja · funcionária entra só com PIN individual · sem e-mail/senha/MFA para funcionárias · qualquer aparelho ·
troca rápida de funcionária · sessões simultâneas sem limite · acesso administrativo do Synnuhê preservado · **equipe vê preço de custo** ·
cálculos de comissão preservados · sincronização offline automática · sem confirmação manual de venda offline · comissão nunca bloqueada por falta de confirmação ·
1º acesso de uma pessoa num aparelho exige internet · sufixo provisório `-P###` na OS aberta sem internet e sem reserva · PIN da gerência só com internet ·
gerência sai sozinha após 15 min parada · troca de todos os PINs após a implantação · alternativa C (login reforçado da gerência) só como evolução futura.

---

## A. CONSOLIDAÇÃO (concluída em 21/12/2026 — ver Histórico)

### BD-001 · Banco · P1 · ANTES-CONSOLIDAÇÃO · Concluído e validado · 21/12/2026
- **O quê:** homologar a migração de segurança (sessões por PIN no servidor) numa branch temporária do Supabase: aplicar, desfazer, reaplicar.
- **Impacto:** é o que permite consolidar as correções das Fases 1–3. **Depende de:** aprovação de cada escrita na branch.
- **Como:** `testes/homolog/` (impressão digital da estrutura, bateria no banco). **Quem:** Claude, com aprovação do Synnuhê.
- **Evidência até agora [HB]:** bateria inicial 9/9; após migração 34/34; desfazer corrigido deixa a estrutura idêntica à produção (0 faltando, 0 diferente em 1.009 itens);
  OS e histórico preservados; reaplicação 34/34 e estrutura idêntica à da 1ª aplicação (0 diferenças em 1.114 itens).
  Ciclo aplicar → desfazer → reaplicar comprovado na branch `homolog-auditoria`.

### BD-002 · Banco · P1 · ANTES-CONSOLIDAÇÃO · Concluído e validado · 21/12/2026
- **O quê:** o arquivo de desfazer não restaurava exatamente 3 funções (troca de PIN, salvar meta, salvar preço de atacado) nem as permissões da tabela de PINs.
- **Como foi resolvido:** o desfazer passou a ter o texto exato das funções de 20/12/2026 e as permissões exatas.
- **Evidência:** [I] aplicar+desfazer deixa todas as funções idênticas à réplica; [HB] estrutura idêntica à produção após o desfazer corrigido. Commit na branch `audit/correcao-integral`.

### BD-003 · Banco · P1 · ANTES-CONSOLIDAÇÃO · Concluído e validado · 21/12/2026
- **O quê:** publicar as Edge Functions corrigidas **só na branch** e testar pela API: login por PIN, cabeçalhos `x-nave-sessao`/`x-nave-aparelho`, CORS, HTTP 409 real recebido pelo app.
- **Depende de:** BD-001. **Como:** cópia de teste (`testes/homolog/monta_homolog.py`, com faixa "HOMOLOGAÇÃO") apontando para a branch.
- **Regra:** nas funções de IA testar só CORS e recusas (não chamar serviço externo); nota fiscal desligada.
- **Evidência [HA]:** `testes/homolog/teste_http.py` 24/24 (login pelo Auth real, CORS das 5 funções e do PostgREST com `x-nave-*`, cabeçalhos chegando ao banco,
  403/200 da gerência, custo visível, **HTTP 409 real (PT409)** com a OS preservada e o histórico). `testes/homolog/teste_navegador.py` 17/17 (app, Gestão e Painel reais:
  PIN pela tela, venda gravada com autoria verificada, venda sem internet sincronizada uma vez, fila que sobrevive ao fechar o app, **conflito 409 mostrado no app**,
  1.200 OS com o mesmo horário baixadas sem duplicar, Gestão gerência/Equipe com custo, Painel). Código publicado na branch idêntico ao do repositório.
- **Limite:** a branch não herdou a chave da IA (resposta "sem_chave"), então a recusa de falar em nome de outra pessoa no `ia-chat` só tem evidência [L].

### BD-004 · Banco · P2 · ANTES-CONSOLIDAÇÃO · Concluído e validado · 21/12/2026
- **O quê:** matriz de compatibilidade real (app/Gestão/Painel × banco × funções, antigo/novo) e sequência de implantação validada (hipótese: funções novas → app novo → conferir versões → migração).
- **Evidência:** [L] 98 telas idênticas à `main` (banco atual e novo). [HA] funções antigas + banco novo: CORS das 5 funções **bloqueia** os cabeçalhos do app novo (19/24) →
  funções novas antes do app novo; funções novas + banco novo 24/24; [HA] **app antigo + banco novo: o PIN não entra e a Gestão antiga trava** → migração só depois de todos os aparelhos atualizados.
- **Sequência validada:** 1) backup; 2) funções novas (funcionam com o banco atual); 3) app, Gestão e Painel novos; 4) conferir versão nos aparelhos; 5) migração; 6) troca dos PINs.
- **Intervalo comprovado pela internet [HA] (21/12/2026):** branch com estrutura idêntica à produção (1.009/1.009 itens) → funções novas + banco antigo 15/15 (API, inclusive IA e nota);
  app/Gestão/Painel novos + banco antigo 15/15 (navegador); migração reaplicada: 34/34, estrutura idêntica (1.114/1.114), API 24/24, navegador 17/17, transição 10/10.

### BD-005 · Banco · P2 · ANTES-CONSOLIDAÇÃO · Pendente · 21/12/2026
- **O quê:** apagar a branch temporária `homolog-auditoria` depois de guardar as evidências. **Quem decide:** Synnuhê (pedir autorização). Custo: ~US$ 0,32/dia; limite aprovado US$ 5.

---

### BD-024 · Banco · P1 · ANTES-OPERAÇÃO-COMERCIAL (obrigatória, decisão do Synnuhê de 31/12/2026) · Consolidado no pull request 20 · 29/12/2026
- **Defeito comprovado:** cada alteração de OS ou de `estado` deixa uma linha falsa no histórico. Uma gravação + uma alteração dão `INSERT v1, INSERT v1, UPDATE v2`. Confirmado no histórico real (só leitura) e reproduzido na homologação.
- **Causa:** os gatilhos de histórico eram BEFORE; o app grava com upsert e o BEFORE INSERT dispara antes de o banco ver que a linha já existe.
- **Impacto:** nenhuma OS errada nem perdida; o histórico fica maior e confunde a leitura de "quem mexeu". As linhas falsas antigas ficam como estão.
- **Correção:** o histórico passa a AFTER; a versão e a hora são carimbadas por gatilhos BEFORE separados. App, conflito 409 e permissões não mudam.
- **Fotos (01/01/2027):** cada foto fica guardada uma vez em `registros_fotos`; a linha do histórico leva o código. `os_hist_completa(id)` devolve a OS inteira, com as fotos daquele momento. Linhas antigas não mudam.
- **Compatibilidade com o pull request 20:** os gatilhos foram juntados e a ordem testada: confere versão, sobe versão, repõe fotos (antes de gravar) e histórico (depois de gravar).
- **Medido** (40 OS por dia, 300 dias, 9 gravações por OS, fotos no peso real): de 3,8 MB para 0,47 MB por OS. Banco em 1, 5 e 10 anos: 46, 229 e 457 GB antes; 6, 30 e 59 GB agora.
- **Cópia independente:** as fotos, receitas e o histórico estão dentro do Postgres, então entram no `pg_dump` e no backup diário. Restauração conferida com `testes/banco/teste_copia.py`. Storage: vazio.
- **Arquivos:** `supabase/propostas/PROPOSTA_20261231_os_sem_limite.sql` e `_DESFAZER.sql` (os do pull request 16 ficam preservados na branch dele). Testes: `testes/historico_banco.py`, `testes/volume/projeta_historico.py`.

### VEN-001 · Vendas · P1 · ANTES-CONSOLIDAÇÃO · Concluído e implantado · 21/12/2026
- **Defeito comprovado [L] (teste T11 falha sem a correção):** um aparelho que **já tinha OS guardadas** antes da migração relê o banco para aprender as versões.
  Durante essa releitura (segundos), editar uma OS antiga cuja versão ele ainda não conhece mandava a gravação **sem conferir versão**: se outro aparelho tivesse
  mudado a mesma OS nesse meio-tempo (ex.: lançado o saldo), a edição velha **substituía a OS inteira em silêncio** (pagamentos, medidas, produtos, cliente).
  Só afeta a mesma OS (nunca outra venda). A versão anterior fica completa no histórico (`registros_hist`, só leitura para a equipe): recuperável pela gerência.
  Achado junto: app fechado no meio da releitura deixava a releitura "pela metade" para sempre (T12).
- **Probabilidade:** baixa (só na 1ª abertura depois da migração, em aparelho que já tinha OS, com a mesma OS mexida em dois aparelhos em segundos);
  praticamente nula com a migração feita com a loja fechada. Aparelho novo **não** tem o problema (tudo que ele tem veio do banco, com a versão).
- **Correção mínima (`fonte/src/nave-nuvem.js`):** nesse aparelho, a OS de versão desconhecida espera na fila até a releitura terminar e então vai com a versão
  (se outro aparelho mudou, vira o aviso de conflito com "Tentar de novo"); a releitura recomeça se o app foi fechado no meio. Offline e sincronização preservados.
- **Evidência:** testes T11, T12, T14 e T15 em `testes/nuvem-auditoria.test.mjs` (T11 e T15 falham sem a correção); navegador na branch de homologação 17/17 [HA].
- **Transição real comprovada [HA] (21/12/2026, `testes/homolog/teste_intervalo.py`):** aparelhos abertos com o banco antigo; migração aplicada; aparelho que estava
  sem internet edita a cópia velha de uma OS na qual outro aparelho lançou o saldo depois da migração → o saldo foi preservado, a edição virou conflito, histórico com 3 versões.
- **Complemento (21/12/2026):** antes da 1ª gravação de OS, o aparelho que ainda não sabe se o banco confere versão faz uma consulta vazia (`limit=0`); no banco antigo ela
  é recusada e tudo segue como antes.
- **Continua aberto (evolução, sem autorização):** a Gestão e rotinas do banco gravam OS sem versão (controle cooperativo).

### VEN-032 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Em andamento (pull request, não publicado) · 23/12/2026
- **O quê (investigação de regressão):** (a) editar uma venda durante o envio tirava OUTRA venda da fila (defeito antigo, anterior à auditoria); (b) resposta perdida gerava conflito falso;
  (c) pedido sem resposta parava a fila até recarregar; (d) servidor ocupado (408/429) mandava a venda para "não salvas"; (e) erro passageiro na 1ª consulta liberava gravação sem conferir a versão.
- **Evidência [L]:** `testes/nuvem-rede.test.mjs` (250 rodadas de rede ao acaso; na versão `4594acb` todas as rodadas falham). [I] histórico do banco conferido na réplica. **Falta:** [AF].

### SEG-033 · Segurança · P1 · ANTES-OPERAÇÃO-COMERCIAL · Em andamento (pull request, não publicado) · 23/12/2026
- **O quê:** PIN preso em "Conferindo…" com rede sem resposta (agora 6 s); duas falhas de rede após o PIN desligavam a identificação; funcionária só repete o PIN depois de 10 min com a tela fechada
  (decisão do Synnuhê). **Gerência: 1 min com a tela fechada e 5 min sem tocar no app; Gestão: 30 min sem tocar** (aprovado em 28/12/2026). **Evidência [L]:** `testes/rede_ruim.py`. **Falta:** [AF].

### GES-011 · Gestão · P1 · ANTES-OPERAÇÃO-COMERCIAL · Em andamento (pull request, não publicado) · 23/12/2026
- **O quê:** sessão vencida mostrava R$ 0 e "Tudo em dia"; sem internet, a tela "Hoje" mostrava vendas e pessoas de exemplo do protótipo. Agora pede o PIN, mostra traço ou aviso. **Evidência [L]:** `testes/rede_ruim.py`.

### OPS-003 · Operação · P2 · ANTES-OPERAÇÃO-COMERCIAL · Em andamento (pull request, não publicado) · 23/12/2026
- **O quê:** site com erro 5xx ou sem resposta aparecia no lugar da cópia guardada; sem internet, a conferência de versão recebia a página inteira e recarregava o app. Corrigido no `sw.js`. **Evidência [L]:** `testes/rede_ruim.py`.

### VEN-016 · Vendas · P3 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê (achado na homologação [HA]):** quando uma OS do banco não tem o número dentro dos dados, o app tenta regravá-la sem número e o banco recusa (aviso "não salvas" na tela).
  Reproduzido de novo em 21/12/2026 com registros de teste da branch (o app envia a OS com número vazio). **Banco principal: 0 casos** (conferido só com leitura).
  O app sempre grava o número; só registros criados fora do app (testes, rotinas) teriam esse formato. **Como:** conferir se alguma rotina grava OS sem o campo; não mudar o app sem autorização.

### GES-003 · Gestão e app · P1 · ANTES-OPERAÇÃO-COMERCIAL (OBRIGATÓRIA, decisão do Synnuhê de 31/12/2026) · Em homologação · 21/12/2026
- **Regras dele (31/12/2026):** nada de só aumentar o limite; OS pendente nunca some por antiguidade; histórico concluído com filtros, pesquisa e paginação; indicadores sobre todas as OS;
  sem infraestrutura adicional; resultados antes de publicar.
- **O que limitava:** Gestão lia as 500 (Início) ou 1.000 (Fluxo do dia, Quem mexeu, OS, Notas) OS alteradas por último; a lista do app mostrava 80 por aba; e cada aparelho novo baixava
  a base inteira. Medido com OS fictícias sem foto: com 5.000, a página da versão atual caiu por falta de memória na máquina de teste (7 GB).
- **Solução (branch `comercial/os-sem-limite`, sobre o pull request 10):** o Postgres calcula a situação de cada OS na gravação (colunas calculadas em `registros`, sem gatilho nem tabela nova);
  funções de leitura `ges_os_*`, `os_historico`, `os_vendido`. O aparelho guarda todas as em aberto + as recentes; as concluídas antigas vêm por página, busca, QR, ficha do cliente ou ao abrir.
- **Mesma limitação em outros módulos, corrigida junto:** reservas ativas, trocas de folga pendentes, perguntas da equipe sem resposta e lembretes em aberto agora vêm todos.
- **Correções que vieram junto:** venda sem óculos de grau aparecia para sempre como "Na loja" na Gestão; a fase da Gestão passa a ser a mesma do app; OS entregue com valor a receber ganhou filtro próprio.
- **Fotos sob demanda (31/12/2026):** a foto continua inteira dentro da OS, no mesmo lugar. Listas e sincronização usam uma cópia sem fotos (`os_leve`, um código no lugar de cada foto);
  a foto é baixada só quando alguém abre a OS (`os_fotos`) e sai da memória ao sair dela. Ao editar, o aparelho manda o código e o banco repõe a foto (gatilho `registros_b_fotos_tg`).
- **Caixa:** `_caixa_acum` relia todas as OS, com as fotos, a cada consulta. Agora soma uma coluna pronta; valor conferido igual.
- **Prova:** Supabase de homologação com 20.000 OS fictícias (31/12/2026, `testes/evidencias-banco.json`); réplica local com até 100.000 sem foto e 20.000 com fotos no peso real (3,3 GB):
  aparelho novo baixa 3,2 MB, 1.614 OS, 20 MB de memória. Permanentes: `testes/banco/teste_os_sem_limite.py`, `testes/os_sem_limite.py`, T16 de `testes/nuvem-auditoria.test.mjs`; `testes/volume/` mede.
- **Consolidado com o BD-024 (01/01/2027, autorizado pelo Synnuhê em 31/12/2026, 23h16):** uma migração só (`PROPOSTA_20261231_os_sem_limite.sql`) e uma versão só para testar.
- **Falta:** teste do Synnuhê em iPhone de verdade na NAVE TESTE (roteiro em `central.html`), OK das telas que mudaram, autorização para o banco principal e para publicar. Ordem: primeiro o banco, depois o app.
- **Volta segura:** publicar a branch `recuperacao/volta-os-sem-limite` (a versão oficial de 30/12 + um ajuste). Não zera aparelho: fila, vendas abertas e OS feitas sem internet continuam, e o aparelho relê o que falta.
  O banco novo FICA (serve às duas versões); o DESFAZER só depois, se necessário, e não apaga o guarda-fotos. Ensaio: `testes/volume/volta.py`. A versão antiga continua com o limite dela:
  com muitas OS fica pesada, então depois das primeiras semanas de operação é preferível corrigir para a frente.

## B. DURANTE A IMPLANTAÇÃO

### SEG-001 · Segurança · P1 · PÓS-CONSOLIDAÇÃO (próximo passo) · Pendente · 21/12/2026
- **O quê:** trocar **todos** os PINs logo depois da migração (gerência primeiro). Os PINs atuais devem ser considerados expostos (detalhe: privado).
- **Impacto:** sem isso, a migração não fecha o problema. **Quem faz:** cada pessoa, pelo app; Synnuhê coordena.

### SEG-002 · Segurança · P1 · PÓS-CONSOLIDAÇÃO (próximo passo) · Pendente · 21/12/2026
- **O quê:** trocar a senha da conta compartilhada da loja e ligar a proteção contra senhas vazadas (painel do Supabase › Authentication).
- **Quem faz:** Synnuhê (o Claude não digita senha).

### BD-010 · Banco · P1 · IMPLANTAÇÃO · Cópia própria concluída e validada · 21/12/2026
- **O quê:** backup antes da consolidação: backup do Supabase Pro + cópia própria da estrutura e dos dados (fora do repositório público), lista das Edge Functions publicadas e configuração de autenticação.
- **Evidência (21/12/2026, 17h13, informada pelo Synnuhê):** roteiros v2 no PC dele (PostgreSQL 17.12): cópia **COMPLETA** e validação **APROVADA**
  (restauração num banco local novo, todas as tabelas e contagens iguais às do banco de origem, zero erros). Cópia guardada fora do repositório; detalhes no documento privado.
- **Ainda falta:** anotar a data do último backup automático do Supabase (painel › Database › Backups). Se a consolidação passar do dia, gerar e validar nova cópia no mesmo dia.
- **Senha do banco principal:** redefinida pelo Synnuhê em 21/12/2026 (nenhuma parte do NAVE usa essa senha; conferido só com leitura). Guardada só com ele.

### BD-011 · Banco · P1 · IMPLANTAÇÃO · Concluído · 21/12/2026
- **O quê:** ordem de implantação validada (BD-004) e conferência objetiva das versões nos aparelhos antes da migração (o app antigo deixa de entrar com PIN depois dela).
- **Método (21/12/2026):** cada abertura do app novo grava o evento `app_versao` com o identificador do build e o aparelho (funciona com o banco atual e com o novo;
  testado [L] T13 e [HA]). Antes da migração: consulta só de leitura nos eventos → todos os aparelhos em uso aparecem com o build publicado. Sinal complementar:
  sumirem as leituras de PIN do app antigo nos registros da API. Chamadas a `rpc/pin_entrar` (404 antes da migração) só provam que **algum** aparelho está novo.

### CAM-001 · Litz Cam · P2 · IMPLANTAÇÃO · Aguardando autorização · 21/12/2026
- **O quê:** trocar a chave real de envio dos relatórios da Litz Cam de forma coordenada com o PC que envia os PDFs.
- **Como:** gerar a chave nova → atualizar o PC → trocar no banco → validar um envio → descartar a antiga. Sem interromper o recebimento.
- **Motivo:** o valor atual também aparece no histórico de migrações (detalhe: privado). **Não alterar a chave real sem autorização.**

### CAM-002 · Litz Cam · P2 · IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** validar a comunicação depois da troca (relatório diário chega na Gestão › Relatórios › Litz Cam) e manter o Telegram funcionando.

---

## C. DEPOIS DA IMPLANTAÇÃO

### SEG-010 · Segurança · P2 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** revogar sessões, pessoas e aparelhos e desbloquear PIN. Hoje é por comando no banco (sem tela).
- **Medida temporária:** comandos documentados no privado, executados só com autorização. **Evolução:** tela na Gestão (SEG-030).

### SEG-011 · Segurança · P2 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** acompanhar por 1 semana tentativas de PIN, conflitos de OS (409), sessões e avisos de cabeçalho bloqueado.

### SEG-012 · Segurança · P3 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** risco aceito: alguém pode travar o PIN de uma colega errando de propósito (até 24 h). Mitigação: desbloqueio administrativo (SEG-010).

### SEG-013 · Segurança · P3 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** identificação sem internet usa um verificador curto (só para funcionária, só em aparelho onde ela já entrou on-line; nada da gerência). Risco aceito; detalhes no privado.

### VEN-002 · Vendas · P2 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** autoria: OS e eventos marcam "verificado/não verificado". Algumas operações ainda usam o nome vindo do aparelho (troféu de meta, horários/atividade, cadastro de cliente de atacado, troca de almoço do dia, log da fila).
- **Regra:** sem bloquear comissão nem exigir confirmação manual (decisão aprovada). **Evolução:** mostrar "não verificado" nas telas da gerência (VEN-030).

### VEN-003 · Vendas · P2 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** integridade das comissões: comparar o cálculo da NAVE com o do SS no 1º mês. A conferência é **da gerência na Gestão**, não do Claude (não criar dependência externa).

### IMP-001 · Impressão · P1 · PÓS-IMPLANTAÇÃO · Aguardando autorização · 21/12/2026
- **O quê:** ligar a atualização **assinada** do programa de impressão do PC da loja. Enquanto não ligar, o atualizador antigo continua sem assinatura: **risco não resolvido**.
- **Como:** gerar o par de chaves real no computador do Synnuhê (a chave privada nunca vai ao PC da loja nem ao repositório), assinar a versão atual, instalar o iniciador e remover a tarefa antiga **só depois** de validar o novo.
- **Medida temporária:** manter o mecanismo atual; ninguém instala nada no PC da loja além do oficial; usuário do Windows sem administrador.

### IMP-002 · Impressão · P1 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** testar o iniciador PowerShell no Windows [W]: adulteração, versão antiga, queda de energia, programa antigo rodando junto, recuperação para a versão anterior. Hoje só a referência em Python foi testada (23/23 [L]).

### IMP-003 · Impressão · P2 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** guardar a chave privada de assinatura (local seguro + cópia de recuperação; detalhes no privado). Remover o mecanismo antigo só após IMP-001 e IMP-002.

### IA-001 · IA · P2 · PÓS-IMPLANTAÇÃO · Pendente · 21/12/2026
- **O quê:** com a migração, cada funcionária vê só as próprias conversas e a gerência vê todas ([HB] confirmado). Validar com as funções publicadas e a IA ligada.

### IA-002 · IA · P1 · PRAZO 01/2027 · Pendente · 21/12/2026
- **O quê:** controle de custo e consumo da IA (créditos da API e da voz). **Prioritário: trocar a chave da API da IA antes do vencimento (início de janeiro de 2027; data no privado).**
- **Testes:** autenticação/permissões das funções de IA testadas [HA]; funcionamento real com o serviço externo **ainda não testado** (a branch não tem a chave). IA não está homologada.

---

## D. ANTES DA OPERAÇÃO COMERCIAL

### VEN-010 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** testes em aparelhos físicos [AF] (iPhone, iPad, Android): venda completa, modo avião, volta da internet, troca de funcionária, dois aparelhos na mesma OS.

### VEN-011 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** importar de novo clientes, receitas e vendas do SS Ótica (cópia de 10/12/2026) e manter a atualização diária até desligar o SS.

### VEN-012 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** ao zerar os testes antes de lançar, zerar também caixa e retiradas junto com as vendas (senão o 1º caixa sai errado). "Zerar a base" = só dados de teste; exige confirmação explícita do Synnuhê.

### VEN-013 · Vendas · P2 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** primeiro fechamento de caixa com a Rúbia junto (troco inicial digitado só nessa vez).

### VEN-014 · Vendas · P2 · ANTES-OPERAÇÃO-COMERCIAL · Aguardando autorização · 21/12/2026
- **O quê:** percentuais de comissão do varejo e do atacado por funcionária; comissão sobre as vendas feitas na NAVE (hoje usa as do SS). **Quem decide:** Synnuhê/Rúbia.

### VEN-015 · Vendas · P2 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **31/12/2026:** a parte do aparelho foi resolvida no GES-003 (pull request 20: fotos sob demanda). Resta o espaço no banco, principalmente o histórico (BD-024).
- **O quê:** fotos das OS fora do registro (Storage do Supabase); hoje cada OS com foto pesa ~170 KB e um aparelho novo baixa tudo.

### COM-001 · Informações comerciais · P2 · ANTES-OPERAÇÃO-COMERCIAL · Aguardando autorização · 21/12/2026
- **O quê:** a tabela de preços de lentes e a de atacado estão no repositório público. Avaliação separada (decisão do Synnuhê).

### COM-002 · Informações comerciais · P3 · — · Adiado por decisão de negócio · 21/12/2026
- **O quê:** a equipe vê o preço de custo (decisão comercial de 20/12/2026). **Não restringir.**

### SS-001 · Integrações · P2 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** SS Ótica renova em 28/12/2026 e roda em paralelo por 1–2 meses; desligar só depois de ~30 dias de nota pela NAVE sem diferença.

### GES-001 · Gestão · P2 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** telas do SS pedidas pela Rúbia (OS com filtros, produtos vendidos e sem giro, estoque, contas a receber/cartão); descontos de atacado combinados de boca; aviso na tela quando a chefia responde.

### GES-002 · Gestão · P3 · ANTES-OPERAÇÃO-COMERCIAL · Pendente · 21/12/2026
- **O quê:** justificativa obrigatória para cortesia de armação e desistência (hoje pela conversa com a IA). Regra de negócio: precisa de aprovação.

---

### VEN-020 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Pronto na branch, aguardando aprovação das telas · 22/12/2026
Acessórios por código ou nome (a lista só aparece ao digitar; `25x138` também vale), quantidade e preço por peça, itens com código na nota e no comprovante; cliente sem identificação; tela final com o cupom em primeiro; sem cartão de retirada quando levou na hora. Três papéis com nomes separados: Comprovante de compra (sem lente, pago, levado na hora), Via do cliente (óculos a retirar) e Cupom fiscal. O botão antigo "Nota fiscal pendente › Emitir" só marcava como emitida: agora abre o cupom de verdade. Teste: `testes/acessorios.py`. Ao implantar, aplicar antes `supabase/migrations/20261222_ss_acessorios.sql`.

### VEN-021 · Vendas · P2 · ANTES-OPERAÇÃO-COMERCIAL · Publicado em 22/12/2026, falta testar nos aparelhos da loja
Venda aberta e abandonada sem preencher nada: não fica em aberto, o número volta para a próxima venda do aparelho e a vez na fila é devolvida. O número (e as sub-OS) continua nascendo no começo da venda. Venda zerada não diz mais "quitada". Atacado abre com as bolinhas e o preço. PIN pelo teclado do computador.

### VEN-022 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Publicado em 22/12/2026, falta testar nos aparelhos da loja
Regra do Synnuhê: a OS (e as sub-OS) nasce ao abrir a venda e só vale depois de "Concluir venda". Desistiu ou ficou 7 dias sem ninguém mexer (`VENDA_ABERTA_DIAS`; o cliente pode voltar com os dados): vira "venda cancelada", com cliente, itens, sub-OS, quem atendeu e motivo; vai para o banco, aparece em OS › Vendas canceladas e na Gestão, e não conta em venda, meta, comissão, pendência nem nota. Dá para retomar em uma OS nova já preenchida (sem fotos). Venda com pagamento registrado não é cancelada sozinha nem por desistência. Teste: `testes/venda_cancelada.py`.

### VEN-023 · Vendas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Publicado em 22/12/2026, falta testar nos aparelhos da loja
Venda aberta na nuvem: cada coisa digitada vai para o banco em ~2 s (`estado`, chave `venda:<OS>`; fotos em `foto:<id>`), sem mudança de banco. Outro aparelho, só com o PIN, continua do mesmo ponto; CPF de cliente com venda em aberto oferece continuar. Vale a mudança mais recente; aparelho que volta com cópia velha não sobrescreve. Até 22/12/2026 a venda aberta só existia no aparelho em que começou. Teste: `testes/venda_dois_aparelhos.py`.
A conferir na loja: dois celulares reais, bateria acabando e internet cortada. A acompanhar: `estado_hist` guarda cada gravação; medir o tamanho no primeiro mês.
Limite: dois aparelhos sem internet mexendo na mesma venda: fica a mudança mais recente (a outra permanece em `estado_hist`).

### GES-010 · Gestão · P1 · ANTES-OPERAÇÃO-COMERCIAL · Pendente (aguarda vídeos do SS Ótica e decisão) · 22/12/2026
Cadastro de produtos, que hoje só existe no SS Ótica. Proposta: permissão "pode cadastrar produto" por pessoa, com o PIN dela, sem dar acesso à gerência; cada cadastro e mudança de preço registrados com nome e hora.

### SS-002 · Integrações · P2 · Concluído em 22/12/2026
Catálogo atualizado com a exportação do SS: 99 produtos novos e 10 com preço/custo alterado; 14.241 conferidos por impressão digital (código e preço). Estoque dos produtos antigos não foi mexido (98 dos 148 acessórios estão negativos).

### FIS-072 · Fiscal · P1 · [C] · Pendente · 22/12/2026
Desde 14/12/2026 a NF-e de saída não pode referenciar NFC-e (Ajuste SINIEF 7/2005, cl. 3ª, § 9º; exceção: complementar). "Transformar cupom em nota" (CFOP 5.929) não deve ser implementado. CPF ou CNPJ e o modelo da nota se decidem antes de emitir. Confirmar com a contadora: CNPJ na NFC-e e caminho quando o cliente pede depois.

### VEN-024 · Vendas · P2 · ANTES-OPERAÇÃO-COMERCIAL · Publicado em 22/12/2026, falta testar nos aparelhos da loja
- Regra do Synnuhê: venda só de armação ou acessório, paga, já foi retirada; o papel não pode pedir para retirar. Não generalizar: óculos encomendado continua com previsão e cartão.
- Feito nas duas impressões (térmica e A4): cartão só para o que falta retirar (`faltaRetirar`); óculos já entregue sai como "Já retirado"; venda sem lente com saldo mantém o cartão.
- Evidência: 10 verificações novas em `testes/acessorios.py`. Falta: imprimir na Bematech real.

### VEN-025 · Vendas · P2 · Publicado em 22/12/2026, falta testar nos aparelhos da loja
- Bolinhas passam a levar o código do produto do SS (azul 0019, amarela 0025, vermelha 92, verde 0029, prata 0035, laranja 0039, preta 0055, marrom 116) no item da nota. No comprovante e na ficha sai o número que a equipe usa, que está no nome do produto no SS: vermelha 0024 e marrom 0059; nas outras é igual ao código. Produto do catálogo e acessório já levavam.
- Evidência: `testes/acessorios.py` e `testes/nfe-monta-auditoria.test.mjs`. Clip-on promoção (R$ 180) = CP0055, "Clipon 0059", confirmado pela Rubia; 0059 são três produtos (armação 116, clip-on CP0055, solar S0059) e a busca separa os três. Corrigido: buscar a bolinha pelo código no varejo puxava o preço de atacado do SS. Falta: confirmar rosa (CLIPON C0079?) e clip-on de R$ 280 (CP0075?); baixa de estoque por esse código.

### FIS-075 · Fiscal · P1 · ANTES-ATIVAÇÃO-FISCAL · Decisão da contadora · 22/12/2026
- Bolinhas: a NAVE usa um NCM único (9003.11.00, definido pela gerência em 19/12). No cadastro do SS só a vermelha tem esse NCM: a azul está com 9003.19.10 e as outras seis com 9003.19.90. A contadora confirmou o 9003.11.00 para plástico ou acetato.
- Nada foi alterado no tratamento: perguntar o material/NCM de cada cor antes de ativar a emissão.

### VEN-026 · Tela · P3 · Publicado em 22/12/2026, falta testar nos aparelhos da loja
- No celular, ao rolar a venda, o nome/Sair, o troféu e o "salvo" ficavam em cima do cabeçalho da venda (visto em vídeo do Synnuhê, iPhone). O cabeçalho agora para abaixo deles. Falta: conferir no iPhone real.

### VEN-027 · Vendas · P2 · Publicado em 22/12/2026, falta testar nos aparelhos da loja
- Atacado: a lista de clientes só aparece depois de digitar (2 letras ou mais, no máximo 8 nomes). Antes abria com 8 clientes e os CPF/CNPJ deles na tela. Pedido do Synnuhê, com foto.

### VEN-028 · Metas · P2 · Publicado em 22/12/2026, falta testar nos aparelhos da loja
- O troféu da meta explode uma vez só, na hora em que a meta de hoje é batida. Antes, ao entrar, a vendedora via em sequência os troféus atrasados (3 dias e a semana). Agora os atrasados são gravados sem explodir e ficam no calendário; tocar mostra de novo.
- Evidência: `testes/trofeu_meta.py`.

### VEN-029 · PIN e metas · P1 · ANTES-OPERAÇÃO-COMERCIAL · Corrigido na branch, aguardando aprovação · 23/12/2026
- Ao trocar de pessoa tocando no nome (fila, "Trocar pessoa", "Passar venda" ou gerência), a tela mudava, mas a sessão do servidor continuava com a pessoa anterior. Visto no iPhone do Synnuhê: metas da Gláucia com a sessão da Nycole, e o app dizia "sem internet".
- Agora a sessão do servidor troca junto; confirmar o PIN de uma colega (almoço, folga) continua sem trocar. As metas mostram o motivo certo.
- Trocar sem internet também deixava a colega anterior aberta no servidor: agora toda troca encerra a sessão antiga. Sem internet, o servidor fica sem ninguém reconhecido ("não verificado") até entrar de novo com o PIN; nunca com a colega anterior.
- O servidor guarda quem foi reconhecido; a venda sempre leva o nome da pessoa da tela.
- Evidência: `testes/fluxo_pin.py`, blocos de 23/12/2026: nome, Trocar pessoa, Passar venda, gerência, Sair e PIN, PIN errado, atendimento aberto, sem internet e volta, sessão vencida, dois aparelhos e vendas na fila. No código anterior, 14 verificações falham.
- Regra permanente: toda correção é testada por todos os caminhos em que a pessoa faz a mesma operação, não só pelo principal.

### FIS-074 · Fiscal · P2 · [C] · Pendente · 22/12/2026
Venda mista: óculos com lente para retirar depois e item levado na hora na mesma OS. Hoje sai um cupom só, na entrega. Confirmar com a contadora se o item levado na hora precisa de cupom no dia.

### FIS-073 · Fiscal · P1 · [C] · Pendente · 22/12/2026
NCM 9003.90.90 (partes de armação) em 128 acessórios do catálogo, inclusive sacola, estojo, flanela e limpa-lentes. Há serviços no mesmo grupo (Montagem, Conserto Mola), que podem não caber em NFC-e. Nada alterado.

## E. IMPLEMENTAÇÃO, HOMOLOGAÇÃO E OPERAÇÃO FISCAL

> **Seção permanente.** Nenhuma pendência fiscal sai daqui sem evidência. Antes de qualquer pedido de **operação comercial** ou **ativação fiscal**,
> listar ao Synnuhê tudo o que estiver aberto nesta seção. Não emitir documento real, não usar credencial de produção em teste,
> não ativar a emissão sem autorização expressa. Esta lista é controle, **não** autorização para desenvolver tudo agora.
> Não inventar classificação tributária: usar documentação oficial vigente e marcar o que depende da contabilidade ([C]).

**Coordenação (21/12/2026):** a configuração da Focus é conduzida em outra conversa do Projeto (documento privado `claude/nave-fiscal-coordenacao-homologacao.md`).
SS Ótica continua o emissor fiscal; série prevista para a NAVE: 3 (a confirmar); o código só emite NFC-e (NF-e 55 é implementação futura);
prazo de cancelamento da NFC-e no PR a validar com a contadora (o código usa 24 h). **Trabalho fiscal novo parte da `main` consolidada** (ou de `audit/correcao-integral` antes disso), nunca da `main` antiga.

**Estado geral (21/12/2026):** emissão **desligada** (`nave_config.fiscal.ativo = false`). Existe o motor de NFC-e no servidor (função `nfe`: prévia,
emitir, consultar, cancelar até 24 h com PIN da gerência; tabela `notas_fiscais`, uma nota por OS). Montador testado [L]. **Nada homologado na Focus/SEFAZ.**

**Quem faz o quê:** NAVE monta os dados da nota a partir da OS, guarda o pedido e a resposta, controla "uma nota por OS", consulta antes de reenviar
e registra quem emitiu/cancelou. **Focus NFe** gera e assina o XML com o certificado A1, transmite à SEFAZ, recebe protocolo, guarda o XML e gera DANFE/QR Code.
**Contabilidade (contadora da Litz):** regras tributárias, credenciamento, CSC. **Synnuhê:** contratar a Focus, enviar o certificado à Focus, autorizar.

### E.1 Documentos fiscais
| ID | Item | Estado | Observação |
|---|---|---|---|
| FIS-001 | NFC-e modelo 65 (varejo) | Homologação técnica feita em 22/12/2026: 24 notas autorizadas no ambiente de teste, 1 rejeição provocada e corrigida, 1 cancelamento · branch `fiscal/homologacao`, não publicada | Falta a validação da contadora |
| FIS-002 | NF-e modelo 55 (atacado, devolução, remessa a conserto/laboratório) | Não implementado | Depende de FIS-020 e [C] |
| FIS-003 | NFS-e, se aplicável | Não avaliado | Contabilidade diz se há serviço tributável |
| FIS-004 | Documento certo para cada operação da Litz | Parcial | Regras do questionário 2 da contadora; itens em aberto em FIS-050 |
| FIS-005 | Venda de produto × prestação de serviço | Não avaliado | [C] |

### E.2 Integração fiscal
| ID | Item | Estado | Observação |
|---|---|---|---|
| FIS-010 | Conta na Focus NFe e empresa emitente cadastradas (21/12/2026); contratar o plano Retail antes do fim do teste grátis | Parcial · configuração de painel, não testada pela NAVE | Synnuhê |
| FIS-011 | Ambientes separados (homologação × produção) e tokens separados no cofre do Supabase | Implementado no código · trava de produção com duas chaves na branch `fiscal/homologacao` (22/12/2026, [L], não publicada) | Tokens: só o Synnuhê cadastra. Produção exige também o segredo `FISCAL_PRODUCAO_LIBERADA` |
| FIS-012 | Certificado A1 enviado direto à Focus | Concluído no painel (21/12/2026) · não testado pela NAVE | Vencimento e renovação: privado |
| FIS-013 | Controle de vencimento do certificado + procedimento de renovação | Não implementado | Lembrete antes do vencimento |
| FIS-014 | CSC de homologação e de produção (sem derrubar o do SS) | CSCs e identificadores recebidos da contadora e cadastrados na Focus pelo Synnuhê (21/12/2026) · confirmar que coexistem com o do SS | Valores nunca no repositório |
| FIS-015 | Requisitos do PR e credenciamento do emitente | Aguardando recurso externo | Contadora |
| FIS-016 | Autorização de Uso de Sistema (UPD/Receita PR) para os modelos 65 e 55, sem encerrar a do SS Ótica | Reconhecida pela Focus em 21/12/2026 (chamado respondido "processo realizado com sucesso") · falta provar com a 1ª nota de homologação | Synnuhê / Focus |
| FIS-017 | Tokens da API da Focus: gerar novos antes do primeiro uso e guardar só no cofre do ambiente onde a função roda | Pendente | Synnuhê |

### E.3 Configuração tributária (nada presumido; tudo com [C])
| ID | Item | Estado |
|---|---|---|
| FIS-020 | Regime tributário (Simples Nacional) e CSOSN por operação | Parcial (regras da contadora no `nave_config`) · falta [C] final |
| FIS-021 | CFOP por operação (5.102 balcão; 6.108 envio a outro estado; 5.915/5.916 conserto; 5.901 laboratório a confirmar; 1.202 devolução) | Parcial · itens em aberto |
| FIS-022 | NCM por produto (revisão de cadastros: 104 itens da planilha) | Em andamento |
| FIS-023 | CST / CEST quando aplicável | Não avaliado |
| FIS-024 | ICMS, ICMS-ST, DIFAL, FCP (DIFAL não devido no Simples, texto definido pela contadora) | Parcial |
| FIS-025 | IPI, PIS, COFINS (aplicabilidade no Simples) | Não avaliado · [C] |
| FIS-026 | IBS/CBS (reforma tributária, a partir de 2027) e redução de 60% para óculos/lentes/armações (depende do Anexo IV da LC 214) | Aguardando recurso externo · [C] |
| FIS-027 | Notas técnicas vigentes e tributos aproximados (IBPT ligado no cadastro da Focus) | Pendente |

### E.4 Emissão e processamento
| ID | Item | Responsável | Estado |
|---|---|---|---|
| FIS-030 | Série e numeração (produção: série própria da NAVE, diferente da do SS; série prevista a confirmar com a contadora — referência no privado) | NAVE define / Focus numera | Aguardando [C] · não alterar a configuração sem autorização |
| FIS-031 | Geração e validação do XML contra o schema | Focus | Aceito pela Sefaz em homologação (22/12/2026) |
| FIS-032 | Assinatura digital e transmissão | Focus | Funcionando em homologação (22/12/2026) |
| FIS-033 | Protocolo, autorização, rejeição, consulta de situação | Focus + NAVE guarda | Homologado (22/12/2026) |
| FIS-034 | Armazenamento do XML autorizado e envio mensal à contadora | NAVE + Focus | XML da nota e do cancelamento guardados; botão "XML do mês" na Gestão (só gerência) implementado e testado em homologação (22/12/2026) · tela aguardando aprovação do Synnuhê; envio automático não existe |
| FIS-035 | DANFE NFC-e, QR Code, impressão e reimpressão | Focus gera · NAVE imprime | Imagem do cupom conferida e QR Code lido em 10 cupons (22/12/2026) · falta imprimir em papel na Bematech |
| FIS-036 | Entrega do documento ao consumidor (impresso/link) | NAVE | Não implementado |
| FIS-037 | Botão "Emitir cupom" na entrega da OS (com CPF na nota) | NAVE | Implementado; tela testada com a função real em homologação (22/12/2026) · falta teste no iPad |
| FIS-038 | Obter o XML de uma NFC-e emitida pelo SS Ótica e comparar com a nota montada pela NAVE (tributos, produtos, pagamentos, descontos, estrutura) | Synnuhê / contadora fornecem · Claude compara | Aguardando recurso externo |

### E.5 Cancelamentos e eventos
| ID | Item | Estado |
|---|---|---|
| FIS-040 | Cancelamento até 30 min da autorização da Sefaz (regra do PR; era 24 h da criação) com PIN da gerência | Homologado em 22/12/2026, inclusive a resposta perdida · tela também em 30 min · branch não publicada |
| FIS-041 | Fora do prazo: regularização (NPF 147/2022 e NPF DRE 38/2022), CFOP exato em aberto | Aguardando [C] |
| FIS-042 | Inutilização de numeração | Não implementado |
| FIS-043 | Carta de correção (só NF-e) | Não implementado |
| FIS-044 | Contingência (sem internet/SEFAZ fora) | Não implementado |
| FIS-045 | Devoluções, trocas, garantias, entradas e saídas, referência ao documento anterior | Não implementado · regras parciais da contadora |
| FIS-046 | Tratamento de rejeitadas e pendentes (fila "em andamento") | Homologado em 22/12/2026 |

### E.6 Integridade e recuperação fiscal
| ID | Item | Estado |
|---|---|---|
| FIS-050 | Uma nota por OS e referência idempotente por OS (reemissão ganha sufixo após cancelamento) | Implementado · [L] |
| FIS-051 | **Resultado desconhecido nunca é reenviado sem consultar a Focus antes** | Corrigido em 22/12/2026: se a consulta também falha, não reenvia · [L] e homologação |
| FIS-052 | Timeout, resposta duplicada ou atrasada, falha do banco depois da autorização | Testado em 22/12/2026 (simulado e homologação); tela não afirma mais "nada foi emitido" quando a internet cai |
| FIS-053 | Conciliação diária NAVE × Focus × caixa | Não implementado |
| FIS-054 | Quem emitiu/cancelou identificado pela sessão do servidor | Implementado na branch · [L] · depende da migração |
| FIS-055 | Preservação do histórico fiscal (sem apagar notas) | Implementado (tabela + eventos) · não homologado |
| FIS-056 | A OS no app não atualizava quando a nota era cancelada, ou emitida pela Gestão ou pela fila | Corrigido em 22/12/2026 na branch: a situação vem do servidor, sem gravar na OS · [L] `testes/fiscal_telas.py` |
| FIS-057 | Venda alterada depois da nota não gerava aviso | Corrigido em 22/12/2026 na branch: só avisa, não decide o tratamento · [L] e homologação |
| FIS-058 | Servidor aceita emitir sem sessão de PIN e com OS não entregue (só avisa) | Decisão do Synnuhê antes da produção |
| FIS-059 | Evento fiscal saía como "não verificado" mesmo com sessão válida | Corrigido em 22/12/2026 na branch · homologação (evento marcado como verificado) |
| FIS-059b | CPF digitado diferente do cadastro levava o nome de outra pessoa para a nota | Corrigido em 22/12/2026 na branch · [L] |
| FIS-059c | Reenvio simultâneo de nota recusada podia guardar dados diferentes dos enviados | Corrigido em 22/12/2026 na branch · [L] (3 de 25 antes, 0 de 25 depois) |

### E.7 Regras da Litz que precisam de validação fiscal (não mudar regra comercial para caber no fiscal)
| ID | Operação | Estado |
|---|---|---|
| FIS-060 | Armações, lentes oftálmicas, óculos completos, solares, acessórios | Pendente [C] (NCM e tributação por grupo) |
| FIS-061 | Varejo × atacado (cliente com CNPJ pode ser varejo) | Pendente |
| FIS-062 | Promoção em dobro: 2º par de valor igual ou menor, bonificado, desconto integral, voucher para retirada futura | **Pendente [C] — risco de incompatibilidade; apresentar opções ao Synnuhê** |
| FIS-063 | OS com pares A e B; armação própria do cliente | Pendente [C] |
| FIS-064 | Produtos de fabricantes diferentes; descontos por item e globais (rateio) | Montador faz o rateio [L]; validar [C] |
| FIS-065 | Pagamento parcial, entrada e saldo na entrega (nota sai na entrega, valor total) | Decisão da contadora; falta a "exceção de 2027" |
| FIS-066 | PIX (código 17 na loja, 20 na venda online), dinheiro, cartão, combinados, parcelamento, troco | Montador [L]; maquininha não integrada; validar [C] |
| FIS-067 | Cancelamento de venda, devolução, garantia, troca de lente/armação | Pendente [C] |
| FIS-068 | Laboratórios e fornecedores (remessa/retorno) | Pendente [C] |

### E.8 Integração com os outros módulos
| ID | Item | Estado |
|---|---|---|
| FIS-070 | Emissão/rejeição/cancelamento/devolução não podem duplicar financeiro nem mexer estoque indevidamente | Não verificado — exigir testes antes da ativação |
| FIS-071 | Estoque, caixa, financeiro, contas a receber, pagamentos, OS, clientes, produtos, atacado, garantias, auditoria, relatórios | Não verificado |

### E.9 Critérios para ativar a emissão fiscal (todos obrigatórios)
FIS-010, 011, 012, 014, 015 resolvidos · 5 notas de teste autorizadas em homologação e conferidas pela contadora · FIS-051/052 testados em homologação ·
FIS-062 decidido · FIS-070 testado · autorização expressa do Synnuhê. **Até lá: fiscal desligado e isolado.**

---

## I. GUARDIAN (vigilância e continuidade; Fase B autorizada em 23/12/2026)

### OPS-001 · Publicação · P1 · Os três níveis ativos e provados em 23/12/2026
- **Defeito comprovado:** o `rodar-tudo.sh` passava cada teste por `| tail`; com uma regra fiscal quebrada de propósito, 3 testes reprovaram e o roteiro terminou com código 0. O GitHub Pages publicava todo push na `main`, sem teste, e a `main` não tinha proteção.
- **Três níveis:** (1) `testes/portao.py` termina com erro se algo reprova; (2) a `main` exige pull request com a verificação `portao`, sem push forçado nem exclusão; (3) o job `publicar` de `.github/workflows/portao.yml` só roda depois de `portao` e `pacote`.
- **Regra da `main`** (revisada em 23/12/2026): pull request obrigatório, 0 aprovações de outra pessoa, verificação `portao` (GitHub Actions) aprovada e branch atualizada; sem push forçado, sem exclusão, sem exceções. Junta por merge ou squash; rebase fica de fora para todo commit da `main` ter passado pelo portão.
- **Provas da regra (23/12/2026, 13h58 a 14h05):** push direto na `main` com commit vazio recusado (GH013); pull request 4, com falha inofensiva, bloqueado enquanto o teste rodava e depois de reprovado, por merge e por squash; pull request 3, só documentação, aprovado e integrado sem revisor (`4e603ce`). Push forçado e exclusão estão bloqueados na configuração; não foram tentados, por segurança.
- **Não coberto pela regra:** migrações e Edge Functions do Supabase, que não passam pelo GitHub.
- **Se a regra travar tudo:** só o Synnuhê, pelo procedimento RB-09 do manual de emergência (documento privado). Nenhuma conversa desliga a regra.
- **Volta rápida:** Actions > "Voltar versão". Estável de referência: `c67c12f` (22/12/2026 23:09).
- **Nível 3 ativo:** Pages > Source = GitHub Actions desde 23/12/2026 (feito pelo Synnuhê). Primeira publicação pelo caminho novo às 16h20, `29c5818`, versão `2026-12-23 14:40`; 12 arquivos no ar iguais aos da `main`; app, Gestão e Painel sem erro em Chrome e Safari, e o app abrindo sem internet. Num ramo de ensaio com teste reprovado, `pacote` e `publicar` não rodaram (rodada 51417329859).
- **Falta ensaiar** o "Voltar versão". O job `publicar` reprova se a fonte do Pages voltar a ser a branch.
- **Risco residual:** quem tem a conta de dono pode desligar a regra. Os testes do banco isolado exigem réplica local e aparecem como NAO EXECUTADO.

### OPS-002 · Vigilância · P1 · Testado em homologação, aguardando autorização para o principal · 23/12/2026
- Sinal de vida do banco, da venda, da impressão e da cópia do SS: `supabase/propostas/PROPOSTA_20261223_guardian_sinal_de_vida.sql` (branch `guardian/sinal-de-vida`). Teste: `testes/guardian_banco.py`.

### SS-003 · Integrações · P1 (alta) · Aplicado e vendas recuperadas em 28/12/2026; falta a rotina automática usar o modo completo · 30/12/2026
- **28/12/2026:** importador aplicado no banco principal com autorização. As vendas de 10 a 28/12 foram conferidas e batem com o SS, sem duplicar e sem alterar as antigas. Código no pull request 13, ainda não integrado.
- **Falta:** o ajuste de brinde com quantidade não visível (branch `guardian/ss-brinde`, **não aplicado**, sem prova em homologação) e trocar a rotina automática. O texto abaixo é o histórico de 23/12.
- **O quê:** 443 vendas do SS (8 de 10/12 e 435 de 11 a 22/12) estão sem itens e sem formas de pagamento.
- **Causa:** a rotina de hora em hora lê só o texto visível da lista do SS. Itens e pagamentos vêm na mesma página, em abas fechadas. Não houve perda na origem nem erro de gravação.
- **Impacto:** Gestão mostra recebido, formas de pagamento, categorias, fabricantes, % com lente, giro, reposição e "mais vendidos" incompletos desde 10/12. Total vendido e valor por vendedora estão certos.
- **Como:** branch `guardian/ss-importacao` (`fonte/integracao-ss/le_vendas_ss.js`, `PROPOSTA_20261223_ss_importacao_completa.sql`, `testes/ss_importacao.py`). Venda existente nunca é alterada; soma que não fecha vai para conferência.

### FIS-034b · Fiscal · Resolvida em 23/12/2026
- A tela "XML do mês" foi ao ar em 22/12 sem aprovação registrada. **Como:** o commit fiscal `8aa823c` (15h28) foi feito na mesma linha de trabalho da venda; a publicação das 22h29 (`0420c3a`) levou tudo o que havia na linha, e a lista mostrada ao Synnuhê só falava da venda. Nenhuma verificação comparava o que ia junto.
- **Decisão do Synnuhê (23/12/2026):** preservar a tela. Emissão fiscal real continua desligada.
- **Processo corrigido:** verificação `liberacoes` do portão (`testes/liberacoes.json`): área fiscal, `fluxo.js` da Gestão e segurança só passam com a autorização registrada para o conteúdo exato. Prova negativa inclui este caso.

### OPS-004 · Homologação · P1 · NAVE TESTE no ar desde 28/12/2026, com o pull request 12; falta o teste do Synnuhê nos aparelhos · 30/12/2026
- **O que é:** cópia isolada do app, da Gestão, do Painel e da Impressora para testar pull requests nos aparelhos da loja, sem publicar no app oficial. Procedimento no `CLAUDE.md`.
- **Feito em 28/12/2026:** repositório `nave-homolog` com Pages por GitHub Actions. **Falta:** senha e PINs de teste definidos pelo Synnuhê; primeira rodada do roteiro.
- **Limitação:** a impressão de teste usa a página "Impressora" no Chrome do PC. O programa de impressão instalado no PC não é exercitado.
- **Banco no GitHub Actions:** `testes/banco/ci.sh` e `portas.sql` provados em banco local vazio (passa na estrutura atual; barra 4 falhas plantadas). Ligar ao portão depende de autorização e do Secret `NAVE_ESTRUTURA`.

## F. EVOLUÇÕES FUTURAS (não fazer sem autorização)
- **SEG-030** Tela de revogação de sessões/pessoas/aparelhos e desbloqueio de PIN na Gestão.
- **SEG-031** Login reforçado da gerência (alternativa C: conta pessoal + 2º fator) — direção futura aprovada, não autorizada.
- **SEG-032** Cadastro criptográfico de aparelhos (impede copiar token + id de aparelho) — exige autorização específica.
- **VEN-030** Selo "autor não verificado" nas telas de comissão/OS da gerência.
- **BD-030** Testes automáticos de valores (soma da nota = total da venda) antes de cada publicação.
- **WA-001** WhatsApp Business (API oficial da Meta) ligado à NAVE — **não iniciado**; falta obter/configurar a API (número comercial, cadastro empresarial, webhooks,
  modelos de mensagem, consentimento/LGPD, controle de custo). Usos previstos: orçamentos, receitas recebidas, confirmação de pedido, pendências, aviso de óculos prontos,
  saldos, documentos fiscais, pós-venda, garantias, histórico por cliente, IA. **Regra da Litz:** venda com dois pares não avisa "óculos prontos" enquanto só um estiver pronto.
  Ausência não é defeito nem bloqueia a consolidação.

## G. REGRAS PERMANENTES DO BANCO (não violar)
- **BD-020** Migração **nunca** grava PIN, senha, chave, token ou resumo de credencial. Esses valores entram pelo painel ou por função com sessão de gerência.
- **BD-021** Todo ambiente novo criado a partir do histórico (branch, projeto de teste, restauração para teste) roda primeiro
  `testes/homolog/neutraliza_credenciais_herdadas.sql` (trava contra o projeto principal). **Nunca** rodar no principal nem numa restauração legítima do banco original.
- **BD-022** Projetos/branches novos do Supabase nascem com permissões padrão mais fechadas que as do projeto principal: copiar as permissões do principal
  antes de testar (ver `testes/homolog/`), e conferir com a impressão digital (`testes/homolog/impressao_digital.sql` + `compara_fp.py`).
- **BD-023** Não reescrever o histórico de migrações do banco principal.

## H. HISTÓRICO (concluídas, com evidência)
- **VEN-031 (30/12/2026):** preços de varejo das bolinhas vermelha, preta e marrom atualizados a pedido e com autorização do Synnuhê (valores no documento privado e no código). Só `DOTS` em `venda.src.html`; atacado, clip-ons e demais bolinhas sem mudança. Testes `acessorios` e `venda-cancelada` com os preços novos; tela Mais registrada em `mudancas-aprovadas.json`.
- **CONSOLIDAÇÃO DA AUDITORIA (21/12/2026, 17h42–18h00, autorizada pelo Synnuhê):**
  - Pré-condições: cópia própria COMPLETA e VALIDADA (17h13); último backup automático do Supabase 21/12 03:33 UTC; produção conferida sem mudanças.
  - Ponto de recuperação: branch `recuperacao/pre-consolidacao-2026-12-21` = d8e91e3 (o proxy da sessão não permitiu publicar a tag; a tag ficou só local).
  - Funções: cópia das 6 publicadas guardada fora do repositório (iguais à d8e91e3); publicadas nfe v8, ia-chat v18, ia-voz v5, ia-gestao v4, ia-receita v3,
    com código idêntico ao homologado; CORS 200 nas cinco. `litzcam-upload` não foi mexida.
  - `main` = 6a10cb3 (avanço direto, sem reescrever histórico); GitHub Pages publicado; versão no ar `2026-12-21 16:10`; app, Gestão e Painel abrindo.
  - Aparelho em uso confirmou o build novo (`app_versao`) antes da migração (BD-011).
  - Migração de segurança aplicada no principal: estrutura idêntica à homologada (1.113 itens; só `pg_net` difere, existe só na branch);
    87 → 90 tabelas (3 novas: sessões, perfis, tentativas), 341.631 → 341.639 linhas (7 perfis + 1 registro de migração), nenhuma tabela/linha perdida;
    `pessoas_pin` sem sal/hash para os aparelhos; 18 portas da gerência; nenhuma função escondida aberta; conferência de versão das OS ligada;
    fiscal desligado (série 3); 79 migrações.
  - Pós-implantação: PIN de funcionária no app → sessão no servidor e autoria verificada (17h59); PIN da gerência na Gestão → sessão de gerência (18h00);
    0 PIN errado, 0 venda recusada.
- **VEN-001** (21/12/2026) Implantado com a consolidação (testes T11/T12/T14/T15; navegador 17/17; transição 10/10 [HA]).
- **BD-011** (21/12/2026) Versão conferida pelo evento `app_versao` antes da migração.
- **VEN-001** corrigido na branch (21/12/2026, testes T11/T12/T14 + navegador 17/17 [HA]) — vai para o Histórico só depois da consolidação na `main`.
- **BD-002** (21/12/2026) Desfazer da migração restaura exatamente funções e permissões — ver seção A.
- **BD-001 / BD-003 / BD-004** (21/12/2026) Homologação na branch `homolog-auditoria`: ciclo da migração, testes pela API (24/24) e no navegador (17/17),
  matriz de compatibilidade e sequência de implantação — ver seção A. Scripts em `testes/homolog/`.
- **BD-010 (cópia própria)** (21/12/2026) Cópia COMPLETA e VALIDADA no PC do Synnuhê — ver seção B.
- **AUD-F1/F2/F3** (20/12/2026) Correções das Fases 1–3 na branch `audit/correcao-integral` (sincronização sem pular registros, número de OS, XSS, PIN no servidor,
  portas da gerência, versão da OS, nota fiscal, impressão assinada) — evidência: `sh testes/rodar-tudo.sh` (todas as suítes) e relatórios no Projeto.
  **Implantação ainda pendente** (BD-001, BD-010, BD-011).
