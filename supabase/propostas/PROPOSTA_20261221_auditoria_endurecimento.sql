-- ============================================================================================
-- PROPOSTA DA AUDITORIA (20/12/2026) — NÃO APLICADA NO BANCO. Aplicar só depois de revisão do Synnuhê.
-- Nome com prefixo PROPOSTA_ para não ser confundida com migração já aplicada.
-- Nada aqui apaga dados. Tudo é reversível (o bloco "DESFAZER" no fim volta ao estado de 20/12/2026).
-- Conferido contra o banco real só por leitura (pg_policies / pg_proc em 20/12/2026); não foi executado.
-- ============================================================================================
begin;

-- SEG-05 · funções sem search_path fixo (alerta do Supabase "function_search_path_mutable")
alter function public._func_id(text) set search_path = '';
alter function public._litzcam_ref(text, date) set search_path = '';

-- SEG-04 · folgas e escala de almoço do mês são definidas pela gerência (RPCs escala_salvar_folgas /
-- escala_salvar_almoco, com PIN). Hoje a política "ALL" deixa qualquer aparelho logado gravar/apagar
-- direto pela API, sem PIN. O app e a Gestão só LEEM essas tabelas (conferido no código em 20/12/2026).
drop policy if exists escala_folga_acesso on public.escala_folga;
create policy escala_folga_ler on public.escala_folga for select to authenticated using ((select public.tem_acesso()));
drop policy if exists escala_almoco_acesso on public.escala_almoco;
create policy escala_almoco_ler on public.escala_almoco for select to authenticated using ((select public.tem_acesso()));

-- SEG-04 · pedido de troca: a funcionária cria o pedido (POST direto, usado pelo app), mas só a gerência decide
-- (RPC escala_decidir, com PIN). Hoje qualquer aparelho pode mudar o status do próprio pedido para "aprovada".
drop policy if exists escala_trocas_acesso on public.escala_trocas;
create policy escala_trocas_ler on public.escala_trocas for select to authenticated using ((select public.tem_acesso()));
create policy escala_trocas_pedir on public.escala_trocas for insert to authenticated
  with check ((select public.tem_acesso()) and (status = 'pendente' or (tipo = 'almoco' and status = 'feita')));
  /* troca de almoço no dia é registrada já como "feita" pelo app (regra de 16/12/2026: almoço troca entre elas, fica registrado) */

-- (escala_almoco_dia continua aberta: o app grava a troca de almoço do dia direto — ver venda.src.html.)

commit;

-- ---------------------------------- DESFAZER -------------------------------------------------
-- begin;
-- drop policy if exists escala_folga_ler on public.escala_folga;
-- create policy escala_folga_acesso on public.escala_folga for all to authenticated using (tem_acesso()) with check (tem_acesso());
-- drop policy if exists escala_almoco_ler on public.escala_almoco;
-- create policy escala_almoco_acesso on public.escala_almoco for all to authenticated using (tem_acesso()) with check (tem_acesso());
-- drop policy if exists escala_trocas_ler on public.escala_trocas; drop policy if exists escala_trocas_pedir on public.escala_trocas;
-- create policy escala_trocas_acesso on public.escala_trocas for all to authenticated using (tem_acesso()) with check (tem_acesso());
-- alter function public._func_id(text) reset search_path; alter function public._litzcam_ref(text, date) reset search_path;
-- commit;
