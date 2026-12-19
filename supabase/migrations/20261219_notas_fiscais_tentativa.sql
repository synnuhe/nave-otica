-- 19/12/2026: fila de reenvio do cupom (internet, Focus ou Sefaz fora): conta as tentativas
alter table public.notas_fiscais add column if not exists tentativa integer not null default 0;
create index if not exists notas_fiscais_fila on public.notas_fiscais(status, atualizado_em) where status in ('enviando','erro_envio','processando_autorizacao');
