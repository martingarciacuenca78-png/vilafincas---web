-- Viviendas en venta que se gestionan desde /panel/pisos y se muestran en la web.
create table if not exists public.pisos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  slug text not null unique,
  ref text,
  titulo text not null,
  tipo text not null default 'Piso',
  municipio text not null,
  barrio text,
  precio integer,
  m2 integer,
  habitaciones integer,
  banos integer,
  planta text,
  ascensor boolean not null default false,
  terraza boolean not null default false,
  balcon boolean not null default false,
  parking boolean not null default false,
  trastero boolean not null default false,
  piscina boolean not null default false,
  aire boolean not null default false,
  calefaccion boolean not null default false,
  cert_energetico text,
  descripcion text,
  fotos text[] not null default '{}',
  destacado boolean not null default false,
  estado text not null default 'borrador' check (estado in ('borrador','publicado','reservado','vendido'))
);
alter table public.pisos enable row level security;
create index if not exists pisos_estado_idx on public.pisos (estado, destacado desc, created_at desc);

-- Mensajes de compradores (ficha de un piso o página de contacto).
create table if not exists public.mensajes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null,
  telefono text not null,
  email text not null,
  mensaje text,
  motivo text not null default 'info',
  piso_id uuid references public.pisos(id) on delete set null,
  piso_titulo text,
  consentimiento boolean not null,
  estado text not null default 'nuevo' check (estado in ('nuevo','contactado','cerrado')),
  notas text,
  user_agent text
);
alter table public.mensajes enable row level security;
create index if not exists mensajes_created_at_idx on public.mensajes (created_at desc);

-- Permisos para el servidor (clave secreta = rol service_role).
grant usage on schema public to service_role;
grant select, insert, update, delete on public.pisos to service_role;
grant select, insert, update, delete on public.mensajes to service_role;

-- Carpeta pública de fotos de los pisos (solo el servidor sube y borra).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pisos', 'pisos', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
