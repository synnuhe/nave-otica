-- NÃO APLICADA no banco principal (28/12/2026): espera autorização específica do Synnuhê.
-- Brinde (valor unitário zero) cuja quantidade não aparece na leitura de tela passa a entrar com a quantidade em branco.
-- Hoje a importação inteira é recusada nesse caso. Item com valor e sem quantidade continua recusado. Só troca uma condição; não toca em dado.
-- Desfazer: a mesma troca com a e b invertidos (PROPOSTA_20261228_ss_brinde_DESFAZER.sql).
do $x$
declare d text := pg_get_functiondef('public.ss_importa_completa(text,text,text)'::regprocedure);
  a text := 'where i->>''qtd'' is null or i->>''unit'' is null';
  b text := 'where (i->>''qtd'' is null and (i->>''unit'')::numeric is distinct from 0) or i->>''unit'' is null';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'trecho esperado não encontrado uma única vez'; end if;
  execute replace(d, a, b);
end $x$;
