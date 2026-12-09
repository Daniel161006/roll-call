-- Caras que un trabajador registró desde su celular y esperan aprobación del encargado
create table if not exists public.caras_pendientes (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  empleado_id text not null,
  descs jsonb not null,
  foto text not null,
  lat double precision, lng double precision, precision_m double precision,
  creado timestamptz not null default now(),
  primary key (empresa_id, empleado_id)
);
alter table public.caras_pendientes enable row level security;
create policy "ver caras pendientes de mi empresa" on public.caras_pendientes for select to authenticated using (privado.es_miembro(empresa_id));
create policy "borrar caras pendientes de mi empresa" on public.caras_pendientes for delete to authenticated using (privado.es_miembro(empresa_id));

-- Consentimiento del trabajador al registrar su cara desde el celular
alter table public.caras_pendientes add column if not exists consentimiento jsonb;
