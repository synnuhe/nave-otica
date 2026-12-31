-- Desfaz PROPOSTA_20261231_ss_aviso_leitura.sql: a função volta ao texto original. Não toca em dado.
do $x$
declare d text := pg_get_functiondef('public._ss_situacao(timestamptz)'::regprocedure);
  b text := 'ok_ := greatest(ok_, (select max(i.quando) from public.ss_importacoes i where i.fonte = ''vendas_lista'' and i.quando <= agora), (select (c.valor->>''em'')::timestamptz from public.nave_config c where c.chave = ''ss_painel'' and (c.valor->>''em'')::timestamptz <= agora));' || chr(10) || '  ';
begin
  if (length(d) - length(replace(d, b, ''))) / length(b) <> 1 then raise exception 'trecho esperado não encontrado uma única vez'; end if;
  execute replace(d, b, '');
end $x$;
