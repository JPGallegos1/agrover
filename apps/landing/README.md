# Landing de Agrover

Superficie pública en `agrover.lat` ([ADR-0010](../../docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md)). Es HTML y CSS estáticos servidos con Workers Static Assets desde `public/`: no hay build ni framework, y se publica por separado del dashboard y de la API.

## Desarrollo

```bash
pnpm --filter @agrover/landing dev    # wrangler dev; landing en http://127.0.0.1:8787 o el puerto que indique
pnpm --filter @agrover/landing test   # recorrido visitante → servicio → demo (node:test)
```

## Acceso a la demo

Los enlaces marcados con `data-dashboard-link` apuntan a `https://dash.agrover.lat`, el valor de `<meta name="agrover:dashboard-url">`. Funcionan sin JavaScript. En `localhost` o `127.0.0.1`, `public/app.js` los dirige a `http://127.0.0.1:5173` (`vite dev` del dashboard). Para publicar la landing en otro destino, cambiar ese meta y el `href` por defecto de los enlaces.

## Video de fondo del hero

El hero reproduce `public/assets/hero-rover-campo.mp4` (animación 3D ilustrativa del T.A.T.U. en un lote de soja, 1920×1080, 30 fps, loop de 10 s, H.264 sin audio, menos de 4 MB) con `public/assets/hero-rover-campo-poster.jpg` como poster (primer cuadro). Lleva la leyenda de que no es una grabación de campo. Con `prefers-reduced-motion: reduce`, `app.js` lo pausa y queda el poster. El modelo 3D y la herramienta de render no viven en el repo: sólo el video final.

## Identidad visual

Paleta en variables CSS (`--verde-profundo`, `--salvia`, `--crema`, `--terracota`, `--casi-negro`), sin azules, y tipografía Plus Jakarta Sans (400/600/800, Google Fonts) con fallback `system-ui`. Los tests verifican el contraste WCAG AA de las combinaciones de texto.

## Video demostrativo

El video completo del pitch es una pieza independiente del dashboard ([ADR-0006](../../docs/adr/0006-demo-simulada-sin-rover-fisico.md)). Mientras no exista el activo, la sección muestra el estado **"Video en preparación"**.

Para incorporarlo, agregar el archivo en `public/media/tatu-demo.mp4` (la ruta está configurada en `<meta name="agrover:video-src">`). Al cargar la página, `app.js` verifica que el archivo exista y sea `video/*` y recién entonces monta el reproductor. Static Assets admite archivos de hasta 25 MiB. Si el video pesa más, servirlo desde R2 y actualizar el meta con su URL.
