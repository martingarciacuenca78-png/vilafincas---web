-- CRM (fase 1): usuarios del equipo, fichas de contacto, historial de actividad y tareas.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Personas del equipo que entran al panel con su email y contraseña.
create table if not exists public.usuarios (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nombre text not null,
  email text not null unique,
  pass_hash text not null,
  rol text not null default 'agente' check (rol in ('admin','agente')),
  activo boolean not null default true
);

-- 2) Ficha única de cada persona (propietario, comprador, etc.).
create table if not exists public.contactos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  nombre text not null,
  telefono text,
  email text,
  tipo text not null default 'comprador'
    check (tipo in ('propietario','comprador','inversor','inquilino','colaborador','otro')),
  asignado_a uuid references public.usuarios(id) on delete set null,
  origen text,
  etiquetas text[] not null default '{}',
  notas text,
  ultima_actividad_at timestamptz not null default now()
);
create index if not exists contactos_telefono_idx on public.contactos (telefono);
create index if not exists contactos_email_idx on public.contactos (lower(email));
create index if not exists contactos_ultima_idx on public.contactos (ultima_actividad_at desc);

-- 3) Historial: llamadas, WhatsApp, emails, notas, visitas y avisos del sistema.
create table if not exists public.actividades (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contacto_id uuid not null references public.contactos(id) on delete cascade,
  piso_id uuid references public.pisos(id) on delete set null,
  usuario_id uuid references public.usuarios(id) on delete set null,
  autor text,
  tipo text not null default 'nota'
    check (tipo in ('nota','llamada','whatsapp','email','visita','reunion','valoracion','sistema')),
  resultado text,
  texto text
);
create index if not exists actividades_contacto_idx on public.actividades (contacto_id, created_at desc);

-- 4) Tareas y recordatorios con fecha de vencimiento.
create table if not exists public.tareas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contacto_id uuid references public.contactos(id) on delete cascade,
  piso_id uuid references public.pisos(id) on delete set null,
  titulo text not null,
  detalle text,
  vence_at timestamptz not null,
  prioridad text not null default 'normal' check (prioridad in ('normal','alta')),
  asignado_a uuid references public.usuarios(id) on delete set null,
  creado_por text,
  hecha_at timestamptz
);
create index if not exists tareas_pendientes_idx on public.tareas (vence_at) where hecha_at is null;
create index if not exists tareas_contacto_idx on public.tareas (contacto_id);

-- 5) Enlazar los formularios de la web con su ficha.
alter table public.leads add column if not exists contacto_id uuid references public.contactos(id) on delete set null;
alter table public.mensajes add column if not exists contacto_id uuid references public.contactos(id) on delete set null;

alter table public.usuarios enable row level security;
alter table public.contactos enable row level security;
alter table public.actividades enable row level security;
alter table public.tareas enable row level security;

-- Busca la ficha por teléfono o email; si no existe, la crea. Devuelve su id.
create or replace function public.crm_contacto_para(p_nombre text, p_tel text, p_email text, p_tipo text, p_origen text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_tel text := nullif(regexp_replace(coalesce(p_tel, ''), '^\+?34|\s', '', 'g'), '');
  v_id uuid;
begin
  select id into v_id from contactos
   where (v_tel is not null and telefono = v_tel)
      or (nullif(p_email, '') is not null and lower(email) = lower(p_email))
   order by created_at limit 1;
  if v_id is null then
    insert into contactos (nombre, telefono, email, tipo, origen)
    values (p_nombre, v_tel, nullif(p_email, ''), p_tipo, p_origen) returning id into v_id;
  else
    -- Si un comprador también vende (o al revés), lo marcamos como propietario: es lo más valioso.
    update contactos set
      tipo = case when p_tipo = 'propietario' then 'propietario' else tipo end,
      email = coalesce(email, nullif(p_email, '')),
      updated_at = now(), ultima_actividad_at = now()
    where id = v_id;
  end if;
  return v_id;
end $$;

-- Cada propietario que pide valoración: ficha + historial + tarea "Llamar".
create or replace function public.crm_on_lead() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.contacto_id is null then
    new.contacto_id := crm_contacto_para(new.nombre, new.telefono, new.email, 'propietario', coalesce(new.origen, 'web'));
  end if;
  return new;
end $$;
create or replace function public.crm_after_lead() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into actividades (contacto_id, tipo, autor, texto) values (new.contacto_id, 'sistema', 'Web',
    'Pidió valoración: ' || new.tipo || ' en ' || new.municipio || ' (' || new.cp || '). Plazo: ' || new.plazo ||
    '. ¿Anunciada?: ' || new.anunciada || '. Puntuación ' || new.puntuacion || '.');
  insert into tareas (contacto_id, titulo, vence_at, prioridad, creado_por)
  values (new.contacto_id, 'Llamar a ' || new.nombre || ' (valoración)', now() + interval '2 hours',
          case when new.puntuacion >= 80 then 'alta' else 'normal' end, 'Automático');
  return new;
end $$;
drop trigger if exists crm_lead_before on public.leads;
create trigger crm_lead_before before insert on public.leads for each row execute function public.crm_on_lead();
drop trigger if exists crm_lead_after on public.leads;
create trigger crm_lead_after after insert on public.leads for each row execute function public.crm_after_lead();

-- Cada mensaje de comprador: ficha + historial + tarea "Responder".
create or replace function public.crm_on_mensaje() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.contacto_id is null then
    new.contacto_id := crm_contacto_para(new.nombre, new.telefono, new.email, 'comprador', 'web-mensaje');
  end if;
  return new;
end $$;
create or replace function public.crm_after_mensaje() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into actividades (contacto_id, piso_id, tipo, autor, texto) values (new.contacto_id, new.piso_id, 'sistema', 'Web',
    'Mensaje desde la web' || coalesce(' sobre ' || new.piso_titulo, '') || ' (' || new.motivo || ')' || coalesce(': «' || new.mensaje || '»', '.'));
  insert into tareas (contacto_id, piso_id, titulo, vence_at, prioridad, creado_por)
  values (new.contacto_id, new.piso_id,
          case when new.motivo = 'visita' then 'Concertar visita con ' else 'Responder a ' end || new.nombre,
          now() + interval '2 hours', case when new.motivo = 'visita' then 'alta' else 'normal' end, 'Automático');
  return new;
end $$;
drop trigger if exists crm_mensaje_before on public.mensajes;
create trigger crm_mensaje_before before insert on public.mensajes for each row execute function public.crm_on_mensaje();
drop trigger if exists crm_mensaje_after on public.mensajes;
create trigger crm_mensaje_after after insert on public.mensajes for each row execute function public.crm_after_mensaje();

-- Pasar a fichas los contactos que ya había (solo los que aún no tienen ficha).
do $$
declare r record;
begin
  for r in select * from leads where contacto_id is null order by created_at loop
    update leads set contacto_id = crm_contacto_para(r.nombre, r.telefono, r.email, 'propietario', coalesce(r.origen, 'web')) where id = r.id;
    insert into actividades (contacto_id, created_at, tipo, autor, texto)
    select contacto_id, r.created_at, 'sistema', 'Web',
      'Pidió valoración: ' || r.tipo || ' en ' || r.municipio || ' (' || r.cp || '). Plazo: ' || r.plazo || '.' ||
      coalesce(' Notas: ' || r.notas, '')
    from leads where id = r.id;
  end loop;
  for r in select * from mensajes where contacto_id is null order by created_at loop
    update mensajes set contacto_id = crm_contacto_para(r.nombre, r.telefono, r.email, 'comprador', 'web-mensaje') where id = r.id;
    insert into actividades (contacto_id, created_at, piso_id, tipo, autor, texto)
    select contacto_id, r.created_at, r.piso_id, 'sistema', 'Web',
      'Mensaje desde la web' || coalesce(' sobre ' || r.piso_titulo, '') || coalesce(': «' || r.mensaje || '»', '.')
    from mensajes where id = r.id;
  end loop;
  update contactos c set ultima_actividad_at = coalesce((select max(created_at) from actividades a where a.contacto_id = c.id), c.created_at);
end $$;

-- Permisos para el servidor (clave secreta = rol service_role).
grant usage on schema public to service_role;
grant select, insert, update, delete on public.usuarios, public.contactos, public.actividades, public.tareas to service_role;
grant execute on function public.crm_contacto_para(text, text, text, text, text) to service_role;
