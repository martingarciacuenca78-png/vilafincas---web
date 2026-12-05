-- Permisos explícitos para que el servidor (clave secreta = rol service_role) pueda usar la tabla.
-- Necesario en proyectos donde las tablas nuevas no se exponen automáticamente a la Data API.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.leads to service_role;
