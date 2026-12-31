-- Desfaz a importação completa. Remove SÓ o que ela criou: itens, pagamentos e vendas marcados com "lote" por esta função.
-- Os dados continuam no SS e podem ser lidos de novo. Nada anterior é tocado.
delete from public.ss_vendas_itens where dados ? 'lote';
delete from public.ss_vendas_pagamentos where dados ? 'lote';
delete from public.ss_vendas where dados->>'fonte' = 'lista_ss_completa';
update public.ss_clientes c set n_vendas = x.n, total_vendas = x.t, ultima_venda = x.u
from (select distinct on (y->>'id') y->>'id' id, (y->>'n')::int n, (y->>'t')::numeric t, (y->>'u')::timestamptz u from public.ss_rodadas r, jsonb_array_elements(r.clientes_antes) y order by y->>'id', r.id) x where c.ss_id::text = x.id;
drop function if exists public.ss_situacao();
drop function if exists public._ss_situacao(timestamptz);
drop function if exists public.ss_importa_entrada(text,text,text);
drop function if exists public.ss_entrega(text,text);
drop function if exists public.ss_abre_entrada();
drop table if exists public.ss_entrada;
drop function if exists public.ss_saude(timestamptz);
drop function if exists public.ss_importa_completa(text,text,text);
drop table if exists public.ss_rodadas;
drop table if exists public.ss_reconciliacao;
