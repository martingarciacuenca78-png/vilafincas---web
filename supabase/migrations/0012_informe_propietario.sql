-- Informe semanal al propietario: visitas del anuncio en la web, interesados, visitas hechas,
-- mercado de la zona y una recomendación de la agencia. Se puede ejecutar más de una vez sin romper nada.

-- 1) Cuántas veces se ve cada anuncio en la web (una fila por piso y día).
create table if not exists public.piso_vistas (
  piso_id uuid not null references public.pisos(id) on delete cascade,
  dia date not null,
  vistas integer not null default 0,
  primary key (piso_id, dia)
);
alter table public.piso_vistas enable row level security;

create or replace function public.sumar_vista(p_piso uuid) returns void language sql security definer set search_path = public as $$
  insert into piso_vistas (piso_id, dia, vistas)
  select p_piso, (now() at time zone 'Europe/Madrid')::date, 1
  where exists (select 1 from pisos where id = p_piso and estado in ('publicado','reservado'))
  on conflict (piso_id, dia) do update set vistas = piso_vistas.vistas + 1;
$$;

-- 2) Ajustes del informe en cada piso: activarlo o no y la recomendación escrita por la agencia.
alter table public.pisos
  add column if not exists informe_activo boolean not null default true,
  add column if not exists informe_nota text,
  add column if not exists informe_nota_at timestamptz;

-- 3) Lo que dijo el comprador en cada visita (sale en el informe, sin su nombre).
alter table public.citas add column if not exists opinion text;

-- 4) Registro de informes enviados (para no repetir y para ver el último).
create table if not exists public.informes_propietario (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  piso_id uuid not null references public.pisos(id) on delete cascade,
  email text,
  via text not null default 'auto' check (via in ('auto','manual','copia')),
  enviado_por text,
  vistas integer,
  interesados integer,
  visitas integer
);
create index if not exists informes_propietario_piso_idx on public.informes_propietario (piso_id, created_at desc);
alter table public.informes_propietario enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.piso_vistas to service_role;
grant select, insert, update, delete on public.informes_propietario to service_role;
grant execute on function public.sumar_vista(uuid) to service_role;
