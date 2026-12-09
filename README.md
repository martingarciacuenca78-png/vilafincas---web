# VILAFINCAS web

Web y sistema de captación de propietarios de VILAFINCAS (Viladecans, Barcelona).

Stack: Next.js (App Router) + Supabase + Vercel.

## Rutas
- `/` — portada provisional.
- `/vender` — landing de captación: vídeo, método en 3 fases y formulario de valoración en 5 pasos.
- `/panel` — panel privado (con contraseña) para ver los contactos, cambiar su estado y apuntar notas.
- `POST /api/leads` — valida el formulario y guarda el contacto en la tabla `leads` de Supabase, con una puntuación de interés.

## Puesta en marcha
1. `npm install`
2. Copia `.env.example` a `.env.local` y rellena `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (la clave `sb_secret_…`).
3. Ejecuta `supabase/migrations/0001_leads.sql` en el SQL Editor de Supabase.
4. `npm run dev` y abre http://localhost:3000/vender

Sin las variables de Supabase el formulario responde "El formulario aún no está conectado." y no guarda nada.

## Panel de contactos
Define `ADMIN_PASSWORD` (una contraseña larga) en Vercel y vuelve a desplegar. Entra en `/panel`. Cambiar la contraseña cierra todas las sesiones abiertas. El panel usa las mismas variables de Supabase y las columnas `estado` y `notas` que ya existen en `leads`.

## Aviso por email
Cada contacto nuevo envía un email a `LEAD_NOTIFY_EMAIL` vía Resend (`RESEND_API_KEY`). Sin dominio verificado en Resend solo puede enviarse al email de la cuenta de Resend; al verificar el dominio, define `LEAD_FROM_EMAIL`.

Recuerda: al cambiar variables de entorno en Vercel hay que volver a desplegar.

## Pendiente
- Confirmación al propietario por email y WhatsApp.
- Meta Pixel + Conversions API (evento `Lead`).
- Vídeo real, opiniones reales de clientes y textos legales (privacidad, cookies).

## Web pública y pisos

- Páginas: `/` (portada), `/pisos` (listado con filtros), `/pisos/[slug]` (ficha con galería y formulario), `/quienes-somos`, `/contacto`. La landing de captación sigue en `/vender` y se enlaza desde toda la web.
- Pisos: se gestionan en `/panel/pisos` (crear, editar, fotos, estado). Solo se ven en la web los pisos «Publicado» y «Reservado». Mientras no haya ninguno, la web muestra pisos de **ejemplo** marcados como tales (`src/lib/pisos.ts`).
- Mensajes de compradores: `/api/contacto` → tabla `mensajes`, visibles en `/panel/mensajes` y con aviso por email (Resend).
- Antes de usar el panel de pisos, ejecuta `supabase/migrations/0003_pisos_mensajes.sql` en el SQL Editor de Supabase (crea las tablas, los permisos y la carpeta pública de fotos `pisos`).
- Datos de contacto de la agencia (teléfono, dirección, WhatsApp, horario): `src/lib/site.ts`.
