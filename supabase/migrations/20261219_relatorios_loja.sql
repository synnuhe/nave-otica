-- 19/12/2026: relatório diário da loja (câmeras) guardado na NAVE; leitura só com PIN do Synnuhê ou da Rúbia
create table if not exists public.relatorios_loja (
  dia date primary key,
  clientes int,
  titulo text,
  texto text not null,
  pdf_nome text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.relatorios_loja enable row level security;
revoke all on public.relatorios_loja from anon, authenticated;

create or replace function public.salvar_relatorio_loja(p_dia date, p_clientes int, p_titulo text, p_texto text, p_pdf text default null)
returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if p_texto is null or length(p_texto) < 50 then return 'texto vazio'; end if;
  insert into public.relatorios_loja(dia, clientes, titulo, texto, pdf_nome)
  values (p_dia, p_clientes, p_titulo, p_texto, p_pdf)
  on conflict (dia) do update set clientes = excluded.clientes, titulo = excluded.titulo, texto = excluded.texto, pdf_nome = excluded.pdf_nome, atualizado_em = now();
  return 'ok';
end $$;
revoke execute on function public.salvar_relatorio_loja(date, int, text, text, text) from public, anon, authenticated;

create or replace function public.ges_relatorio_loja(p_por text, p_pin text, p_dia date default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare d date; r record;
begin
  if not public.tem_acesso() then return jsonb_build_object('erro', 'acesso'); end if;
  if not public._ger_pin_ok(p_por, p_pin) then return jsonb_build_object('erro', 'pin'); end if;
  d := coalesce(p_dia, (select max(dia) from public.relatorios_loja));
  select * into r from public.relatorios_loja where dia = d;
  return jsonb_build_object(
    'dias', (select coalesce(jsonb_agg(jsonb_build_object('dia', dia, 'clientes', clientes) order by dia desc), '[]') from (select dia, clientes from public.relatorios_loja order by dia desc limit 60) x),
    'dia', d, 'clientes', r.clientes, 'titulo', r.titulo, 'texto', r.texto, 'pdf', r.pdf_nome, 'em', r.atualizado_em);
end $$;
revoke execute on function public.ges_relatorio_loja(text, text, date) from public, anon;
grant execute on function public.ges_relatorio_loja(text, text, date) to authenticated;
