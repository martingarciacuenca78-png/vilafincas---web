-- Tour 3D / visita virtual de cada piso (enlace de Matterport, Kuula, CloudPano… o una foto 360).
alter table public.pisos add column if not exists tour_url text;
