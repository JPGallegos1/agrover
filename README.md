# Agrover

Servicio con visión multicultivo para ampliar la capacidad de monitoreo del ingeniero agrónomo mediante rovers terrestres **T.A.T.U.**, evidencia georreferenciada y asistencia de **RoVertito**.

## MVP de hackathon

La primera entrega es una demostración con misión y datos simulados, consultas y análisis reales de IA, un canal WhatsApp demostrativo y contexto regional real de NASA POWER. El video 3D del rover es una pieza independiente para el pitch y la posible landing; la demo no incluye hardware ni pruebas de campo.

**Especificación principal:** [issue #3 — MVP de monitoreo multicultivo simulado con RoVertito y NASA POWER](https://github.com/JPGallegos1/agrover/issues/3).

La issue es la fuente de alcance e historias de usuario. Los acuerdos arquitectónicos están en los ADRs; las investigaciones preservan su evidencia y las alternativas consideradas.

## Monorepo

Organización según [ADR-0010](docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md) (fuente de verdad frente a nombres propuestos en la investigación):

```text
apps/
  landing/      agrover.lat — estático (Workers Static Assets)
  dashboard/    dash.agrover.lat — SPA Vite + React + TanStack Router/Query
  api/          api.agrover.lat — Worker + Durable Object + D1
packages/
  contracts/    tipos/contratos públicos
  db/           esquema Drizzle (SQLite/D1), sólo servidor
  rovertito/    composición IA (TanStack AI + OpenAI), sólo servidor
```

Runtime de producción: Cloudflare Workers (`workerd`). Node.js 24 es la toolchain local y de CI.

## Desarrollo local

Requisitos: **Node.js 24** (ver `.nvmrc`) y **pnpm** 10.

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Levantar cada superficie (en terminales distintas):

```bash
# API — http://127.0.0.1:8787
pnpm --filter @agrover/api dev

# Dashboard — http://127.0.0.1:5173
pnpm --filter @agrover/dashboard dev

# Landing — wrangler elige un puerto local
pnpm --filter @agrover/landing dev
```

Secretos locales de la API: copiar `apps/api/.dev.vars.example` a `apps/api/.dev.vars` y completar `OPENAI_API_KEY` si hace falta. Nunca commitear `.dev.vars`.

La variable `DASHBOARD_ORIGIN` (por defecto `http://127.0.0.1:5173,http://localhost:5173`) controla CORS y la comprobación de origen WebSocket. En el dashboard, `VITE_API_BASE_URL` apunta a la API (por defecto `http://127.0.0.1:8787`).

## Cloudflare por aprovisionar

El scaffold declara bindings y placeholders; **no** crea recursos en la cuenta ni cablea DNS. Pendiente de infra:

| Recurso | Notas |
|---|---|
| Zona `agrover.lat` en Cloudflare | DNS y certificados |
| Custom Domains | `agrover.lat` / `www.agrover.lat` (landing), `dash.agrover.lat`, `api.agrover.lat` |
| Base D1 `agrover` | Sustituir el `database_id` placeholder en `apps/api/wrangler.jsonc` |
| Secret `OPENAI_API_KEY` | Sólo en el Worker de API (`wrangler secret put`) |
| (Opcional más adelante) R2 | Evidencia/archivos; fuera del scaffold mínimo |

No hace falta Queues, KV, Workers AI, Agents SDK ni Stream para el MVP acordado.

## Documentación

- [Glosario de dominio](GLOSSARY.md).
- [Decisiones de arquitectura y alcance](docs/adr/).
- [Arquitectura Cloudflare y monorepo aceptada](docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md).
- [Investigaciones y fuentes](docs/research/).
- [Documento HTML para el equipo: NASA y los rovers](docs/research/agrover-nasa-equipo.html). Descargar y abrir en un navegador; es autocontenido y permite imprimir o guardar PDF.
- [Verificación del flujo grilling → spec → tickets](docs/research/flujo-grilling-spec-tickets.md).

Los informes de investigación reflejan su fecha y pueden incluir recomendaciones previas; para decisiones vigentes, consultar los ADRs aceptados y la especificación principal.

## Trabajo con agentes

- [Instrucciones del repositorio](AGENTS.md).
- [GitHub Issues y relaciones entre tickets](docs/agents/issue-tracker.md).
- [Etiquetas de triage](docs/agents/triage-labels.md).
- [Reglas de documentación de dominio](docs/agents/domain.md).

## Estado del trabajo

El monorepo incluye T1–T8 de la [spec del MVP](https://github.com/JPGallegos1/agrover/issues/3): crear/recuperar ejecución, misión viva, hallazgos/contingencias, corte de comunicación con recuperación de pendientes, antecedentes regionales reales de NASA POWER, consultas reales de RoVertito con conversación persistida, análisis de eventos relevantes y canal WhatsApp simulado en el dashboard. El [backlog #2](https://github.com/JPGallegos1/agrover/issues/2) permanece fuera del MVP.

**Alcance acordado para Aleph Rosario:** [mapa de humedad del suelo por profundidad](docs/adr/0011-humedad-por-profundidad-como-contexto-de-mision.md), integrado al recorrido para comparar puntos al revisar un hallazgo. La [spec #36](https://github.com/JPGallegos1/agrover/issues/36) contempla un video del flujo en la landing y una conversación ilustrativa de WhatsApp en el pitch, sin ampliar el alcance de RoVertito.

### Probar misión viva (T1–T8)

1. Aplicar migraciones D1 locales (`0000` + `0001` de T1, luego `0002` del cursor T2):  
   `pnpm --filter @agrover/api db:migrate:local`
2. En una terminal: `pnpm --filter @agrover/api dev`.
3. En otra: `pnpm --filter @agrover/dashboard dev`.
4. Abrir `http://127.0.0.1:5173`, pulsar **Crear ejecución de demostración**.
5. En `/runs/<runId>`, pulsar **Iniciar simulación**: el mapa y las lecturas avanzan con novedades WebSocket tras persistir en D1.
6. Durante el corte de comunicación del guion (pasos 3–5): el panel **Comunicación con la fuente** muestra desconexión, antigüedad de la última recepción y última ubicación conocida; los avisos/capturas pendientes no aparecen hasta recuperar.
7. Tras la recuperación: llegan las observaciones y el indicio de daño con captura ≠ recepción (`entrega tardía` en el historial).
8. Recargar la página: el progreso confirmado vuelve desde la API. **Reiniciar** crea un `runId` nuevo sin mezclar historiales.
9. Frontera para IA: `GET /runs/<runId>/available-context` lista sólo lo recibido por la plataforma e incluye el contexto POWER de la ejecución.
10. Antecedentes POWER: en la ejecución, el panel **Antecedentes regionales (NASA POWER)** muestra parámetros, unidades, fuente, período, estándar temporal y escala; también vía `GET /runs/<runId>/power-context`.
11. RoVertito: configurá `OPENAI_API_KEY` en `apps/api/.dev.vars`, reiniciá la API y usá el panel **RoVertito** en la ejecución. Sin la clave, el panel explica la degradación y el resto de la demo sigue disponible. Conversación: `GET /runs/<runId>/conversation` y `POST /runs/<runId>/conversation/messages` (SSE).
12. WhatsApp simulado (T8): en la misma ejecución, el panel **WhatsApp simulado** muestra avisos por destinatario (agrónomo / responsable operativo) y admite consultas al mismo RoVertito con canal `whatsapp_simulated` (`?channel=whatsapp_simulated`). Queda explícito que no hay número, webhook, Kapso ni entrega real; el hilo no se mezcla con el del dashboard.
