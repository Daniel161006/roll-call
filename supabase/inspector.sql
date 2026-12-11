-- Acceso temporal de solo lectura para un inspector (STPS). La empresa crea un enlace que vence en 7 días.
create table if not exists public.accesos_inspector (
  id uuid primary key default gen_random_uuid(),
  token_hash text unique not null,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nombre text check (char_length(nombre) <= 120),
  desde date not null,
  hasta date not null,
  vence timestamptz not null,
  creado timestamptz not null default now(),
  creado_por uuid,
  revocado boolean not null default false,
  usos int not null default 0,
  ultimo_uso timestamptz
);
alter table public.accesos_inspector enable row level security;
revoke all on public.accesos_inspector from anon, authenticated;
grant select on public.accesos_inspector to authenticated;
drop policy if exists "ver accesos de mi empresa" on public.accesos_inspector;
create policy "ver accesos de mi empresa" on public.accesos_inspector for select to authenticated using (privado.es_miembro(empresa_id));

-- Crear un enlace (solo miembros de la empresa). Regresa el código una sola vez; se guarda solo su huella.
create or replace function public.inspector_crear(p_desde date, p_hasta date, p_nombre text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_emp uuid; v_tok text;
begin
  select empresa_id into v_emp from miembros where user_id = auth.uid() limit 1;
  if v_emp is null then raise exception 'No se encontró tu empresa'; end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde then raise exception 'Revisa las fechas'; end if;
  if p_hasta - p_desde > 800 then raise exception 'El periodo es demasiado largo'; end if;
  if (select count(*) from accesos_inspector where empresa_id = v_emp and not revocado and vence > now()) >= 10 then
    raise exception 'Ya tienes 10 enlaces activos; cancela alguno'; end if;
  v_tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into accesos_inspector (token_hash, empresa_id, nombre, desde, hasta, vence, creado_por)
  values (encode(sha256(convert_to(v_tok, 'UTF8')), 'hex'), v_emp, left(p_nombre, 120), p_desde, p_hasta, now() + interval '7 days', auth.uid());
  return v_tok;
end $$;

create or replace function public.inspector_revocar(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update accesos_inspector set revocado = true where id = p_id and privado.es_miembro(empresa_id);
end $$;

-- Lo que ve el inspector: datos de asistencia del periodo, sin caras, huellas ni fotos.
create or replace function public.inspector_ver(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a accesos_inspector;
begin
  if p_token is null or length(p_token) < 40 then raise exception 'Enlace no válido'; end if;
  select * into a from accesos_inspector where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if a.id is null or a.revocado or a.vence < now() then raise exception 'Este enlace ya no es válido. Pide uno nuevo a la empresa.'; end if;
  update accesos_inspector set usos = usos + 1, ultimo_uso = now() where id = a.id;
  return jsonb_build_object(
    'empresa', (select nombre from empresas where id = a.empresa_id),
    'desde', a.desde, 'hasta', a.hasta, 'vence', a.vence, 'generado', now(),
    'empleados', coalesce((select jsonb_agg((e.datos - 'desc' - 'foto' - 'fp' - 'campo') || jsonb_build_object('id', e.id, 'activo', e.activo) order by e.datos->>'nom')
                  from empleados e where e.empresa_id = a.empresa_id), '[]'::jsonb),
    'registros', coalesce((select jsonb_agg((r.datos - 'foto') || jsonb_build_object('lat', r.lat, 'lng', r.lng, 'anulado_db', r.anulado) order by r.ts)
                  from registros r where r.empresa_id = a.empresa_id and r.fecha between a.desde and a.hasta), '[]'::jsonb));
end $$;

revoke all on function public.inspector_crear(date, date, text) from public, anon;
revoke all on function public.inspector_revocar(uuid) from public, anon;
grant execute on function public.inspector_crear(date, date, text) to authenticated;
grant execute on function public.inspector_revocar(uuid) to authenticated;
grant execute on function public.inspector_ver(text) to anon, authenticated;
