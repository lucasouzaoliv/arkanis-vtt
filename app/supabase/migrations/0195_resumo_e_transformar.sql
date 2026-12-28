-- Resumo da sessao (aba da mesa) e botao Transformar da ameaca (pedido da Millie, 28/12/2026).

-- Resumo: o mestre monta os quadros (historia, premios dos dados); os jogadores so leem o publicado.
create table public.session_recaps (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  titulo text not null default 'Resumo da sessão',
  sessao_inicio timestamptz,
  sessao_fim timestamptz,
  quadros jsonb not null default '[]',
  musica jsonb,
  publicado boolean not null default false,
  created_at timestamptz not null default now()
);
create index session_recaps_campanha on public.session_recaps (campaign_id, created_at);
alter table public.session_recaps enable row level security;
create policy "acesso: so aprovados" on public.session_recaps as restrictive for all to public
  using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()));
create policy "resumos: mestre le tudo, membro le o publicado" on public.session_recaps for select
  using (is_campaign_owner(campaign_id) or (publicado and is_campaign_member(campaign_id)));
create policy "resumos: mestre cria" on public.session_recaps for insert with check (is_campaign_owner(campaign_id));
create policy "resumos: mestre edita" on public.session_recaps for update using (is_campaign_owner(campaign_id)) with check (is_campaign_owner(campaign_id));
create policy "resumos: mestre exclui" on public.session_recaps for delete using (is_campaign_owner(campaign_id));
alter publication supabase_realtime add table public.session_recaps;

-- Formas por onde a ameaca ja passou (com a vida que tinha em cada uma), pra poder voltar.
alter table public.campaign_actors add column formas jsonb not null default '[]';

-- Troca a ameaca, os tokens dela nas cenas e a linha dela no combate de uma vez so.
create function public.transformar_ator(p_actor_id uuid, p_campos jsonb, p_proporcao numeric default null)
returns void
language plpgsql
set search_path = public
as $$
declare
  a campaign_actors;
  n campaign_actors;
begin
  select * into a from campaign_actors where id = p_actor_id for update;
  if a.id is null or a.tipo <> 'ameaca' or not is_campaign_owner(a.campaign_id) then
    raise exception 'Só o mestre transforma uma ameaça.';
  end if;
  n := jsonb_populate_record(a, p_campos);
  if not exists (select 1 from creatures c where c.id = n.creature_id and (c.owner_id is null or c.owner_id = auth.uid())) then
    raise exception 'Essa forma não existe no bestiário.';
  end if;
  update campaign_actors set
    creature_id = n.creature_id, name = n.name, token_url = n.token_url, token_variacoes = n.token_variacoes, token_pastas = n.token_pastas,
    pv_atual = n.pv_atual, pv_maximo = n.pv_maximo, resistencias_ajustadas = n.resistencias_ajustadas,
    condicoes = n.condicoes, condicoes_personalizadas = n.condicoes_personalizadas, formas = n.formas
  where id = a.id;
  update scene_tokens set
    name = case when name is null or name = a.name then n.name else name end,
    y = case when n.token_url is null or p_proporcao is null then y else y + (height - greatest(1, round(width * p_proporcao))) / 2 end,
    height = case when n.token_url is null or p_proporcao is null then height else greatest(1, round(width * p_proporcao)) end,
    image_url = coalesce(n.token_url, image_url)
  where actor_id = a.id and campaign_id = a.campaign_id;
  update combatants set creature_id = n.creature_id, name = n.name, image_url = coalesce(n.token_url, image_url)
  where actor_id = a.id and campaign_id = a.campaign_id;
end;
$$;
revoke execute on function public.transformar_ator(uuid, jsonb, numeric) from public, anon;
grant execute on function public.transformar_ator(uuid, jsonb, numeric) to authenticated;
