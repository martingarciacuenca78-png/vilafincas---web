-- Piloto automático: mapa 3D (/mapa), búsquedas de compradores (/busco), reserva de citas desde la web y registro de todo lo que se hace solo.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Dirección exacta del piso que se valora desde el mapa 3D.
alter table public.leads add column if not exists direccion text;

create or replace function public.crm_lead_direccion() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.direccion is not null and new.contacto_id is not null then
    insert into actividades (contacto_id, tipo, autor, texto) values (new.contacto_id, 'sistema', 'Mapa 3D', 'Dirección de la vivienda: ' || new.direccion);
  end if;
  return new;
end $$;
drop trigger if exists crm_lead_direccion on public.leads;
create trigger crm_lead_direccion after insert on public.leads for each row execute function public.crm_lead_direccion();

-- 2) Ajustes del piloto (una sola fila).
create table if not exists public.piloto_ajustes (
  id boolean primary key default true check (id),
  reservas boolean not null default true,        -- reservar visitas desde la web
  enviar_pisos boolean not null default true,    -- email a compradores con los pisos nuevos que encajan
  recordar boolean not null default true,        -- recordatorio el día antes de la cita
  opinion boolean not null default true,         -- pedir opinión después de la visita
  dias integer[] not null default '{1,2,3,4,5}', -- 1 = lunes … 7 = domingo
  manana_de text not null default '09:30', manana_a text not null default '13:00',
  tarde_de text not null default '17:00', tarde_a text not null default '20:00',
  duracion integer not null default 45 check (duracion between 15 and 180),
  cada integer not null default 60 check (cada between 15 and 240),
  antelacion_h integer not null default 12 check (antelacion_h between 0 and 168),
  a_la_vez integer not null default 1 check (a_la_vez between 1 and 20),
  cerrados date[] not null default '{}',         -- vacaciones y fiestas locales (los festivos de Cataluña ya se saltan)
  updated_at timestamptz not null default now()
);
insert into public.piloto_ajustes (id) values (true) on conflict (id) do nothing;

-- 3) Citas: enlace privado del cliente, recordatorio y opinión.
alter table public.citas
  add column if not exists token uuid not null default gen_random_uuid(),
  add column if not exists web boolean not null default false,
  add column if not exists recordatorio_at timestamptz,
  add column if not exists confirmada_at timestamptz,
  add column if not exists opinion_pedida_at timestamptz,
  add column if not exists opinion text,
  add column if not exists opinion_texto text;
create unique index if not exists citas_token_idx on public.citas (token);

-- Reserva sin pisarse: bloquea, comprueba el hueco y los límites, y crea la cita. Devuelve null en token si no se puede.
create or replace function public.reservar_cita(
  p_nombre text, p_tel text, p_email text, p_tipo text, p_piso uuid, p_inicio timestamptz, p_fin timestamptz, p_lugar text, p_notas text, p_titulo text)
returns table (token uuid, cita_id uuid, contacto_id uuid, motivo text) language plpgsql security definer set search_path = public as $$
declare
  v_max integer; v_c uuid; v_id uuid; v_tok uuid;
begin
  perform pg_advisory_xact_lock(815001);
  select a_la_vez into v_max from piloto_ajustes where id;
  if (select count(*) from citas c where c.estado = 'pendiente' and c.inicio_at < p_fin and c.fin_at > p_inicio) >= coalesce(v_max, 1) then
    return query select null::uuid, null::uuid, null::uuid, 'ocupado'; return;
  end if;
  -- Freno contra abusos: como mucho 12 reservas web por hora entre todos.
  if (select count(*) from citas c where c.web and c.created_at > now() - interval '1 hour') >= 12 then
    return query select null::uuid, null::uuid, null::uuid, 'limite'; return;
  end if;
  v_c := crm_contacto_para(p_nombre, p_tel, p_email, case when p_tipo = 'valoracion' then 'propietario' else 'comprador' end, 'web-reserva');
  if (select count(*) from citas c where c.contacto_id = v_c and c.web and c.estado = 'pendiente' and c.inicio_at > now()) >= 3 then
    return query select null::uuid, null::uuid, null::uuid, 'limite'; return;
  end if;
  insert into citas (contacto_id, piso_id, tipo, titulo, inicio_at, fin_at, lugar, notas, web, creado_por)
  values (v_c, p_piso, p_tipo, p_titulo, p_inicio, p_fin, p_lugar, p_notas, true, 'Web')
  returning citas.id, citas.token into v_id, v_tok;
  insert into actividades (contacto_id, piso_id, tipo, autor, texto) values (v_c, p_piso, 'sistema', 'Web',
    'Reservó por la web: ' || p_titulo || ' el ' || to_char(p_inicio at time zone 'Europe/Madrid', 'DD/MM/YYYY "a las" HH24:MI') || '.');
  -- La cita ya está puesta: se cierran las tareas automáticas que pedían concertarla.
  update tareas set hecha_at = now() where tareas.contacto_id = v_c and hecha_at is null and (
    (p_tipo = 'valoracion' and creado_por = 'Automático' and titulo like 'Llamar a %') or
    (p_piso is not null and tareas.piso_id = p_piso and creado_por = 'Piloto' and titulo like '%proponer visita'));
  if p_piso is not null then
    insert into contacto_pisos (contacto_id, piso_id, relacion) values (v_c, p_piso, 'interesado') on conflict on constraint contacto_pisos_contacto_id_piso_id_key do nothing;
  end if;
  return query select v_tok, v_id, v_c, null::text;
end $$;

-- 4) Lo que pide cada comprador en /busco. Cada petición tiene su propio enlace privado (/para-ti/<token>).
create table if not exists public.busquedas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  token uuid not null unique default gen_random_uuid(),
  clave uuid not null default gen_random_uuid(),   -- solo viaja en el email: demuestra que la dirección es suya
  contacto_id uuid not null references public.contactos(id) on delete cascade,
  nombre text not null,
  email text not null,
  municipios text[] not null default '{}',
  tipos text[] not null default '{}',
  precio_max integer,
  habitaciones integer,
  m2 integer,
  extras text[] not null default '{}',
  consentimiento_at timestamptz not null default now(),
  confirmada_at timestamptz,
  baja_at timestamptz,
  ultimo_envio_at timestamptz
);
create index if not exists busquedas_contacto_idx on public.busquedas (contacto_id);
create table if not exists public.busqueda_pisos (
  busqueda_id uuid not null references public.busquedas(id) on delete cascade,
  piso_id uuid not null references public.pisos(id) on delete cascade,
  enviado_at timestamptz,
  reaccion text check (reaccion in ('gusta','no')),
  reaccion_at timestamptz,
  primary key (busqueda_id, piso_id)
);

-- 5) Diario de lo que hace el piloto.
create table if not exists public.piloto_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  accion text not null,
  texto text not null,
  contacto_id uuid references public.contactos(id) on delete set null,
  piso_id uuid references public.pisos(id) on delete set null
);
create index if not exists piloto_log_fecha_idx on public.piloto_log (created_at desc);

alter table public.piloto_ajustes enable row level security;
alter table public.busquedas enable row level security;
alter table public.busqueda_pisos enable row level security;
alter table public.piloto_log enable row level security;

-- Solo el servidor (clave secreta = rol service_role).
revoke all on function public.reservar_cita(text, text, text, text, uuid, timestamptz, timestamptz, text, text, text) from public;
grant execute on function public.reservar_cita(text, text, text, text, uuid, timestamptz, timestamptz, text, text, text) to service_role;
grant select, insert, update, delete on public.piloto_ajustes, public.busquedas, public.busqueda_pisos, public.piloto_log to service_role;
