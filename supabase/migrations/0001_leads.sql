-- Contactos de propietarios que piden valoración desde la landing.
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  tipo text not null,
  municipio text not null,
  cp text not null,
  plazo text not null,
  anunciada text not null,
  nombre text not null,
  telefono text not null,
  email text not null,
  consentimiento boolean not null,
  puntuacion int not null default 0,
  estado text not null default 'nuevo' check (estado in ('nuevo','contactado','valoracion','exclusiva','descartado')),
  notas text,
  origen text,
  user_agent text
);

-- Solo el servidor (service role) escribe y lee; nada accesible con la clave pública.
alter table public.leads enable row level security;
create index if not exists leads_created_at_idx on public.leads (created_at desc);
