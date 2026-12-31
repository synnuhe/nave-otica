-- Desfaz PROPOSTA_20261228_ss_brinde_sem_quantidade.sql. Não apaga nem altera venda, item ou pagamento.
-- Brindes que entraram em branco CONTINUAM gravados, com os valores certos. Enquanto existir algum, a parte 2 (Estoque) fica como está:
-- voltar a contagem antiga faria a Gestão mostrar 1 unidade inventada. Sem nenhum em branco, volta tudo ao texto original.
-- Efeito de desfazer: a cópia de um período com brinde sem quantidade volta a ser recusada inteira (DADOS_AUSENTES), sem gravar nada.
do $x$
declare d text := pg_get_functiondef('public.ss_importa_completa(text,text,text)'::regprocedure); e text := pg_get_functiondef('public.ges_estoque()'::regprocedure);
  b text := 'where i->>''qtd'' is null or i->>''unit'' is null';
  a text := 'where (i->>''qtd'' is null and ((i->>''unit'')::numeric is distinct from 0 or (i->>''total'')::numeric is distinct from 0)) or i->>''unit'' is null';
  f text := 'sum(coalesce(qtd,1)) filter'; c text := 'sum(coalesce(qtd,0)) filter';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 or (length(e) - length(replace(e, c, ''))) / length(c) <> 1 then raise exception 'trecho esperado não encontrado uma única vez'; end if;
  execute replace(d, a, b);
  if exists (select 1 from public.ss_vendas_itens where qtd is null) then raise notice 'Estoque mantido: há brinde com quantidade em branco'; else execute replace(e, c, f); end if;
end $x$;
