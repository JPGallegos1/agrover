# Agrover landing page

Public surface at `agrover.ar` ([ADR-0010](../../docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md)). Static HTML and CSS with progressive browser enhancements are served with Workers Static Assets. Source assets live under `public/`; use the package's build and development scripts for the current asset pipeline. It is published separately from the dashboard and API.

## Development

```bash
pnpm --filter @agrover/landing dev    # wrangler dev; http://127.0.0.1:8787 or the reported port
pnpm --filter @agrover/landing test   # visitor → service → demo journey (node:test)
```

## Demo access

Links marked with `data-dashboard-link` point to `https://dash.agrover.ar`, the value of `<meta name="agrover:dashboard-url">`. They work without JavaScript. On `localhost` or `127.0.0.1`, `public/app.js` redirects them to `http://127.0.0.1:5173` (dashboard `vite dev`). To publish the landing elsewhere, change that meta tag and the links' default `href`.

## Hero background video

The hero plays `public/assets/hero-rover-campo.mp4` (an illustrative 3D T.A.T.U. animation in a soybean field, 1920×1080, 30 fps, 10 s loop, silent H.264, under 4 MB), with `public/assets/hero-rover-campo-poster.jpg` as its poster (first frame). Its caption explains that this is not field footage. With `prefers-reduced-motion: reduce`, `app.js` pauses it and displays the poster. The repository contains the final video, not the 3D model or rendering tool.

## Visual identity

The palette uses CSS variables (`--verde-profundo`, `--salvia`, `--crema`, `--terracota`, `--casi-negro`) and Plus Jakarta Sans (400/600/800, Google Fonts) with `system-ui` fallback. Tests verify WCAG AA contrast for text combinations.

## Demonstration video

The full pitch video is independent of the dashboard ([ADR-0006](../../docs/adr/0006-demo-simulada-sin-rover-fisico.md)). Until the asset is available, the section displays **"Video in preparation"**.

To add it, place the file at `public/media/tatu-demo.mp4` (configured in `<meta name="agrover:video-src">`). On page load, `app.js` checks that the file exists and has a `video/*` type before mounting the player. Static Assets supports files up to 25 MiB. For a larger video, serve it from R2 and update the meta tag with its URL.
