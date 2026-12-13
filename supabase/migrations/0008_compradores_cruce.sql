-- CRM (fase 3): qué busca cada comprador, relación contactos ↔ pisos y cruce automático.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Lo que busca cada comprador / inversor / inquilino.
alter table public.contactos
  add column if not exists busca_activa boolean not null default false,
  add column if not exists busca_municipios text[] not null default '{}',
  add column if not exists busca_tipos text[] not null default '{}',
  add column if not exists busca_precio_min integer,
  add column if not exists busca_precio_max integer,
  add column if not exists busca_habitaciones integer,
  add column if not exists busca_m2 integer,
  add column if not exists busca_extras text[] not null default '{}',
  add column if not exists busca_notas text;

-- 2) Relación de cada contacto con cada piso: propietario, interesado, enviado, visitado, oferta, descartado.
create table if not exists public.contacto_pisos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  contacto_id uuid not null references public.contactos(id) on delete cascade,
  piso_id uuid not null references public.pisos(id) on delete cascade,
  relacion text not null default 'interesado'
    check (relacion in ('propietario','interesado','enviado','visitado','oferta','descartado')),
  nota text,
  unique (contacto_id, piso_id)
);
create index if not exists contacto_pisos_piso_idx on public.contacto_pisos (piso_id);
alter table public.contacto_pisos enable row level security;

-- Quien escribió preguntando por un piso queda como "interesado" en él.
insert into public.contacto_pisos (contacto_id, piso_id, relacion, created_at)
select distinct on (contacto_id, piso_id) contacto_id, piso_id, 'interesado', created_at
from public.mensajes where contacto_id is not null and piso_id is not null
on conflict (contacto_id, piso_id) do nothing;

create or replace function public.crm_interes_mensaje() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.contacto_id is not null and new.piso_id is not null then
    insert into contacto_pisos (contacto_id, piso_id, relacion) values (new.contacto_id, new.piso_id, 'interesado')
    on conflict (contacto_id, piso_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists crm_mensaje_interes on public.mensajes;
create trigger crm_mensaje_interes after insert on public.mensajes for each row execute function public.crm_interes_mensaje();

-- Fecha en que se publicó cada piso (para avisar de los pisos nuevos que encajan).
alter table public.pisos add column if not exists publicado_at timestamptz;
update public.pisos set publicado_at = coalesce(publicado_at, updated_at, created_at) where estado in ('publicado','reservado');
create or replace function public.crm_piso_publicado() returns trigger language plpgsql as $$
begin
  if new.estado in ('publicado','reservado') and new.publicado_at is null then new.publicado_at := now(); end if;
  return new;
end $$;
drop trigger if exists crm_piso_publicado on public.pisos;
create trigger crm_piso_publicado before insert or update on public.pisos for each row execute function public.crm_piso_publicado();

grant usage on schema public to service_role;
grant select, insert, update, delete on public.contacto_pisos to service_role;
