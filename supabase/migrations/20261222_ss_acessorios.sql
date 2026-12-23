-- Aplicada no projeto principal em 22/12/2026 (ss_acessorios_lista_leitura). Lista de acessórios para a venda rápida por código.
-- Só leitura. Mesma regra de acesso da ss_busca_produtos. Ordem: mais vendidos nos últimos 12 meses.
-- Ficam fora da lista de venda (continuam no catálogo): máquinas e insumos do laboratório, recibo e comissão.
create or replace function public.ss_acessorios()
 returns table(ref text, descricao text, preco numeric, un text, grupo text, vendas bigint)
 language plpgsql stable security definer set search_path to ''
as $function$
begin
  if not public.tem_acesso() then return; end if;
  return query
  with v as (select i.ref r, count(distinct i.venda) n from public.ss_vendas_itens i where i.data >= current_date - 365 group by i.ref)
  select p.ref, p.descricao, p.preco, coalesce(p.dados->>'unidade','UN'), p.grupo, coalesce(v.n,0)
  from public.ss_produtos p left join v on v.r = p.ref
  where coalesce(p.ativo,true) and p.grupo = 'Acessórios'
    and coalesce(p.dados->>'ncm','') !~ '^(84|85|9031|8203|3919|3926)'
    and p.descricao !~* '(recibo|comiss)'
  order by coalesce(v.n,0) desc, p.descricao, p.ref;
end $function$;
revoke all on function public.ss_acessorios() from public, anon;
grant execute on function public.ss_acessorios() to authenticated, service_role;
