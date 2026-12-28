-- Pedido da Millie, 28/12: a pessoa só enxerga pra frente. Abertura da visão em graus (360 = em volta toda).
alter table scenes add column if not exists nevoa_abertura numeric not null default 110 check (nevoa_abertura between 20 and 360);

-- Pra onde o token olha é a mesma direção da lanterna: vira a direção sem mexer no resto (nem ligar a luz).
create or replace function public.virar_olhar(p_id uuid, p_angulo numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not acesso_aprovado() or not pode_mover_objeto(p_id) then
    raise exception 'Você não pode mexer neste token';
  end if;
  if p_angulo is null or p_angulo not between 0 and 360 then raise exception 'Direção inválida'; end if;
  update scene_tokens
     set lanterna_ajuste = coalesce(lanterna_ajuste, '{"ox": 0.5, "oy": 0.35}'::jsonb) || jsonb_build_object('angulo', p_angulo)
   where id = p_id;
end;
$$;
revoke execute on function public.virar_olhar(uuid, numeric) from public, anon;
grant execute on function public.virar_olhar(uuid, numeric) to authenticated;
