-- 20/12/2026: pasta Litz Cam (Gestão › Relatórios): PDFs dos relatórios das câmeras (diário, semanal, mensal).
-- Leitura e envio manual só com o PIN do Synnuhê ou da Rúbia. Envio automático do PC pela função litzcam-upload.
create table if not exists public.litzcam (
  id bigserial primary key,
  tipo text not null check (tipo in ('dia','semana','mes')),
  ref date not null,               -- dia: o dia do relatório; semana: o domingo da semana; mes: dia 1º do mês a que se refere
  nome text not null,              -- nome do arquivo PDF
  pdf_b64 text not null,
  bytes int,
  origem text not null default 'manual',
  por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (tipo, ref, nome)
);
alter table public.litzcam enable row level security;
revoke all on public.litzcam from anon, authenticated;
create index if not exists litzcam_ref on public.litzcam (ref);

create or replace function public._litzcam_ref(p_tipo text, p_ref date) returns date language sql immutable as $$
  select case p_tipo
    when 'semana' then p_ref + ((7 - extract(isodow from p_ref)::int) % 7)   -- o domingo daquela semana
    when 'mes' then date_trunc('month', p_ref)::date
    else p_ref end $$;

create or replace function public.ges_litzcam_mes(p_por text, p_pin text, p_mes date)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare a date := date_trunc('month', p_mes)::date; b date := (date_trunc('month', p_mes) + interval '1 month - 1 day')::date;
begin
  if not public.tem_acesso() then return jsonb_build_object('erro', 'acesso'); end if;
  if not public._ger_pin_ok(p_por, p_pin) then return jsonb_build_object('erro', 'pin'); end if;
  return jsonb_build_object('mes', a,
    'pdfs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'tipo', tipo, 'ref', ref, 'nome', nome, 'bytes', bytes, 'origem', origem, 'em', atualizado_em) order by ref, tipo, atualizado_em desc), '[]')
             from public.litzcam where ref between a and b),
    'textos', (select coalesce(jsonb_agg(jsonb_build_object('dia', dia, 'clientes', clientes, 'titulo', titulo) order by dia), '[]')
             from public.relatorios_loja where dia between a and b),
    'meses', (select coalesce(jsonb_agg(distinct to_char(m, 'YYYY-MM')), '[]') from (select date_trunc('month', ref) m from public.litzcam union select date_trunc('month', dia) from public.relatorios_loja) x));
end $$;

create or replace function public.ges_litzcam_pdf(p_por text, p_pin text, p_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r record;
begin
  if not public.tem_acesso() then return jsonb_build_object('erro', 'acesso'); end if;
  if not public._ger_pin_ok(p_por, p_pin) then return jsonb_build_object('erro', 'pin'); end if;
  select id, nome, pdf_b64 into r from public.litzcam where id = p_id;
  if not found then return jsonb_build_object('erro', 'nao achei'); end if;
  return jsonb_build_object('id', r.id, 'nome', r.nome, 'pdf', r.pdf_b64);
end $$;

create or replace function public.ges_litzcam_salvar(p_por text, p_pin text, p_tipo text, p_ref date, p_nome text, p_pdf text)
returns text language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare n int;
begin
  if not public.tem_acesso() then return 'acesso'; end if;
  if not public._ger_pin_ok(p_por, p_pin) then return 'pin'; end if;
  if p_tipo not in ('dia','semana','mes') or p_ref is null then return 'dados'; end if;
  if p_pdf is null or left(p_pdf, 6) <> 'JVBERi' then return 'não é PDF'; end if;   -- base64 de "%PDF-"
  n := (length(p_pdf) * 3) / 4;
  if n > 15000000 then return 'PDF grande demais (máx. 15 MB)'; end if;
  insert into public.litzcam (tipo, ref, nome, pdf_b64, bytes, origem, por)
  values (p_tipo, public._litzcam_ref(p_tipo, p_ref), coalesce(nullif(trim(p_nome), ''), 'relatorio.pdf'), p_pdf, n, 'manual', p_por)
  on conflict (tipo, ref, nome) do update set pdf_b64 = excluded.pdf_b64, bytes = excluded.bytes, origem = 'manual', por = excluded.por, atualizado_em = now();
  return 'ok';
end $$;

create or replace function public.ges_litzcam_excluir(p_por text, p_pin text, p_id bigint)
returns text language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if not public.tem_acesso() then return 'acesso'; end if;
  if not public._ger_pin_ok(p_por, p_pin) then return 'pin'; end if;
  delete from public.litzcam where id = p_id;
  return 'ok';
end $$;

revoke execute on function public.ges_litzcam_mes(text, text, date), public.ges_litzcam_pdf(text, text, bigint), public.ges_litzcam_salvar(text, text, text, date, text, text), public.ges_litzcam_excluir(text, text, bigint) from public, anon;
grant execute on function public.ges_litzcam_mes(text, text, date), public.ges_litzcam_pdf(text, text, bigint), public.ges_litzcam_salvar(text, text, text, date, text, text), public.ges_litzcam_excluir(text, text, bigint) to authenticated;
revoke execute on function public._litzcam_ref(text, date) from public, anon, authenticated;

-- chave do PC (só o sha256; a chave fica no PC em audios\ia\nave_chave.txt)
create table if not exists public.litzcam_cfg (id int primary key default 1 check (id = 1), hash text not null, em timestamptz not null default now());
alter table public.litzcam_cfg enable row level security;
revoke all on public.litzcam_cfg from anon, authenticated;

-- 20/12/2026 (Synnuhê): não pedir o PIN de novo nos relatórios. Ao entrar na Gestão com o PIN dele ou da Rúbia,
-- o aparelho ganha uma chave (vale 120 dias; só o sha256 fica no banco). Sair da conta ou entrar no modo equipe apaga a chave.
create table if not exists public.ges_chaves (hash text primary key, por text not null check (por in ('pai','mae')), criado_em timestamptz not null default now(), expira timestamptz not null);
alter table public.ges_chaves enable row level security;
revoke all on public.ges_chaves from anon, authenticated;

create or replace function public.ges_chave_criar(p_por text, p_pin text) returns text
language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare t text;
begin
  if not public.tem_acesso() then return null; end if;
  if not public._ger_pin_ok(p_por, p_pin) then return null; end if;
  t := encode(gen_random_bytes(24), 'hex');
  insert into public.ges_chaves (hash, por, expira) values (encode(digest(t, 'sha256'), 'hex'), p_por, now() + interval '120 days');
  return t;
end $$;

create or replace function public._litz_ok(p_por text, p_pin text) returns boolean
language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  if p_pin like 'chave:%' then
    if exists (select 1 from public.ges_chaves where hash = encode(digest(substr(p_pin, 7), 'sha256'), 'hex') and por = p_por and expira > now()) then return true; end if;
    perform pg_sleep(0.6); return false;
  end if;
  return public._ger_pin_ok(p_por, p_pin);
end $$;
revoke execute on function public._litz_ok(text, text) from public, anon, authenticated;
revoke execute on function public.ges_chave_criar(text, text) from public, anon;
grant execute on function public.ges_chave_criar(text, text) to authenticated;
-- as funções da Litz Cam e ges_relatorio_loja passam a usar _litz_ok (PIN ou chave do aparelho)
do $$ declare f text; d text; begin
  foreach f in array array['public.ges_litzcam_mes(text,text,date)','public.ges_litzcam_pdf(text,text,bigint)','public.ges_litzcam_salvar(text,text,text,date,text,text)','public.ges_litzcam_excluir(text,text,bigint)','public.ges_relatorio_loja(text,text,date)'] loop
    d := replace(pg_get_functiondef(f::regprocedure), 'public._ger_pin_ok(p_por, p_pin)', 'public._litz_ok(p_por, p_pin)');
    execute d;
  end loop; end $$;
