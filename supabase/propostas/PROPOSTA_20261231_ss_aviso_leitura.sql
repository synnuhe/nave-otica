-- NÃO APLICADA no banco principal: espera autorização específica do Synnuhê (31/12/2026).
-- A faixa da Gestão "Vendas do SS desatualizadas" só reconhecia a cópia completa e dava ALARME FALSO quando a cópia simples (de hora em hora) estava em dia.
-- Passa a contar também a última leitura boa da cópia simples. Só leitura; não muda venda nem número. Desfazer: PROPOSTA_20261231_ss_aviso_DESFAZER.sql
do $x$
declare d text := pg_get_functiondef('public._ss_situacao(timestamptz)'::regprocedure); a text := 'select * into u from public.ss_rodadas z where z.em <= agora order by z.id desc limit 1;';
  b text := 'ok_ := greatest(ok_, (select max(i.quando) from public.ss_importacoes i where i.fonte = ''vendas_lista'' and i.quando <= agora), (select (c.valor->>''em'')::timestamptz from public.nave_config c where c.chave = ''ss_painel'' and (c.valor->>''em'')::timestamptz <= agora));' || chr(10) || '  ';
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 or position('vendas_lista' in d) > 0 then raise exception 'trecho esperado não encontrado uma única vez'; end if;
  execute replace(d, a, b || a);
end $x$;
