-- Desfaz a importação completa. Remove SÓ o que ela criou: itens, pagamentos e vendas marcados com "lote" por esta função.
-- Os dados continuam no SS e podem ser lidos de novo. Nada anterior é tocado.
delete from public.ss_vendas_itens where dados ? 'lote';
delete from public.ss_vendas_pagamentos where dados ? 'lote';
delete from public.ss_vendas where dados->>'fonte' = 'lista_ss_completa';
drop function if exists public.ss_saude(timestamptz);
drop function if exists public.ss_importa_completa(text,text,text);
drop table if exists public.ss_rodadas;
drop table if exists public.ss_reconciliacao;
