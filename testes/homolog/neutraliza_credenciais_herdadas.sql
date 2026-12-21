-- NAVE · rodar como PRIMEIRO passo em qualquer ambiente NOVO criado a partir do histórico de migrações
-- (branch do Supabase, projeto de teste, restauração para teste). NUNCA no projeto principal.
-- Motivo (achado de 21/12/2026): migrações antigas gravam dados de acesso junto com a estrutura:
--   20261211213413 pessoas_pin_protegido  → resumos de PIN (sal/hash) de pessoas da equipe
--   20261220132138 litzcam_cfg            → resumo da chave de envio dos relatórios da Litz Cam
-- O histórico do banco principal não é reescrito; em vez disso, todo ambiente novo neutraliza o que herdou.
-- Uso:  set nave.ref_permitido = '<ref do ambiente de teste>';  e depois este arquivo, na MESMA sessão.
-- Tudo fica num bloco só: se a trava parar, nada é alterado. Não mostra nenhum valor, só conta.
do $$
declare ref text := current_setting('nave.ref_permitido', true);
begin
  if ref is null or ref = '' or ref = 'ypysfxtfwxjsnwfktivj' then
    raise exception 'PARADO: declare o ambiente de teste com  set nave.ref_permitido = ''<ref>''  (nunca o projeto principal)';
  end if;
  -- PINs herdados: valores aleatórios que não correspondem a PIN nenhum (ninguém entra com eles)
  update public.pessoas_pin set sal = encode(extensions.gen_random_bytes(8), 'hex'), hash = encode(extensions.gen_random_bytes(32), 'hex'), atualizado_em = now();
  -- chave da Litz Cam herdada: resumo aleatório (o envio real de relatórios não funciona no ambiente de teste)
  update public.litzcam_cfg set hash = encode(extensions.gen_random_bytes(32), 'hex'), em = now() where true;
  -- integrações externas desligadas no ambiente de teste
  update public.nave_config set valor = coalesce(valor, '{}'::jsonb) || '{"ativo": false, "ambiente": "homologacao"}'::jsonb where chave = 'fiscal';
  update public.nave_config set valor = coalesce(valor, '{}'::jsonb) || '{"ligada": false}'::jsonb where chave = 'ia';
end $$;
select (select count(*) from public.pessoas_pin) pins_neutralizados, (select count(*) from public.litzcam_cfg) chaves_neutralizadas,
       (select coalesce((valor->>'ativo')::boolean, false) from public.nave_config where chave = 'fiscal') fiscal_ligado,
       (select coalesce((valor->>'ligada')::boolean, false) from public.nave_config where chave = 'ia') ia_ligada;
