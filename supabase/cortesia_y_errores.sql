-- Cuentas de cortesía (pruebas del dueño de Rolmo, sin cobro). Solo se asignan desde el panel de Supabase.
alter table public.empresas drop constraint empresas_estado_check;
alter table public.empresas add constraint empresas_estado_check check (estado = any (array['prueba','activa','pausada','cancelada','cortesia']));
-- update public.empresas set estado='cortesia' where id = '...';

-- Registro de errores de la página: cualquiera puede reportar, nadie de fuera puede leer.
create table if not exists public.errores (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  empresa_id uuid,
  pagina text check (char_length(pagina) <= 100),
  mensaje text not null check (char_length(mensaje) <= 400),
  detalle text check (char_length(detalle) <= 800),
  equipo text check (char_length(equipo) <= 200)
);
alter table public.errores enable row level security;
revoke all on public.errores from anon, authenticated;
grant insert (empresa_id, pagina, mensaje, detalle, equipo) on public.errores to anon, authenticated;
create policy "reportar errores" on public.errores for insert to anon, authenticated with check (true);

-- Las cuentas de cortesía también pueden subir registros
do $f$ declare d text; begin
  select pg_get_functiondef('privado.empresa_vigente'::regproc) into d;
  execute replace(d, 'e.estado = ''activa''', 'e.estado in (''activa'',''cortesia'')');
end $f$;
