-- Corrige 'DELETE requires a WHERE clause' ao trocar personagem (o banco exige WHERE em todo DELETE).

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
