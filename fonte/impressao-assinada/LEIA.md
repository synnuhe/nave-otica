# Impressão da loja — atualização assinada (proposta da auditoria, 21/12/2026)

**Situação hoje (IMP-01):** o programa do PC da loja (`nave-impressoras.ps1`) baixa uma versão nova de `app.navelitz.com.br` a cada 10 min.
Para trocar, confere só o número da versão e se o arquivo tem mais de 2.000 caracteres. Depois **executa** essa versão sem nenhuma verificação.
Quem conseguir publicar no site executa programa no PC da loja, que é o mesmo PC das câmeras. "Publicar no site" quer dizer: acesso ao GitHub, a um computador onde o Claude publica, ao domínio ou ao DNS.

## Como fica
1. **Chave privada:** gerada uma vez pelo Synnuhê, no computador dele, e guardada **fora** do repositório e da nuvem. Exemplos: pendrive cifrado, gerenciador de senhas.
   - A **chave pública** vai dentro do iniciador.
2. **Iniciador (`inicia-nave-impressoras.ps1`):** é o único arquivo de confiança no PC da loja, instalado uma vez.
   - **Antes de cada execução**, confere a assinatura RSA-SHA256 do manifesto e o sha256 e o tamanho do programa. Se não bater, **não executa**.
   - **Atualização:** baixa manifesto, assinatura e programa e confere tudo antes de mexer em qualquer arquivo.
   - Aceita só **versão maior que a maior já vista** (anti-downgrade e anti-repetição).
   - Guarda a versão anterior e troca os arquivos de forma atômica.
3. **Atualização interrompida** (queda de energia, internet): na próxima partida o programa não confere. Como há atualização pendente, o iniciador volta para a anterior, que é assinada, e tenta a nova no ciclo seguinte.
4. **Versão nova com defeito:** se cair 3 vezes em menos de 2 minutos, o iniciador volta para a anterior e marca a nova como ruim. Ela nunca é reinstalada. Com 5 minutos no ar, a versão é confirmada.
5. **Programa principal:** quando roda pelo iniciador (`NAVE_INICIADOR=1`), não se atualiza sozinho. Sem o iniciador, continua como hoje (compatível).

## Publicar uma versão (no computador do Synnuhê)
```
python3 fonte/impressao-assinada/assinar.py --chave /caminho/seguro/privada.pem --versao 3 fonte/publico/nave-impressoras.ps1 saida/
```
Publique juntos, em `app.navelitz.com.br/impressoras/`: `nave-impressoras.ps1`, `atual.json` e `atual.json.sig`.

## Transição (uma vez)
1. Gerar o par de chaves real. Rodar `assinar.py --chave-publica-xml publica.pem` e colar o resultado no lugar de `__CHAVE_PUBLICA_XML__`.
2. Assinar a versão atual. No PC da loja, instalar o iniciador no lugar do programa na tarefa de início do Windows. Fazer isso pessoalmente, porque o mecanismo antigo não é confiável para trazer o iniciador.
3. Conferir o `iniciador.log` e testar com um pacote adulterado: tem de aparecer "NAO EXECUTA" ou "atualizacao recusada".

## Testes
- `python3 fonte/impressao-assinada/teste_assinatura.py` testa a referência em Python, com chaves **fictícias** criadas numa pasta temporária. São 18 verificações:
  - adulteração do script, do manifesto e da assinatura;
  - outra chave, downgrade, repetição;
  - queda no meio da gravação, versão que falha e confirmação.
- **O `.ps1` não foi executado** (este ambiente não tem PowerShell). O teste no Windows faz parte da homologação: repetir os mesmos casos com uma chave fictícia.
