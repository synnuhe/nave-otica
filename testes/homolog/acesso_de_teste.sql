-- NAVE TESTE: define a senha da loja de teste e os PINs de teste. O Synnuhê roda no SQL Editor do projeto de HOMOLOGAÇÃO, trocando só os valores entre aspas.
-- NUNCA usar a senha nem os PINs reais da loja. NUNCA salvar este arquivo preenchido nem colar os valores em conversa.
-- Trava: para sozinho se não for o banco de homologação.
do $$
declare
  senha text := 'TROQUE-A-SENHA';   -- 12 caracteres ou mais
  pins jsonb := '{"pai":"PIN1", "juliana":"PIN2", "sandi":"PIN3"}';   -- 4 números, todos diferentes
  u uuid; k text; v text; s text;
begin
  select id into u from auth.users where email = 'loja@teste.invalid';
  if u is null or exists (select 1 from auth.users where email not like '%@teste.invalid') then raise exception 'PARADO: este não é o banco de homologação. Nada foi alterado.'; end if;
  if length(senha) < 12 or senha like 'TROQUE%' then raise exception 'Troque a senha (12 caracteres ou mais). Nada foi alterado.'; end if;
  if (select count(distinct value) from jsonb_each_text(pins)) <> (select count(*) from jsonb_each_text(pins)) then raise exception 'Os PINs precisam ser diferentes. Nada foi alterado.'; end if;
  for k, v in select * from jsonb_each_text(pins) loop
    if v !~ '^[0-9]{4}$' then raise exception 'O PIN de % precisa ter 4 números. Nada foi alterado.', k; end if;
    if exists (select 1 from public.pessoas_pin p where p.id <> k and not pins ? p.id and encode(extensions.digest(p.sal || ':' || v, 'sha256'), 'hex') = p.hash) then raise exception 'O PIN de % já é de outra pessoa do teste. Escolha outro. Nada foi alterado.', k; end if;
    s := encode(extensions.gen_random_bytes(8), 'hex');
    update public.pessoas_pin set sal = s, hash = encode(extensions.digest(s || ':' || v, 'sha256'), 'hex'), atualizado_em = now() where id = k;
    if not found then raise exception 'Pessoa % não existe no teste. Nada foi alterado.', k; end if;
  end loop;
  update auth.users set encrypted_password = extensions.crypt(senha, extensions.gen_salt('bf')), updated_at = now() where id = u;
end $$;
select 'PRONTO: acesso de teste definido' as resultado;
