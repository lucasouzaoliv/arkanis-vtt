-- Dar para um jogador: a ficha que o mestre montou (as da mesa pronta, por exemplo) passa a ser do
-- jogador, com o token e a pasta. O que ele ja tinha nesta mesa sai dela e continua na conta dele.
create or replace function public.ficha_so_o_dono_muda()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- So dar_ficha liga isto (configuracao da propria transacao).
  if coalesce(current_setting('arkanis.dar_ficha', true), 'off') = 'on' then
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'O dono da ficha não muda';
  end if;
  if coalesce(current_setting('arkanis.troca_de_personagem', true), 'off') = 'on'
     and new.npc is not distinct from old.npc
     and new.hidden_from_others is not distinct from old.hidden_from_others
     and new.editable_by_others is not distinct from old.editable_by_others then
    return new;
  end if;
  if auth.uid() is not null and old.user_id is distinct from auth.uid() and (
    new.campaign_id is distinct from old.campaign_id
    or new.npc is distinct from old.npc
    or new.hidden_from_others is distinct from old.hidden_from_others
    or new.editable_by_others is distinct from old.editable_by_others
  ) then
    if not (
      new.campaign_id is null and old.campaign_id is not null and is_campaign_owner(old.campaign_id)
      and new.npc is not distinct from old.npc
      and new.hidden_from_others is not distinct from old.hidden_from_others
      and new.editable_by_others is not distinct from old.editable_by_others
    ) then
      raise exception 'Só o dono da ficha muda isso';
    end if;
  end if;
  return new;
end;
$$;

create function public.dar_ficha(p_ficha uuid, p_jogador uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  f characters%rowtype;
  v_saiu text[];
begin
  if not coalesce(acesso_aprovado(), false) then raise exception 'Sem acesso.'; end if;
  select * into f from characters where id = p_ficha for update;
  if f.id is null or f.campaign_id is null or f.npc or f.user_id is distinct from auth.uid() or not is_campaign_owner(f.campaign_id) then
    raise exception 'Só dá pra dar uma ficha de jogador que é sua e está na sua campanha.';
  end if;
  if p_jogador = auth.uid() or not exists (select 1 from campaign_members where campaign_id = f.campaign_id and user_id = p_jogador) then
    raise exception 'Essa pessoa não é jogadora da campanha.';
  end if;

  perform set_config('arkanis.dar_ficha', 'on', true);
  with s as (
    update characters set campaign_id = null
    where user_id = p_jogador and campaign_id = f.campaign_id and not npc
    returning name
  ) select coalesce(array_agg(coalesce(nullif(name, ''), 'Sem nome')), '{}') into v_saiu from s;
  update characters set user_id = p_jogador where id = p_ficha;
  perform set_config('arkanis.dar_ficha', 'off', true);

  update campaign_members set sem_ficha = false where campaign_id = f.campaign_id and user_id = p_jogador;
  -- Avisa quem esta com a mesa aberta (tempo real).
  update campaign_actors set folder_id = folder_id where character_id = p_ficha;
  return jsonb_build_object('nome', f.name, 'saiu', to_jsonb(v_saiu));
end;
$$;
revoke execute on function public.dar_ficha(uuid, uuid) from public, anon;
grant execute on function public.dar_ficha(uuid, uuid) to authenticated;
