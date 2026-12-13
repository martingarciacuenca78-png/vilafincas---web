-- Seguimiento automático por email de cada propietario (bienvenida, día 2, día 7).
alter table public.leads
  add column if not exists baja_token uuid not null default gen_random_uuid(),
  add column if not exists seguimiento_baja boolean not null default false,
  add column if not exists email_bienvenida_at timestamptz,
  add column if not exists email_dia2_at timestamptz,
  add column if not exists email_dia7_at timestamptz;

create unique index if not exists leads_baja_token_idx on public.leads (baja_token);
