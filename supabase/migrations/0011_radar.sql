-- Radar de captación: anuncios de particulares y consultas de compradores que llegan por email desde los portales
-- (alertas de Idealista, Fotocasa, Habitaclia…). Un script de Gmail los envía a /api/radar.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Anuncios detectados (uno por anuncio del portal; si vuelve a llegar con otro precio se apunta la bajada).
create table if not exists public.radar_anuncios (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  portal text not null,
  portal_id text not null,
  url text not null,
  titulo text,
  municipio text,
  precio integer,
  precio_anterior integer,
  bajadas integer not null default 0,
  m2 integer,
  habitaciones integer,
  particular boolean,
  texto text,
  estado text not null default 'nuevo' check (estado in ('nuevo','contactado','captado','descartado')),
  contacto_id uuid references public.contactos(id) on delete set null,
  asignado_a uuid references public.usuarios(id) on delete set null,
  notas text,
  unique (portal, portal_id)
);
create index if not exists radar_anuncios_estado_idx on public.radar_anuncios (estado, updated_at desc);
alter table public.radar_anuncios enable row level security;

-- 2) Registro de cada email recibido (evita duplicados y ayuda a revisar qué ha entendido el robot).
create table if not exists public.radar_emails (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  message_id text not null unique,
  remitente text,
  asunto text,
  tipo text not null default 'otro' check (tipo in ('alerta','consulta','otro')),
  nuevos integer not null default 0,
  bajadas integer not null default 0,
  resumen text
);
create index if not exists radar_emails_created_idx on public.radar_emails (created_at desc);
alter table public.radar_emails enable row level security;

-- 3) Las consultas de portales entran como mensajes: guardamos de qué portal vienen.
alter table public.mensajes add column if not exists origen text;

create or replace function public.crm_on_mensaje() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.contacto_id is null then
    new.contacto_id := crm_contacto_para(new.nombre, new.telefono, new.email, 'comprador', coalesce(new.origen, 'web-mensaje'));
  end if;
  return new;
end $$;
create or replace function public.crm_after_mensaje() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into actividades (contacto_id, piso_id, tipo, autor, texto) values (new.contacto_id, new.piso_id, 'sistema',
    case when new.origen like 'portal:%' then initcap(substr(new.origen, 8)) else 'Web' end,
    case when new.origen like 'portal:%' then 'Consulta desde ' || initcap(substr(new.origen, 8)) else 'Mensaje desde la web' end ||
    coalesce(' sobre ' || new.piso_titulo, '') || ' (' || new.motivo || ')' || coalesce(': «' || new.mensaje || '»', '.'));
  insert into tareas (contacto_id, piso_id, titulo, vence_at, prioridad, creado_por)
  values (new.contacto_id, new.piso_id,
          case when new.motivo = 'visita' then 'Concertar visita con ' else 'Responder a ' end || new.nombre ||
          case when new.origen like 'portal:%' then ' (' || initcap(substr(new.origen, 8)) || ')' else '' end,
          now() + interval '1 hour', case when new.motivo = 'visita' or new.origen like 'portal:%' then 'alta' else 'normal' end, 'Automático');
  return new;
end $$;

-- Permisos para el servidor (clave secreta = rol service_role).
grant select, insert, update, delete on public.radar_anuncios, public.radar_emails to service_role;
