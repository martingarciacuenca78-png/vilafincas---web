-- Programa de referidos: cada cliente, vecino o conocido tiene su enlace para recomendar a VILAFINCAS.
-- Si alguien llega por su enlace y se cierra la venta, el CRM avisa de que toca entregarle la recompensa.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Quién recomienda: una ficha del CRM con su código personal (enlace /r/<codigo>).
create table if not exists public.recomendadores (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contacto_id uuid not null unique references public.contactos(id) on delete cascade,
  codigo text not null unique check (codigo ~ '^[a-z0-9-]{4,40}$'),
  activo boolean not null default true,
  invitado_at timestamptz,
  creado_por text
);

-- 2) A quién ha recomendado y cómo va su recompensa. Una persona solo cuenta una vez (la primera recomendación).
create table if not exists public.referidos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  recomendador_id uuid not null references public.recomendadores(id) on delete cascade,
  contacto_id uuid not null unique references public.contactos(id) on delete cascade,
  via text not null default 'manual' check (via in ('valorador','formulario','manual')),
  ya_estaba boolean not null default false,
  recompensa_estado text not null default 'pendiente'
    check (recompensa_estado in ('pendiente','a_entregar','entregada','no_aplica')),
  recompensa text,
  entregada_at timestamptz,
  notas text
);
create index if not exists referidos_recomendador_idx on public.referidos (recomendador_id);

-- 3) Condiciones del programa (una sola fila). La recompensa y las bases las decide la agencia en /panel/referidos.
create table if not exists public.referidos_ajustes (
  id integer primary key default 1 check (id = 1),
  recompensa text,
  bases text,
  mensaje text,
  updated_at timestamptz not null default now()
);
insert into public.referidos_ajustes (id) values (1) on conflict (id) do nothing;

alter table public.recomendadores enable row level security;
alter table public.referidos enable row level security;
alter table public.referidos_ajustes enable row level security;

-- Permisos para el servidor (clave secreta = rol service_role).
grant select, insert, update, delete on public.recomendadores to service_role;
grant select, insert, update, delete on public.referidos to service_role;
grant select, insert, update, delete on public.referidos_ajustes to service_role;
