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

## Seguimiento automático por email
Requiere ejecutar `supabase/migrations/0003_seguimiento.sql` y definir `CRON_SECRET` en Vercel.

- **Al propietario** (solo a quien pidió valoración y aceptó que le contactemos; cada email lleva enlace de baja en `/baja`):
  - Bienvenida al momento: qué pasa ahora.
  - Día 2, si sigue en estado *Nuevo*: "¿cuándo te va bien que hablemos?".
  - Día 7, si sigue en *Nuevo* o *Contactado*: 3 consejos antes de vender.
  - Se para si pasa a *Valoración*, *Exclusiva* o *Descartado*, o si se da de baja. Los contactos de más de 14 días no reciben nada.
  - Solo se activa con dominio verificado en Resend (`LEAD_FROM_EMAIL`); sin él Resend no deja escribir a terceros.
- **A la agencia**: el aviso de cada contacto nuevo marca 🔥 los calientes (puntuación ≥ 80), y cada mañana a las 9:00 (8:00 UTC) llega un resumen con los contactos en *Nuevo* calientes o con más de 24 h sin llamar.

El cron está en `vercel.json` (`/api/cron/seguimiento`, una vez al día, válido en el plan gratuito).

## SEO local
- `/sitemap.xml` y `/robots.txt` automáticos (el panel, la API y `/baja` no se indexan).
- Ficha de empresa para Google (schema.org `RealEstateAgent`) con los datos de `src/lib/site.ts`: rellena dirección y teléfono allí.
- Páginas `/vender-piso/<municipio>` (Viladecans, Gavà, Castelldefels…) para búsquedas como "vender piso en Gavà". Se editan en `src/lib/zonas-seo.ts`.

## Informe semanal de marketing
Los lunes, el mismo cron envía a `LEAD_NOTIFY_EMAIL` un informe: propietarios nuevos de la semana frente a la anterior, calientes, municipios, mensajes de la web, bajas y en qué estado están los contactos.

## Pendiente
- Confirmación al propietario por WhatsApp.
- Meta Pixel + Conversions API (evento `Lead`).
- Vídeo real, opiniones reales de clientes y textos legales (privacidad, cookies).

## Web pública y pisos

- Páginas: `/` (portada), `/pisos` (listado con filtros), `/pisos/[slug]` (ficha con galería y formulario), `/quienes-somos`, `/contacto`. La landing de captación sigue en `/vender` y se enlaza desde toda la web.
- Pisos: se gestionan en `/panel/pisos` (crear, editar, fotos, estado). Solo se ven en la web los pisos «Publicado» y «Reservado». Mientras no haya ninguno, la web muestra pisos de **ejemplo** marcados como tales (`src/lib/pisos.ts`).
- Mensajes de compradores: `/api/contacto` → tabla `mensajes`, visibles en `/panel/mensajes` y con aviso por email (Resend).
- Antes de usar el panel de pisos, ejecuta `supabase/migrations/0004_pisos_mensajes.sql` en el SQL Editor de Supabase (crea las tablas, los permisos y la carpeta pública de fotos `pisos`).
- Datos de contacto de la agencia (teléfono, dirección, WhatsApp, horario): `src/lib/site.ts`.
