-- Quando a gerência responde uma pergunta, a funcionária recebe um aviso na hora no app (usa os lembretes).
create or replace function public.tg_avisa_resposta_chefe() returns trigger language plpgsql security definer set search_path to '' as $f$
begin
  if coalesce(trim(old.resposta),'')='' and coalesce(trim(new.resposta),'')<>'' and new.quem not in ('pai','mae') then
    insert into public.ia_lembretes(quem,texto,quando) values (new.quem,
      left('Recado da chefia'||case new.respondido_por when 'mae' then ' (Rúbia)' when 'Rúbia' then ' (Rúbia)' when 'pai' then ' (Synnuhê)' when 'Synnuhê' then ' (Synnuhê)' else '' end||': '||new.resposta||' · Você perguntou: '||new.pergunta,500), now());
  end if;
  return new;
end $f$;
revoke all on function public.tg_avisa_resposta_chefe() from public, anon, authenticated;
drop trigger if exists avisa_resposta_chefe on public.ia_perguntas_chefe;
create trigger avisa_resposta_chefe after update of resposta on public.ia_perguntas_chefe for each row execute function public.tg_avisa_resposta_chefe();
