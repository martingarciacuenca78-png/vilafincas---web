-- CRM (fase 4): plantillas de mensajes, documentos y operaciones con comisiones.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Plantillas de WhatsApp y email con huecos: {nombre} {piso} {precio} {enlace} {agente} {fecha}
create table if not exists public.plantillas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null,
  canal text not null default 'whatsapp' check (canal in ('whatsapp','email')),
  asunto text,
  texto text not null,
  orden integer not null default 0
);
alter table public.plantillas enable row level security;
insert into public.plantillas (nombre, canal, asunto, texto, orden)
select * from (values
  ('Primer contacto propietario', 'whatsapp', null, 'Hola {nombre}, soy {agente} de VILAFINCAS. Hemos recibido tu petición de valoración. ¿Te va bien que te llame hoy o mañana para comentarla? Son 5 minutos.', 1),
  ('No contesta (propietario)', 'whatsapp', null, 'Hola {nombre}, te he intentado llamar por la valoración de tu vivienda. ¿A qué hora te va mejor que te llame?', 2),
  ('Confirmar visita', 'whatsapp', null, 'Hola {nombre}, te confirmo la visita a {piso} el {fecha}. Cualquier cosa me dices. ¡Hasta pronto! {agente} (VILAFINCAS)', 3),
  ('Después de la visita', 'whatsapp', null, 'Hola {nombre}, ¿qué te pareció {piso}? Si quieres verlo otra vez o tienes dudas sobre el precio o la hipoteca, dime y lo vemos.', 4),
  ('Enviar valoración', 'email', 'Valoración de tu vivienda', 'Hola {nombre}:

Te adjunto la valoración de tu vivienda que comentamos. Cuando la hayas revisado, me dices y vemos los siguientes pasos sin ningún compromiso.

Un saludo,
{agente}
VILAFINCAS · 936 37 57 77', 5),
  ('Piso que te puede encajar', 'email', 'Un piso que te puede interesar', 'Hola {nombre}:

Ha entrado un piso que encaja con lo que buscas: {piso} por {precio}.

Lo tienes aquí: {enlace}

Si te interesa, te lo enseño cuando te vaya bien.

Un saludo,
{agente}
VILAFINCAS · 936 37 57 77', 6)
) as v(nombre, canal, asunto, texto, orden)
where not exists (select 1 from public.plantillas);

-- 2) Documentos de clientes y pisos (DNI, nota simple, encargo, arras, escritura…). Carpeta privada.
create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contacto_id uuid references public.contactos(id) on delete cascade,
  piso_id uuid references public.pisos(id) on delete cascade,
  nombre text not null,
  tipo text not null default 'otro'
    check (tipo in ('dni','nota_simple','encargo','arras','escritura','certificado','valoracion','otro')),
  path text not null,
  tamano integer,
  subido_por text
);
create index if not exists documentos_contacto_idx on public.documentos (contacto_id);
create index if not exists documentos_piso_idx on public.documentos (piso_id);
alter table public.documentos enable row level security;
insert into storage.buckets (id, name, public, file_size_limit)
values ('documentos', 'documentos', false, 15728640)
on conflict (id) do nothing;

-- 3) Operaciones (ventas) y comisiones.
create table if not exists public.operaciones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  piso_id uuid references public.pisos(id) on delete set null,
  titulo text not null,
  vendedor_id uuid references public.contactos(id) on delete set null,
  comprador_id uuid references public.contactos(id) on delete set null,
  agente_id uuid references public.usuarios(id) on delete set null,
  precio integer,
  comision_pct numeric(5,2),
  comision_fija integer,
  reparto_agente_pct numeric(5,2),
  estado text not null default 'reservada' check (estado in ('reservada','arras','escriturada','cobrada','caida')),
  fecha_arras date,
  fecha_escritura date,
  fecha_cobro date,
  notas text
);
create index if not exists operaciones_estado_idx on public.operaciones (estado, created_at desc);
alter table public.operaciones enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.plantillas, public.documentos, public.operaciones to service_role;
