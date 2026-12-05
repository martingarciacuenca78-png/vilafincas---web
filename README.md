# VILAFINCAS web

Web y sistema de captación de propietarios de VILAFINCAS (Viladecans, Barcelona).

Stack: Next.js (App Router) + Supabase + Vercel.

## Rutas
- `/` — portada provisional.
- `/vender` — landing de captación: vídeo, método en 3 fases y formulario de valoración en 5 pasos.
- `POST /api/leads` — valida el formulario y guarda el contacto en la tabla `leads` de Supabase, con una puntuación de interés.

## Puesta en marcha
1. `npm install`
2. Copia `.env.example` a `.env.local` y rellena `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (la clave `sb_secret_…`).
3. Ejecuta `supabase/migrations/0001_leads.sql` en el SQL Editor de Supabase.
4. `npm run dev` y abre http://localhost:3000/vender

Sin las variables de Supabase el formulario responde "El formulario aún no está conectado." y no guarda nada.

## Aviso por email
Cada contacto nuevo envía un email a `LEAD_NOTIFY_EMAIL` vía Resend (`RESEND_API_KEY`). Sin dominio verificado en Resend solo puede enviarse al email de la cuenta de Resend; al verificar el dominio, define `LEAD_FROM_EMAIL`.

Recuerda: al cambiar variables de entorno en Vercel hay que volver a desplegar.

## Pendiente
- Confirmación al propietario por email y WhatsApp.
- Meta Pixel + Conversions API (evento `Lead`).
- Panel interno para ver y gestionar los contactos.
- Vídeo real, opiniones reales de clientes y textos legales (privacidad, cookies).
