-- Valorador online gratuito (/valorar): precios de referencia por municipio y datos de la valoración en cada lead.
-- Se puede ejecutar más de una vez sin romper nada.

-- 1) Precio de referencia (€/m²) por municipio. Se edita desde el panel (/panel/precios).
create table if not exists public.precios_zona (
  municipio text primary key,
  eur_m2 integer not null check (eur_m2 between 300 and 30000),
  fuente text,
  updated_at timestamptz not null default now()
);
alter table public.precios_zona enable row level security;

-- Valores iniciales: precio medio de oferta en portales, noviembre 2026 (revisar cada mes).
insert into public.precios_zona (municipio, eur_m2, fuente) values
  ('Viladecans', 3087, 'idealista nov 2026'),
  ('Gavà', 4000, 'idealista nov 2026'),
  ('Castelldefels', 4553, 'idealista nov 2026'),
  ('Sant Boi de Llobregat', 2900, 'idealista nov 2026'),
  ('El Prat de Llobregat', 3250, 'idealista ago 2026'),
  ('Cornellà de Llobregat', 3246, 'idealista nov 2026'),
  ('L''Hospitalet de Llobregat', 3000, 'estimado, revisar'),
  ('Barcelona', 5441, 'idealista nov 2026'),
  ('Sitges', 5500, 'estimado, revisar'),
  ('Begues', 3300, 'estimado, revisar')
on conflict (municipio) do nothing;

-- 2) Datos de la vivienda y resultado de la valoración en cada petición.
alter table public.leads
  add column if not exists m2 integer,
  add column if not exists habitaciones integer,
  add column if not exists banos integer,
  add column if not exists planta text,
  add column if not exists ascensor boolean,
  add column if not exists estado_vivienda text,
  add column if not exists extras text[],
  add column if not exists valor_min integer,
  add column if not exists valor_max integer,
  add column if not exists valor_medio integer;

-- 3) El historial del CRM muestra la valoración y la ficha guarda el valor estimado.
create or replace function public.crm_after_lead() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into actividades (contacto_id, tipo, autor, texto) values (new.contacto_id,
    case when new.valor_medio is not null or new.m2 is not null then 'valoracion' else 'sistema' end,
    case when coalesce(new.origen, '') like 'valorador%' then 'Valorador web' else 'Web' end,
    'Pidió valoración: ' || new.tipo || ' en ' || new.municipio || ' (' || new.cp || '). Plazo: ' || new.plazo ||
    '. ¿Anunciada?: ' || new.anunciada || '. Puntuación ' || new.puntuacion || '.' ||
    coalesce(' Vivienda: ' || new.m2 || ' m², ' || coalesce(new.habitaciones::text, '?') || ' hab., ' ||
      coalesce(new.banos::text, '?') || ' baños, planta ' || coalesce(new.planta, '?') ||
      case when new.ascensor then ' con ascensor' when new.ascensor = false then ' sin ascensor' else '' end ||
      ', ' || coalesce(new.estado_vivienda, '?') ||
      coalesce(', extras: ' || nullif(array_to_string(new.extras, ', '), ''), '') || '.', '') ||
    coalesce(' Valoración online: ' || replace(to_char(new.valor_min, 'FM999,999,999'), ',', '.') || ' – ' || replace(to_char(new.valor_max, 'FM999,999,999'), ',', '.') || ' €.', '') ||
    coalesce(' Origen: ' || new.origen || '.', ''));
  insert into tareas (contacto_id, titulo, vence_at, prioridad, creado_por)
  values (new.contacto_id,
          'Llamar a ' || new.nombre || case when new.valor_medio is not null then ' (hizo la valoración online: concertar visita)' else ' (valoración)' end,
          now() + interval '2 hours',
          case when new.puntuacion >= 80 then 'alta' else 'normal' end, 'Automático');
  if new.valor_medio is not null then
    update contactos set valor_estimado = new.valor_medio where id = new.contacto_id;
  end if;
  return new;
end $$;

-- Permisos para el servidor (clave secreta = rol service_role).
grant select, insert, update, delete on public.precios_zona to service_role;
