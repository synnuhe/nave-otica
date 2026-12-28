# Testes do banco em ambiente isolado

Os testes de segurança rodam num **Postgres local** (`nave_teste`), com a **estrutura** copiada do banco real
(tabelas, funções, políticas, permissões) e **só dados fictícios**. Nada aqui conecta no Supabase.

1. Exportar a estrutura (só leitura) com as duas consultas de `exporta_estrutura.sql`, salvando o texto de cada uma em
   `tabelas.sql` e `funcoes.sql` numa pasta FORA do repositório (o repositório é público).
2. Nessa pasta: `python3 prepara.py` (gera `replica.sql`), depois criar o banco e carregar:
   `createdb nave_teste && psql -d nave_teste -f base_supabase.sql && python3 carrega.py`.
3. (CI) `testes/banco/ci.sh` faz tudo sozinho a partir do Secret `NAVE_ESTRUTURA` e confere `portas.sql`. Ainda NÃO ligado ao GitHub Actions: aguarda autorização.
4. Na raiz do repositório: `python3 testes/banco/teste_seguranca.py` (use `--antes` para ver só as falhas do banco atual).

O teste mostra as falhas no banco como está hoje, aplica a proposta duas vezes (deve dar o mesmo resultado),
confere bloqueios, faz a varredura de todas as funções da gerência, a concorrência das OS e o "desfazer".
