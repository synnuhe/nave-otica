-- Desfaz PROPOSTA_20261228_ss_brinde_sem_quantidade.sql. Só troca a condição de volta; não toca em dado.
do $x$
declare d text := pg_get_functiondef('public.ss_importa_completa(text,text,text)'::regprocedure);
  b text := 'where i->>''qtd'' is null or i->>''unit'' is null';
  a text := 'where (i->>''qtd'' is null and (i->>''unit'')::numeric is distinct from 0) or i->>''unit'' is null';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'trecho esperado não encontrado uma única vez'; end if;
  execute replace(d, a, b);
end $x$;
