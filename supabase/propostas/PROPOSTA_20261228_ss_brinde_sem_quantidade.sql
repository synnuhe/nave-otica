-- NÃO APLICADA no banco principal: espera autorização específica do Synnuhê (31/12/2026).
-- Brinde cuja quantidade não aparece na leitura de tela entra com a quantidade EM BRANCO, nunca com um número inventado.
-- 1) Importador: só aceita quantidade em branco quando o valor unitário E o total são zero. Qualquer valor comercial sem quantidade continua recusado.
-- 2) Gestão > Estoque: hoje conta quantidade em branco como 1 unidade (giro, "Mais vendidos", "Repor"). Passa a contar 0. Em 31/12/2026 não há item em branco, então nenhum número muda.
-- Pode ser reaplicada depois do desfazer, mesmo que a parte 2 tenha ficado.
-- Não toca em venda, item, pagamento, estoque nem comissão. Desfazer: PROPOSTA_20261228_ss_brinde_DESFAZER.sql
do $x$
declare d text := pg_get_functiondef('public.ss_importa_completa(text,text,text)'::regprocedure); e text := pg_get_functiondef('public.ges_estoque()'::regprocedure);
  a text := 'where i->>''qtd'' is null or i->>''unit'' is null';
  b text := 'where (i->>''qtd'' is null and ((i->>''unit'')::numeric is distinct from 0 or (i->>''total'')::numeric is distinct from 0)) or i->>''unit'' is null';
  c text := 'sum(coalesce(qtd,1)) filter'; f text := 'sum(coalesce(qtd,0)) filter';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 or (length(e) - length(replace(replace(e, c, ''), f, ''))) / length(c) <> 1 then raise exception 'trecho esperado não encontrado uma única vez'; end if;
  execute replace(d, a, b); execute replace(e, c, f);
end $x$;
