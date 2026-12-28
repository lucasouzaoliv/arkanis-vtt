-- Biblioteca da mesa (pedido da Millie, 28/12): mapas, sons e tokens que ficam fora do repositório
-- (ele é público). Os arquivos moram no bucket "biblioteca" e a lista nesta tabela: só quem foi
-- aprovado lê a lista, e só a administradora coloca coisa nova.
create table public.biblioteca_itens (
  tipo text not null check (tipo in ('token', 'mapa', 'som')),
  id text not null check (length(id) between 1 and 120),
  ordem int not null default 0,
  arquivo text not null,
  mini text,
  dados jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (tipo, id)
);
alter table public.biblioteca_itens enable row level security;
revoke all on public.biblioteca_itens from anon;
create policy "acesso: so aprovados" on public.biblioteca_itens as restrictive for all to public
  using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()));
create policy "biblioteca: aprovado le" on public.biblioteca_itens for select to authenticated using (true);
create policy "biblioteca: admin coloca" on public.biblioteca_itens for insert to authenticated with check ((select public.acesso_admin()));
create policy "biblioteca: admin muda" on public.biblioteca_itens for update to authenticated using ((select public.acesso_admin())) with check ((select public.acesso_admin()));
create policy "biblioteca: admin tira" on public.biblioteca_itens for delete to authenticated using ((select public.acesso_admin()));

-- Público só pelo endereço exato (como as outras imagens da mesa); listar, só a administradora.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('biblioteca', 'biblioteca', true, 20971520, array['image/webp', 'audio/mpeg']);
create policy "biblioteca: admin ve" on storage.objects for select to authenticated using (bucket_id = 'biblioteca' and (select public.acesso_admin()));
create policy "biblioteca: admin envia" on storage.objects for insert to authenticated with check (bucket_id = 'biblioteca' and (select public.acesso_admin()));
create policy "biblioteca: admin troca" on storage.objects for update to authenticated using (bucket_id = 'biblioteca' and (select public.acesso_admin())) with check (bucket_id = 'biblioteca' and (select public.acesso_admin()));
create policy "biblioteca: admin apaga" on storage.objects for delete to authenticated using (bucket_id = 'biblioteca' and (select public.acesso_admin()));
