-- Fichas das ameacas com o texto exato das revistas. O repositorio e publico, entao o texto nao
-- fica aqui: a administradora envia o pacote em /acessos e esta funcao grava no bestiario.

-- Copia do que existia, pra poder voltar atras. Ninguem le pelo site.
create table public.creatures_copia_0194 as select * from public.creatures where owner_id is null;
alter table public.creatures_copia_0194 enable row level security;
create policy "acesso: so aprovados" on public.creatures_copia_0194 as restrictive for all to public
  using ((select public.acesso_aprovado())) with check ((select public.acesso_aprovado()));
revoke all on public.creatures_copia_0194 from anon, authenticated;

-- [{fonte, nome, nova?, habilidades, acoes, dados}]: muda a ficha do bestiario com essa fonte e nome;
-- "nova" cria se ainda nao existe. Repetir nao duplica. Homebrew (owner_id) nunca e tocado.
create function public.importar_fichas(fichas jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  f jsonb;
  fonte uuid;
  alvo uuid;
  d creatures;
  total integer := 0;
begin
  if not acesso_admin() then
    raise exception 'So a administradora pode enviar fichas.';
  end if;
  for f in select * from jsonb_array_elements(fichas) loop
    select id into fonte from sources where slug = f->>'fonte';
    if fonte is null then raise exception 'Fonte desconhecida: %', f->>'fonte'; end if;
    select id into alvo from creatures where source_id = fonte and name = f->>'nome' and owner_id is null;
    if alvo is null then
      if not coalesce((f->>'nova')::boolean, false) then raise exception 'Ficha nao encontrada: %', f->>'nome'; end if;
      insert into creatures (source_id, name, sort_order)
        values (fonte, f->>'nome', (select coalesce(max(sort_order), 0) + 1 from creatures where owner_id is null))
        returning id into alvo;
    end if;
    -- So as colunas da ficha; o que o pacote nao traz continua como estava.
    select * into d from creatures where id = alvo;
    d := jsonb_populate_record(d, coalesce(f->'dados', '{}'::jsonb) - 'id' - 'owner_id' - 'source_id' - 'name' - 'sort_order');
    update creatures set
      vd = d.vd, categoria = d.categoria, tipo_criatura = d.tipo_criatura, tamanho = d.tamanho, descritores = d.descritores,
      percepcao = d.percepcao, iniciativa = d.iniciativa, defesa = d.defesa, fortitude = d.fortitude, reflexos = d.reflexos,
      vontade = d.vontade, pv_maximo = d.pv_maximo, pv_machucado = d.pv_machucado, atributos = d.atributos,
      pericias = d.pericias, deslocamento = d.deslocamento, resistencias = d.resistencias, vulnerabilidades = d.vulnerabilidades,
      habilidades = f->'habilidades', acoes = f->'acoes'
    where id = alvo;
    total := total + 1;
  end loop;
  return total;
end;
$$;
revoke execute on function public.importar_fichas(jsonb) from public, anon;
grant execute on function public.importar_fichas(jsonb) to authenticated;
