-- O apelido "x" batia com a coluna x (tokens, escuridão, sons, pistas…) e o backup guardava só a
-- posição em vez da linha inteira.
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
  execute format('select coalesce(jsonb_agg(to_jsonb(linha_do_backup)), ''[]''::jsonb) from (select * from public.%I where %s order by %s limit $3 offset $2) linha_do_backup', p_tabela, f, coalesce(ordem, '1'))
    into saida using p_campaign_id, greatest(p_desde, 0), least(greatest(p_quantos, 1), 1000);
  return saida;
end;
$$;
