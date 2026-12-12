-- Trocar personagem numa campanha (pedido da Millie, 05/12): o jogador entra com um personagem
-- novo no lugar do que ele já tinha na mesa. Quem troca: o mestre (pra qualquer jogador) ou o
-- próprio jogador. O personagem antigo:
--   'sair': sai da campanha (continua do jogador; o cartão e os tokens dele saem da mesa);
--   'npc' (só o mestre): continua na mesa como NPC do mestre, com os tokens e o cartão; o mestre
--          recebe uma cópia da ficha e a original volta pro jogador, fora da campanha.

-- A trava da ficha (só o dono muda a campanha) deixa a troca colocar a ficha nova na campanha.
-- O dono da ficha continua nunca mudando.
create or replace function public.ficha_so_o_dono_muda()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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

-- Cópia completa de uma ficha (a mesma conta do Duplicar) pra outra pessoa, já como NPC numa
-- campanha. Só é chamada de dentro de trocar_personagem.
create or replace function public.copiar_ficha_como_npc(p_source_id uuid, p_user_id uuid, p_campaign_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_id uuid;
  v_cols text;
  t text;
  v_simple_tables text[] := array[
    'character_rituals', 'character_abilities', 'character_effects', 'character_temp_bonuses',
    'character_investigation_pages', 'character_modifiers', 'character_progression_picks'
  ];
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'characters'
     and column_name not in ('id', 'created_at', 'user_id', 'campaign_id', 'npc');

  execute format(
    'insert into characters (user_id, campaign_id, npc, %1$s) select $2, $3, true, %1$s from characters where id = $1 returning id',
    v_cols
  ) using p_source_id, p_user_id, p_campaign_id into v_new_id;

  foreach t in array v_simple_tables loop
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into v_cols
      from information_schema.columns
     where table_schema = 'public' and table_name = t
       and column_name not in ('id', 'character_id');
    execute format(
      'insert into %1$I (character_id, %2$s) select $1, %2$s from %1$I where character_id = $2',
      t, v_cols
    ) using v_new_id, p_source_id;
  end loop;

  insert into character_skills (character_id, skill_id, training, attribute_override, extra_bonus)
  select v_new_id, skill_id, training, attribute_override, extra_bonus
  from character_skills where character_id = p_source_id;

  create temporary table if not exists _inv_map_npc (old_id uuid primary key, new_id uuid not null) on commit drop;
  delete from _inv_map_npc where true;
  insert into _inv_map_npc (old_id, new_id)
  select id, gen_random_uuid() from character_inventory where character_id = p_source_id;

  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'character_inventory'
     and column_name not in ('id', 'character_id', 'linked_ammo_id');
  execute format(
    'insert into character_inventory (id, character_id, linked_ammo_id, %1$s)
     select m.new_id, $1, lm.new_id, %1$s
     from character_inventory ci
     join _inv_map_npc m on m.old_id = ci.id
     left join _inv_map_npc lm on lm.old_id = ci.linked_ammo_id
     where ci.character_id = $2',
    v_cols
  ) using v_new_id, p_source_id;

  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into v_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'character_attacks'
     and column_name not in ('id', 'character_id', 'from_inventory_item_id');
  execute format(
    'insert into character_attacks (character_id, from_inventory_item_id, %1$s)
     select $1, m.new_id, %1$s
     from character_attacks ca
     left join _inv_map_npc m on m.old_id = ca.from_inventory_item_id
     where ca.character_id = $2',
    v_cols
  ) using v_new_id, p_source_id;

  return v_new_id;
end;
$$;
revoke execute on function public.copiar_ficha_como_npc(uuid, uuid, uuid) from public, anon, authenticated;

-- Fichas do jogador que podem entrar na campanha (do mesmo jogo, não NPC), pra escolher na troca.
create or replace function public.fichas_para_troca(p_campaign_id uuid, p_user_id uuid)
returns table (id uuid, nome text, avatar_url text, campanha_atual uuid, nome_da_campanha text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.name, c.avatar_url, c.campaign_id, k.name
  from characters c
  join campaigns alvo on alvo.id = p_campaign_id
  left join campaigns k on k.id = c.campaign_id
  where c.user_id = p_user_id
    and not c.npc
    and c.system = alvo.system
    and acesso_aprovado()
    and (is_campaign_owner(p_campaign_id) or p_user_id = auth.uid())
  order by (c.campaign_id = p_campaign_id) desc nulls last, c.created_at desc;
$$;
revoke execute on function public.fichas_para_troca(uuid, uuid) from public, anon;
grant execute on function public.fichas_para_troca(uuid, uuid) to authenticated;

create or replace function public.trocar_personagem(p_campaign_id uuid, p_user_id uuid, p_novo_id uuid, p_antigo text default 'sair')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_camp campaigns%rowtype;
  v_novo characters%rowtype;
  v_mestre boolean;
  v_antigo record;
  v_copia uuid;
  v_saiu text[] := '{}';
begin
  select * into v_camp from campaigns where id = p_campaign_id;
  if v_camp.id is null or not acesso_aprovado() then
    raise exception 'Campanha não encontrada';
  end if;
  v_mestre := is_campaign_owner(p_campaign_id);
  if not v_mestre and p_user_id is distinct from auth.uid() then
    raise exception 'Só o mestre ou o próprio jogador troca o personagem';
  end if;
  if p_antigo not in ('sair', 'npc') or (p_antigo = 'npc' and not v_mestre) then
    raise exception 'Só o mestre transforma o personagem antigo em NPC';
  end if;
  if not exists (select 1 from campaign_members m where m.campaign_id = p_campaign_id and m.user_id = p_user_id) then
    raise exception 'Essa pessoa não está na campanha';
  end if;

  select * into v_novo from characters where id = p_novo_id;
  if v_novo.id is null or v_novo.user_id <> p_user_id or v_novo.npc or v_novo.system <> v_camp.system then
    raise exception 'Esse personagem não pode entrar nesta campanha';
  end if;
  if v_novo.campaign_id = p_campaign_id then
    raise exception 'Esse personagem já está na campanha';
  end if;

  perform set_config('arkanis.troca_de_personagem', 'on', true);

  for v_antigo in
    select c.id, c.name from characters c
    where c.campaign_id = p_campaign_id and c.user_id = p_user_id and not c.npc
  loop
    if p_antigo = 'npc' then
      -- O mestre fica com uma cópia como NPC; o cartão e os tokens passam pra ela.
      v_copia := copiar_ficha_como_npc(v_antigo.id, v_camp.owner_id, p_campaign_id);
      update campaign_actors set tipo = 'npc', character_id = v_copia, acesso_padrao = 'nenhum', acesso_jogadores = '{}'::jsonb
        where character_id = v_antigo.id and campaign_id = p_campaign_id;
      update scene_tokens set character_id = v_copia where character_id = v_antigo.id and campaign_id = p_campaign_id;
      update combatants set character_id = v_copia, tipo = 'npc' where character_id = v_antigo.id and campaign_id = p_campaign_id;
    end if;
    -- Sai da campanha (o cartão de jogador e os tokens dele saem junto).
    update characters set campaign_id = null where id = v_antigo.id;
    v_saiu := v_saiu || v_antigo.name;
  end loop;

  -- O novo entra (o cartão de jogador dele é criado sozinho).
  update characters set campaign_id = p_campaign_id where id = p_novo_id;
  update campaign_members set sem_ficha = false where campaign_id = p_campaign_id and user_id = p_user_id;

  perform set_config('arkanis.troca_de_personagem', 'off', true);
  return jsonb_build_object('novo', v_novo.name, 'saiu', to_jsonb(v_saiu), 'npc', p_antigo = 'npc');
end;
$$;
revoke execute on function public.trocar_personagem(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.trocar_personagem(uuid, uuid, uuid, text) to authenticated;
