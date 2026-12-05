-- Aba Relacionamentos da ficha (pedido da Millie, 05/12), com as regras de "Relacionamentos
-- Paranormais" (Arquivos Secretos): afinidade de 0 a 10, ações de afinidade, atributo de
-- afinidade e bônus de afinidade por tipo de aliado (Acólito, Faz-Tudo, Guerrilheiro, Socorrista).
--
-- characters.perfil_relacionamento: o perfil que o próprio jogador preenche do personagem dele
--   (conceito, idade, naturalidade, etnia, religiosidade, aparência, personalidade). Quem se
--   relaciona com esse personagem vê esse perfil, sempre atualizado.
-- character_relationships: os relacionamentos da ficha. Com alvo_character_id, é outro personagem
--   da mesa; sem, é alguém que o jogador descreve (NPC). Tipo de aliado e atributo de afinidade só
--   o mestre define.
-- relationship_affinity_actions: as 10 ações de afinidade. Só o mestre vê e escreve; o jogador vê
--   apenas as que o mestre revelar (como dica).

alter table characters add column if not exists perfil_relacionamento jsonb;

-- O mestre da campanha em que a ficha está (ou o dono da ficha, quando ela não está em campanha).
create or replace function public.mestre_da_ficha(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select acesso_aprovado() and exists (
    select 1 from characters c
    left join campaigns k on k.id = c.campaign_id
    where c.id = p_character_id
      and (k.owner_id = auth.uid() or (c.campaign_id is null and c.user_id = auth.uid()))
  );
$$;
revoke execute on function public.mestre_da_ficha(uuid) from public, anon;
grant execute on function public.mestre_da_ficha(uuid) to authenticated;

create table character_relationships (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters(id) on delete cascade,
  alvo_character_id uuid references characters(id) on delete set null,
  nome text not null default '',
  foto_url text,
  afinidade int not null default 0 check (afinidade between 0 and 10),
  perfil jsonb not null default '{}'::jsonb,
  tipo_aliado text check (tipo_aliado in ('acolito', 'faz_tudo', 'guerrilheiro', 'socorrista')),
  atributo_afinidade text check (atributo_afinidade in ('agilidade', 'forca', 'intelecto', 'presenca', 'vigor')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index character_relationships_ficha on character_relationships (character_id);

alter table character_relationships enable row level security;
create policy "acesso: so aprovados" on public.character_relationships as restrictive for all to public
  using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()));
create policy "relacionamentos: quem ve a ficha le" on character_relationships for select using (pode_ver_ficha(character_id));
create policy "relacionamentos: quem edita a ficha cria" on character_relationships for insert with check (pode_editar_ficha(character_id));
create policy "relacionamentos: quem edita a ficha muda" on character_relationships for update using (pode_editar_ficha(character_id)) with check (pode_editar_ficha(character_id));
create policy "relacionamentos: quem edita a ficha apaga" on character_relationships for delete using (pode_editar_ficha(character_id));

-- Tipo de aliado e atributo de afinidade: só o mestre muda.
create or replace function public.relacionamento_campos_do_mestre()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not mestre_da_ficha(new.character_id) then
    if tg_op = 'INSERT' then
      new.tipo_aliado := null;
      new.atributo_afinidade := null;
    else
      new.tipo_aliado := old.tipo_aliado;
      new.atributo_afinidade := old.atributo_afinidade;
    end if;
  end if;
  return new;
end;
$$;
create trigger character_relationships_mestre before insert or update on character_relationships
  for each row execute function public.relacionamento_campos_do_mestre();

create table relationship_affinity_actions (
  id uuid primary key default gen_random_uuid(),
  relationship_id uuid not null references character_relationships(id) on delete cascade,
  ordem int not null check (ordem between 1 and 10),
  texto text not null default '',
  status text not null default 'pendente' check (status in ('pendente', 'sucesso', 'fracasso')),
  revelada boolean not null default false,
  unique (relationship_id, ordem)
);

create or replace function public.mestre_do_relacionamento(p_relationship_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from character_relationships r where r.id = p_relationship_id and mestre_da_ficha(r.character_id));
$$;
revoke execute on function public.mestre_do_relacionamento(uuid) from public, anon;
grant execute on function public.mestre_do_relacionamento(uuid) to authenticated;

alter table relationship_affinity_actions enable row level security;
create policy "acesso: so aprovados" on public.relationship_affinity_actions as restrictive for all to public
  using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()));
create policy "acoes de afinidade: mestre ve tudo, jogador so as reveladas" on relationship_affinity_actions for select using (
  mestre_do_relacionamento(relationship_id)
  or (revelada and exists (select 1 from character_relationships r where r.id = relationship_id and pode_ver_ficha(r.character_id)))
);
create policy "acoes de afinidade: mestre cria" on relationship_affinity_actions for insert with check (mestre_do_relacionamento(relationship_id));
create policy "acoes de afinidade: mestre muda" on relationship_affinity_actions for update using (mestre_do_relacionamento(relationship_id)) with check (mestre_do_relacionamento(relationship_id));
create policy "acoes de afinidade: mestre apaga" on relationship_affinity_actions for delete using (mestre_do_relacionamento(relationship_id));

-- Personagens da mesma campanha pra adicionar como relacionamento (jogadores e os NPCs que a
-- pessoa pode ver), com o perfil que os jogadores preencheram.
create or replace function public.fichas_para_relacionamento(p_character_id uuid)
returns table (id uuid, nome text, avatar_url text, npc boolean, perfil jsonb)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.name, o.avatar_url, o.npc, case when o.npc then null else o.perfil_relacionamento end
  from characters eu
  join characters o on o.campaign_id = eu.campaign_id and o.id <> eu.id
  where eu.id = p_character_id
    and eu.campaign_id is not null
    and pode_ver_ficha(p_character_id)
    and (not o.npc or pode_ver_ficha(o.id))
  order by o.npc, o.name;
$$;
revoke execute on function public.fichas_para_relacionamento(uuid) from public, anon;
grant execute on function public.fichas_para_relacionamento(uuid) to authenticated;

alter publication supabase_realtime add table character_relationships;
alter publication supabase_realtime add table relationship_affinity_actions;
