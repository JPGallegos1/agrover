# Publicación en Cloudflare

Guía para publicar las tres superficies del MVP ([spec #3](https://github.com/JPGallegos1/agrover/issues/3), [ADR-0010](../adr/0010-cloudflare-monorepo-capa-agentica-interna.md)) en sus destinos acordados. Corresponde a la preparación de [#13](https://github.com/JPGallegos1/agrover/issues/13).

> **Estado:** configuración preparada y verificada con `--dry-run`. **No se aprovisionó ningún recurso ni se desplegó nada.** Los destinos son acordados; no acreditan titularidad de la zona, DNS ni certificados.

## Superficies y recursos

| Superficie | Worker (`env.production`) | Destino | Bindings |
|---|---|---|---|
| Landing | `agrover-landing` | `agrover.ar` | Static Assets (`apps/landing/public`) |
| Dashboard + WhatsApp simulado | `agrover-dashboard` | `dash.agrover.ar` | Static Assets (SPA, build Vite) |
| API + RoVertito | `agrover-api` | `api.agrover.ar` | D1 `DB` (`agrover`), DO `MISSION_RUN` (`MissionRunCoordinator`), R2 `EVIDENCE` (`agrover-evidence`) |

- La configuración de producción vive en `env.production` de cada `wrangler.jsonc`. Wrangler **no hereda bindings** entre entornos: D1, DO y R2 se repiten allí. Las migraciones del DO (`migrations`) sí se heredan.
- La API acepta CORS y WebSocket sólo desde `DASHBOARD_ORIGIN=https://dash.agrover.ar`.
- El dashboard se construye en modo Vite `deploy` (`apps/dashboard/.env.deploy`), que fija `CLOUDFLARE_ENV=production` y `VITE_API_BASE_URL=https://api.agrover.ar`. Ese archivo no contiene secretos: sus valores quedan en el bundle público.
- No se necesitan Queues, KV, Workers AI, Agents SDK, Realtime ni Stream.

## Requisitos previos

1. **Cadena de entregas integrada en `main`**: T1–T8 (#4–#11) mergeadas. Esta preparación se basa en `main` y no reemplaza esas revisiones.
2. Acceso autorizado a la cuenta Cloudflare del equipo, con la zona `agrover.ar` activa en esa cuenta.
3. Una API key de OpenAI con acceso al modelo de RoVertito (`gpt-6-luna` por defecto).
4. Node.js 24 y pnpm 10.33.4 (`.nvmrc`, `packageManager`).

### Credenciales

Usar **una de estas dos opciones** y nunca commitear valores:

- Interactivo: `pnpm --filter @agrover/api exec wrangler login`.
- Token (CI o máquina compartida): exportar `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` en la sesión. Permisos mínimos del token: *Workers Scripts: Edit*, *Workers Routes: Edit* (zona `agrover.ar`), *D1: Edit*, *Workers R2 Storage: Edit* y *Zone: Read*, más *DNS: Edit* si los Custom Domains deben crear registros.

Al terminar el ensayo, revocar o rotar el token y la API key de OpenAI si se compartieron para la demo.

## Aprovisionamiento (una sola vez)

Ejecutar desde la raíz del repo:

```bash
pnpm install --frozen-lockfile

# 1. D1: copiar el database_id devuelto a env.production.d1_databases[0].database_id
#    en apps/api/wrangler.jsonc (sustituye el placeholder 00000000-…).
pnpm --filter @agrover/api exec wrangler d1 create agrover

# 2. R2 para evidencia.
pnpm --filter @agrover/api exec wrangler r2 bucket create agrover-evidence

# 3. Secretos de la API (se piden por stdin; no quedan en el historial del shell).
pnpm --filter @agrover/api exec wrangler secret put OPENAI_API_KEY --env production
# Opcional: modelo de RoVertito, si difiere del default.
# pnpm --filter @agrover/api exec wrangler secret put ROVERTITO_MODEL --env production
```

`database_id` no es secreto, pero sí es específico de la cuenta: commitearlo en un PR aparte una vez creado.

## Verificación sin publicar

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @agrover/api run build:production       # dry-run: lista DB, MISSION_RUN, EVIDENCE, DASHBOARD_ORIGIN
pnpm --filter @agrover/landing run build:production   # dry-run de la landing
pnpm --filter @agrover/dashboard run build:production # build Vite apuntando a api.agrover.ar
```

## Publicación

Orden recomendado: API → dashboard → landing (el dashboard depende de la API; la landing enlaza al dashboard).

```bash
# Migraciones D1 remotas (idempotentes: sólo aplica las pendientes).
pnpm --filter @agrover/api run db:migrate:remote

pnpm --filter @agrover/api run deploy:production
pnpm --filter @agrover/dashboard run deploy:production
pnpm --filter @agrover/landing run deploy:production
```

Usar siempre `pnpm … run deploy:production`: `pnpm deploy` es un comando nativo de pnpm y no ejecuta estos scripts.

### Comprobaciones tras publicar

```bash
curl -s https://api.agrover.ar/health        # {"status":"ok",…}
curl -s https://api.agrover.ar/ai/status     # openaiConfigured: true y modelo esperado
curl -sI https://dash.agrover.ar             # 200 y HTML de la SPA
curl -sI https://agrover.ar                  # 200 y HTML de la landing
```

Seguir con el [runbook del ensayo](ensayo-demo.md).

## Volver atrás

- Código: `pnpm --filter @agrover/api exec wrangler rollback --name agrover-<api|dashboard|landing>` (sin versión vuelve a la anterior; `wrangler versions list --name …` muestra las disponibles).
- D1 no se revierte con un rollback del Worker. Las migraciones del MVP sólo agregan tablas o columnas; ante un problema, crear una ejecución nueva en vez de editar datos.
- Retirar un destino: quitar el Custom Domain desde *Workers & Pages → Settings → Domains & Routes*.

## Pendientes conocidos

| Pendiente | Motivo |
|---|---|
| `database_id` real de D1 | Se obtiene al crear la base en la cuenta del equipo |
| Objetos de evidencia en R2 | La API usa el recurso curado embebido mientras el bucket esté vacío |
| Política de retención del historial | Fuera del MVP (spec #3) |
| Video 3D | Insumo del equipo; independiente de la simulación |
