-- Pedido da Millie, 23/12: névoa de guerra, paredes e portas, miniatura das cenas e backup da campanha.

-- ---- Cena ----
alter table scenes add column if not exists nevoa boolean not null default false;
-- Os personagens revelam a névoa andando (senão, só o mestre revela) e até onde enxergam, em quadrados.
alter table scenes add column if not exists nevoa_auto boolean not null default true;
alter table scenes add column if not exists nevoa_alcance numeric not null default 8 check (nevoa_alcance between 1 and 200);
-- Imagem pequena pro painel de Cenas (antes o painel baixava o mapa inteiro de cada cena).
alter table scenes add column if not exists miniatura_url text;

-- Trocou o fundo: a miniatura antiga não vale mais.
create or replace function public.miniatura_da_cena_vence()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.background_url is distinct from old.background_url and new.miniatura_url is not distinct from old.miniatura_url then
    new.miniatura_url := null;
  end if;
  return new;
end;
$$;
drop trigger if exists miniatura_da_cena_vence on scenes;
create trigger miniatura_da_cena_vence before update on scenes for each row execute function public.miniatura_da_cena_vence();

-- ---- Paredes e portas ----
create table scene_walls (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references scenes(id) on delete cascade,
  campaign_id uuid not null references campaigns(id) on delete cascade,
  x1 numeric not null,
  y1 numeric not null,
  x2 numeric not null,
  y2 numeric not null,
  tipo text not null default 'parede' check (tipo in ('parede', 'porta')),
  aberta boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index scene_walls_cena on scene_walls (scene_id);
create index scene_walls_campanha on scene_walls (campaign_id);

-- ---- Névoa ----
create table scene_fog (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references scenes(id) on delete cascade,
  campaign_id uuid not null references campaigns(id) on delete cascade,
  tipo text not null check (tipo in ('revelar', 'escurecer', 'cobrir', 'explorado')),
  -- Lugar explorado (um por meio quadrado); as marcas do mestre não têm.
  chave text,
  pontos jsonb not null check (jsonb_typeof(pontos) = 'array'),
  created_at timestamptz not null default clock_timestamp(),
  unique (scene_id, chave)
);
create index scene_fog_campanha on scene_fog (campaign_id);

do $$
declare t text;
begin
  foreach t in array array['scene_walls', 'scene_fog'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "acesso: so aprovados" on public.%I as restrictive for all to public using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()))', t);
    execute format('create policy "%1$s: quem ve a cena" on public.%1$I for select using (is_campaign_owner(campaign_id) or (is_campaign_member(campaign_id) and exists (select 1 from scenes s where s.id = scene_id)))', t);
    -- A cena tem que ser da mesma campanha.
    execute format('create policy "%1$s: mestre cria" on public.%1$I for insert with check (is_campaign_owner(campaign_id) and exists (select 1 from scenes s where s.id = scene_id and s.campaign_id = %1$I.campaign_id))', t);
    execute format('create policy "%1$s: mestre edita" on public.%1$I for update using (is_campaign_owner(campaign_id)) with check (is_campaign_owner(campaign_id) and exists (select 1 from scenes s where s.id = scene_id and s.campaign_id = %1$I.campaign_id))', t);
    execute format('create policy "%1$s: mestre apaga" on public.%1$I for delete using (is_campaign_owner(campaign_id))', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

-- O que os personagens viram andando: o jogador também guarda, só na cena que está na mesa.
create or replace function public.explorar_nevoa(p_scene_id uuid, p_chave text, p_pontos jsonb)
returns public.scene_fog
language plpgsql security definer set search_path = public as $$
declare
  v_campanha uuid;
  v_linha scene_fog;
begin
  select s.campaign_id into v_campanha from scenes s where s.id = p_scene_id and s.nevoa and s.nevoa_auto;
  if v_campanha is null then
    raise exception 'A névoa desta cena não abre sozinha';
  end if;
  if not acesso_aprovado() or not (is_campaign_owner(v_campanha) or (is_campaign_member(v_campanha) and cena_ativa(p_scene_id))) then
    raise exception 'Você não está nesta cena';
  end if;
  if coalesce(length(p_chave), 0) not between 1 and 80 or jsonb_typeof(p_pontos) is distinct from 'array' or jsonb_array_length(p_pontos) > 5000 then
    raise exception 'Área inválida';
  end if;
  insert into scene_fog (scene_id, campaign_id, tipo, chave, pontos)
  values (p_scene_id, v_campanha, 'explorado', p_chave, p_pontos)
  on conflict (scene_id, chave) do update set pontos = excluded.pontos, created_at = clock_timestamp()
  returning * into v_linha;
  return v_linha;
end;
$$;
revoke execute on function public.explorar_nevoa(uuid, text, jsonb) from public, anon;
grant execute on function public.explorar_nevoa(uuid, text, jsonb) to authenticated;

-- ---- Backup da campanha ----
-- Como cada tabela se liga à campanha ($1): direto, pela ficha, ou por outra tabela que se liga.
-- Tabela do catálogo (rituais, itens, criaturas…) não se liga e fica de fora.
create or replace function public.filtro_do_backup(p_tabela text, p_nivel int default 0)
returns text language plpgsql stable set search_path = public as $$
declare
  r record;
  f text;
begin
  if p_tabela = 'campaigns' then return 'id = $1'; end if;
  if p_nivel > 3 or p_tabela in ('profiles', 'acesso_admins', 'acesso_usuarios') then return null; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = p_tabela and column_name = 'campaign_id') then
    return 'campaign_id = $1';
  end if;
  for r in
    select a.attname as coluna, cf.relname as outra, af.attname as outra_coluna
      from pg_constraint k
      join pg_class cf on cf.oid = k.confrelid and cf.relnamespace = 'public'::regnamespace
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
      join pg_attribute af on af.attrelid = k.confrelid and af.attnum = k.confkey[1]
     where k.contype = 'f' and k.conrelid = format('public.%I', p_tabela)::regclass and k.confrelid <> k.conrelid and array_length(k.conkey, 1) = 1
     order by (cf.relname = 'characters') desc, a.attnum
  loop
    f := filtro_do_backup(r.outra, p_nivel + 1);
    if f is not null then
      return format('%I in (select %I from public.%I where %s)', r.coluna, r.outra_coluna, r.outra, f);
    end if;
  end loop;
  return null;
end;
$$;

create or replace function public.tabelas_do_backup(p_campaign_id uuid)
returns setof text language plpgsql stable set search_path = public as $$
begin
  if not is_campaign_owner(p_campaign_id) then raise exception 'Só o mestre faz o backup'; end if;
  return query
    select c.relname::text from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and filtro_do_backup(c.relname::text) is not null
     order by 1;
end;
$$;

-- Uma página da tabela. Roda com o acesso de quem pede (as regras de cada tabela continuam valendo):
-- só entra no backup o que o mestre já pode ver.
create or replace function public.backup_da_tabela(p_campaign_id uuid, p_tabela text, p_desde int default 0, p_quantos int default 500)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  f text;
  ordem text;
  saida jsonb;
begin
  if not is_campaign_owner(p_campaign_id) then raise exception 'Só o mestre faz o backup'; end if;
  if not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname = p_tabela) then
    raise exception 'Tabela inválida';
  end if;
  f := filtro_do_backup(p_tabela);
  if f is null then raise exception 'Tabela inválida'; end if;
  select string_agg(quote_ident(a.attname), ', ') into ordem
    from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
   where i.indisprimary and i.indrelid = format('public.%I', p_tabela)::regclass;
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (select * from public.%I where %s order by %s limit $3 offset $2) x', p_tabela, f, coalesce(ordem, '1'))
    into saida using p_campaign_id, greatest(p_desde, 0), least(greatest(p_quantos, 1), 1000);
  return saida;
end;
$$;
revoke execute on function public.filtro_do_backup(text, int), public.tabelas_do_backup(uuid), public.backup_da_tabela(uuid, text, int, int) from public, anon;
grant execute on function public.filtro_do_backup(text, int), public.tabelas_do_backup(uuid), public.backup_da_tabela(uuid, text, int, int) to authenticated;
