-- Dossier de captación: presentación con la valoración y el plan de venta para la cita con el propietario.
-- Uno por contacto. Se edita en /panel/contactos/<id>/dossier y el propietario lo puede abrir con su enlace privado.
-- Se puede ejecutar más de una vez sin romper nada.

create table if not exists public.dossiers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  contacto_id uuid not null unique references public.contactos(id) on delete cascade,
  piso_id uuid references public.pisos(id) on delete set null,
  token text not null unique,
  datos jsonb not null default '{}'::jsonb,
  creado_por text,
  aperturas integer not null default 0,
  abierto_at timestamptz
);
alter table public.dossiers enable row level security;

-- Permisos para el servidor (clave secreta = rol service_role).
grant select, insert, update, delete on public.dossiers to service_role;
