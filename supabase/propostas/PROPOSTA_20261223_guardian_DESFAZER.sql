-- Desfaz a proposta do Guardian por inteiro. Não toca em nenhuma tabela da NAVE. Nada de venda se perde.
select cron.unschedule(jobid) from cron.job where jobname in ('guardian-batida','guardian-limpeza');
drop function if exists public.guardian_saude();
drop schema if exists guardian cascade;
-- As extensões pg_cron e pg_net ficam instaladas, sem uso, para não derrubar algo que outra frente tenha criado depois.
-- Se nada mais usar (select * from cron.job; deve vir vazio):  drop extension pg_cron; drop extension pg_net;
