-- CRM (fase 2): agenda de citas y embudo (kanban) de captación y de venta.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Etapa del embudo y valor estimado de cada contacto.
alter table public.contactos
  add column if not exists etapa text not null default 'nuevo',
  add column if not exists valor_estimado integer,
  add column if not exists etapa_at timestamptz not null default now();
create index if not exists contactos_etapa_idx on public.contactos (tipo, etapa);

-- Propietarios: la etapa empieza igual que el estado de su petición de valoración.
update public.contactos c set etapa = l.estado
from (select distinct on (contacto_id) contacto_id, estado from public.leads where contacto_id is not null order by contacto_id, created_at desc) l
where l.contacto_id = c.id and c.etapa = 'nuevo' and l.estado <> 'nuevo';
-- Compradores que ya han sido atendidos.
update public.contactos c set etapa = 'contactado'
where c.tipo <> 'propietario' and c.etapa = 'nuevo'
  and exists (select 1 from public.mensajes m where m.contacto_id = c.id and m.estado <> 'nuevo');

-- 2) Agenda: visitas, valoraciones, firmas, notaría…
create table if not exists public.citas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contacto_id uuid references public.contactos(id) on delete cascade,
  piso_id uuid references public.pisos(id) on delete set null,
  usuario_id uuid references public.usuarios(id) on delete set null,
  tipo text not null default 'visita'
    check (tipo in ('visita','valoracion','captacion','firma','notaria','reunion','otro')),
  titulo text not null,
  inicio_at timestamptz not null,
  fin_at timestamptz not null,
  lugar text,
  notas text,
  estado text not null default 'pendiente' check (estado in ('pendiente','hecha','cancelada','no_show')),
  creado_por text
);
create index if not exists citas_inicio_idx on public.citas (inicio_at);
create index if not exists citas_contacto_idx on public.citas (contacto_id);
alter table public.citas enable row level security;

-- 3) Enlace privado de calendario de cada persona (para verlo en Google Calendar / iPhone).
alter table public.usuarios add column if not exists cal_token uuid not null default gen_random_uuid();
create unique index if not exists usuarios_cal_token_idx on public.usuarios (cal_token);

grant usage on schema public to service_role;
grant select, insert, update, delete on public.citas to service_role;
