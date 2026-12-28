-- Ordem Paranormal 2: regras, habilidades, arsenal, fichas prontas e a mesa montada (28/12).
-- O repositorio e publico, entao o texto nao fica aqui: a administradora envia o pacote em /acessos.

create table public.conteudo_op2 (
  tipo text not null check (tipo in ('regra', 'ficha', 'habilidade', 'equipamento', 'vocacao', 'ocupacao', 'perfil', 'mesa')),
  id text not null,
  ordem integer not null default 0,
  dados jsonb not null,
  -- Tem segredo da historia (a mesa montada): os jogadores nao leem.
  so_mestre boolean not null default false,
  primary key (tipo, id)
);
alter table public.conteudo_op2 enable row level security;
revoke all on public.conteudo_op2 from anon, authenticated;
grant select on public.conteudo_op2 to authenticated;
create policy "acesso: so aprovados" on public.conteudo_op2 as restrictive for all to public
  using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()));
create policy "conteudo_op2: aprovados leem" on public.conteudo_op2 for select to authenticated
  using (not so_mestre or (select public.acesso_admin()));

-- [{tipo, id, ordem, dados, so_mestre}]: troca o conteudo dos tipos que vieram no pacote.
create function public.importar_op2(itens jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  total integer;
begin
  if not acesso_admin() then
    raise exception 'So a administradora pode enviar as regras.';
  end if;
  if jsonb_typeof(itens) is distinct from 'array' or jsonb_array_length(itens) = 0 then
    raise exception 'O pacote veio vazio.';
  end if;
  delete from conteudo_op2 where tipo in (select distinct x->>'tipo' from jsonb_array_elements(itens) x);
  insert into conteudo_op2 (tipo, id, ordem, dados, so_mestre)
    select x->>'tipo', x->>'id', coalesce((x->>'ordem')::int, 0), x->'dados', coalesce((x->>'so_mestre')::boolean, false)
    from jsonb_array_elements(itens) x;
  get diagnostics total = row_count;
  return total;
end;
$$;
revoke execute on function public.importar_op2(jsonb) from public, anon;
grant execute on function public.importar_op2(jsonb) to authenticated;

-- Monta uma mesa inteira de uma vez: {tabela: [linhas]} com os ids ja resolvidos pelo site. Tudo ou
-- nada. Security invoker: valem as mesmas regras de quem cria cada coisa a mao.
create function public.montar_mesa(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  t text;
  linha jsonb;
  colunas text;
  mesa uuid := (p #>> '{campaigns,0,id}')::uuid;
begin
  if mesa is null or jsonb_array_length(p->'campaigns') <> 1 then
    raise exception 'Mesa invalida.';
  end if;
  foreach t in array array[
    'campaigns', 'campaign_members', 'creatures', 'characters',
    'scene_folders', 'actor_folders', 'item_folders', 'journal_folders',
    'scenes', 'campaign_actors', 'campaign_documents', 'campaign_items', 'journal_entries',
    'playlists', 'playlist_sounds', 'atores_dos_jogadores', 'scene_tokens', 'clue_board_cards', 'clue_board_links'
  ] loop
    for linha in select * from jsonb_array_elements(coalesce(p->t, '[]'::jsonb)) loop
      if t = 'atores_dos_jogadores' then
        -- A ficha de jogador ja criou o proprio personagem na mesa; aqui ele ganha token e pasta.
        update campaign_actors set
          id = (linha->>'id')::uuid, token_url = linha->>'token_url', folder_id = (linha->>'folder_id')::uuid,
          token_variacoes = coalesce(linha->'token_variacoes', '[]'::jsonb), sort = coalesce((linha->>'sort')::int, 0)
        where campaign_id = mesa and character_id = (linha->>'character_id')::uuid;
        if not found then raise exception 'Personagem sem ficha: %', linha->>'character_id'; end if;
      else
        if t not in ('campaigns', 'creatures') and (linha->>'campaign_id')::uuid is distinct from mesa then
          raise exception 'Linha de outra mesa em %', t;
        end if;
        select string_agg(quote_ident(k), ', ') into colunas from jsonb_object_keys(linha) k;
        execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)', t, colunas, colunas, t) using linha;
      end if;
    end loop;
  end loop;
  if p ? 'cena_inicial' then
    update campaigns set active_scene_id = (p->>'cena_inicial')::uuid where id = mesa;
  end if;
  return mesa;
end;
$$;
revoke execute on function public.montar_mesa(jsonb) from public, anon;
grant execute on function public.montar_mesa(jsonb) to authenticated;
