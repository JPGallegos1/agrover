# Landing de Agrover

Superficie pública en `agrover.ar` ([ADR-0010](../../docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md)). Es HTML y CSS estáticos servidos con Workers Static Assets desde `public/`: no hay build ni framework, y se publica por separado del dashboard y de la API.

## Desarrollo

```bash
pnpm --filter @agrover/landing dev    # wrangler dev; landing en http://127.0.0.1:8787 o el puerto que indique
pnpm --filter @agrover/landing test   # recorrido visitante → servicio → demo (node:test)
```

## Acceso a la demo

Los enlaces marcados con `data-dashboard-link` apuntan a `https://dash.agrover.ar`, el valor de `<meta name="agrover:dashboard-url">`. Funcionan sin JavaScript. En `localhost` o `127.0.0.1`, `public/app.js` los dirige a `http://127.0.0.1:5173` (`vite dev` del dashboard). Para publicar la landing en otro destino, cambiar ese meta y el `href` por defecto de los enlaces.

## Video demostrativo

El video 3D es una pieza independiente del dashboard ([ADR-0006](../../docs/adr/0006-demo-simulada-sin-rover-fisico.md)). Mientras no exista el activo, la sección muestra el estado **"Video en preparación"**.

Para incorporarlo, agregar el archivo en `public/media/tatu-demo.mp4` (la ruta está configurada en `<meta name="agrover:video-src">`). Al cargar la página, `app.js` verifica que el archivo exista y sea `video/*` y recién entonces monta el reproductor. Static Assets admite archivos de hasta 25 MiB. Si el video pesa más, servirlo desde R2 y actualizar el meta con su URL.
