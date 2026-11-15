# Landing de Agrover

Superficie pública en `agrover.lat` ([ADR-0010](../../docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md)). Es HTML y CSS estáticos en `public/` servidos con Workers Static Assets, más un Worker (`src/index.ts`) que atiende `POST /api/contact` y `GET /api/config` para enviar leads por email vía Resend.

## Desarrollo

```bash
pnpm --filter @agrover/landing dev        # wrangler dev; landing en http://127.0.0.1:8787 o el puerto que indique
pnpm --filter @agrover/landing test       # recorrido visitante + validación de contacto (node:test)
pnpm --filter @agrover/landing typecheck  # tsc --noEmit
pnpm --filter @agrover/landing build      # wrangler deploy --dry-run --outdir=dist
```

Para probar el formulario sin Resend real, `wrangler.dev` puede usar un secret local:

```bash
# apps/landing/.dev.vars (no commitear)
RESEND_API_KEY=re_xxx
# TURNSTILE_SECRET_KEY=  # opcional
```

Sin `RESEND_API_KEY`, `POST /api/contact` responde 500 (configuración incompleta). Con honeypot (`website` relleno) responde `{ok:true}` sin enviar. Los tests unitarios mockean el `fetch` a Resend/Turnstile.

## Formulario de contacto → Resend

| Pieza | Detalle |
|---|---|
| Endpoint | `POST /api/contact` (JSON o form-data) |
| Config pública | `GET /api/config` → `{ turnstileSiteKey }` |
| Remitente | `Agrover <contacto@agrover.lat>` |
| Destino del lead | var `CONTACT_TO` (default `jpgallegos20@gmail.com`) |
| Reply-To | email del lead |
| Confirmación | email corto al lead **sólo si** `TURNSTILE_SECRET_KEY` está seteado (evita bombardeo a terceros); best-effort vía `waitUntil`, no bloquea el `{ok:true}` |
| Anti-spam | honeypot `website` + Turnstile opcional (recomendado en producción) |

### Variables y secretos

En `wrangler.jsonc` → `vars` (públicas, van al Worker):

- `CONTACT_TO` — destinatario de los leads
- `TURNSTILE_SITE_KEY` — site key de Turnstile; dejá `""` para desactivar el widget

Secretos (nunca en el repo):

```bash
pnpm --filter @agrover/landing exec wrangler secret put RESEND_API_KEY
pnpm --filter @agrover/landing exec wrangler secret put TURNSTILE_SECRET_KEY   # opcional
```

Si `TURNSTILE_SECRET_KEY` está seteado, el Worker exige y verifica el token `cf-turnstile-response` contra `https://challenges.cloudflare.com/turnstile/v0/siteverify` (incluye `CF-Connecting-IP` como `remoteip`). El front sólo monta el widget si `GET /api/config` devuelve una site key no vacía.

Dominio de envío: el From usa `contacto@agrover.lat`; el dominio tiene que estar verificado en Resend antes del deploy productivo.

## Acceso a la demo

Los enlaces marcados con `data-dashboard-link` apuntan a `https://dash.agrover.lat`, el valor de `<meta name="agrover:dashboard-url">`. Funcionan sin JavaScript. En `localhost` o `127.0.0.1`, `public/app.js` los dirige a `http://127.0.0.1:5173` (`vite dev` del dashboard). Para publicar la landing en otro destino, cambiar ese meta y el `href` por defecto de los enlaces.

## Video de fondo del hero

El hero reproduce `public/assets/hero-rover-campo.mp4` (animación 3D ilustrativa del T.A.T.U. en un lote de soja, 1920×1080, 30 fps, loop de 10 s, H.264 sin audio, menos de 4 MB) con `public/assets/hero-rover-campo-poster.jpg` como poster (primer cuadro). Lleva la leyenda de que no es una grabación de campo. Con `prefers-reduced-motion: reduce`, `app.js` lo pausa y queda el poster. El modelo 3D y la herramienta de render no viven en el repo: sólo el video final.

## Identidad visual

Paleta en variables CSS (`--verde-profundo`, `--salvia`, `--crema`, `--terracota`, `--casi-negro`), sin azules, y tipografía Plus Jakarta Sans (400/600/800, Google Fonts) con fallback `system-ui`. Los tests verifican el contraste WCAG AA de las combinaciones de texto.

## Video demostrativo

El video completo del pitch es una pieza independiente del dashboard ([ADR-0006](../../docs/adr/0006-demo-simulada-sin-rover-fisico.md)). Mientras no exista el activo, la sección muestra el estado **"Video en preparación"**.

Para incorporarlo, agregar el archivo en `public/media/tatu-demo.mp4` (la ruta está configurada en `<meta name="agrover:video-src">`). Al cargar la página, `app.js` verifica que el archivo exista y sea `video/*` y recién entonces monta el reproductor. Static Assets admite archivos de hasta 25 MiB. Si el video pesa más, servirlo desde R2 y actualizar el meta con su URL.
