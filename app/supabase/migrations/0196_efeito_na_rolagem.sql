-- Efeitos 3D das ações (28/12): a rolagem do ritual e do item leva junto quem foi o alvo marcado,
-- pra animação sair do token de quem usou e ir até ele.
alter table public.character_rolls add column if not exists efeito jsonb;

create or replace function public.rolagem_no_chat()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_modo text;
  v_foto text;
  v_conta text;
begin
  if new.campaign_id is null or new.sem_chat then
    return new;
  end if;
  select chat_mode into v_modo from campaign_members where campaign_id = new.campaign_id and user_id = new.user_id;
  select avatar_url into v_foto from characters where id = new.character_id;
  if v_modo = 'publico_usuario' then
    select display_name, avatar_url into v_conta, v_foto from profiles where id = new.user_id;
  end if;
  insert into chat_messages (campaign_id, user_id, character_id, modo, autor_nome, autor_foto, rolagem)
  values (
    new.campaign_id, new.user_id, new.character_id, coalesce(v_modo, 'publico_personagem'),
    coalesce(case when v_modo = 'publico_usuario' then v_conta end, new.character_name, 'Sem nome'),
    v_foto,
    jsonb_build_object('label', new.label, 'total', new.total, 'detail', new.detail, 'dice', new.dice, 'bonus', new.bonus,
                       'nota', new.nota, 'sem_rolagem', new.sem_rolagem, 'partes', new.partes, 'ritual', new.ritual, 'som', new.som,
                       'efeito', new.efeito)
  );
  return new;
end;
$function$;
