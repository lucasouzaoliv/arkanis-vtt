-- Pedido da Millie, 28/12: o token olha pra onde anda. Numa função só, pra posição e olhar chegarem
-- juntos pra mesa. p_olhares: {"id do token": ângulo}. Cada parte confere a permissão.
create or replace function public.andar_e_olhar(p_ids uuid[], p_dx numeric, p_dy numeric, p_olhares jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  perform mover_objetos(p_ids, p_dx, p_dy);
  for r in select key, value from jsonb_each_text(p_olhares) loop
    perform virar_olhar(r.key::uuid, r.value::numeric);
  end loop;
end;
$$;
revoke execute on function public.andar_e_olhar(uuid[], numeric, numeric, jsonb) from public, anon;
grant execute on function public.andar_e_olhar(uuid[], numeric, numeric, jsonb) to authenticated;
