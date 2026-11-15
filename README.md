# Agrover

A service with a multi-crop vision that expands agronomists' monitoring capacity through **T.A.T.U.** ground rovers, georeferenced evidence, and assistance from **RoVertito**.

## Hackathon MVP

The first deliverable is a demo with a simulated mission and data, real AI queries and analysis, a demonstration WhatsApp channel, and real regional context from NASA POWER. The rover's 3D video is a separate asset for the pitch and potentially the landing page; the demo includes neither hardware nor field testing.

**Main specification:** [issue #3 — Simulated multi-crop monitoring MVP with RoVertito and NASA POWER](https://github.com/JPGallegos1/agrover/issues/3).

The issue is the source of scope and user stories. Architectural agreements are recorded in the ADRs; research documents preserve their supporting evidence and the alternatives considered.

## Monorepo

Structure according to [ADR-0010](docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md) (the source of truth over names proposed in research):

```text
apps/
  landing/      agrover.ar — static (Workers Static Assets)
  dashboard/    dash.agrover.ar — SPA Vite + React + TanStack Router/Query
  api/          api.agrover.ar — Worker + Durable Object + D1
packages/
  contracts/    public types/contracts
  db/           Drizzle schema (SQLite/D1), server-only
  rovertito/    AI composition (shell), server-only
```

Production runtime: Cloudflare Workers (`workerd`). Node.js 24 is the local and CI toolchain.

## Local development

Requirements: **Node.js 24** (see `.nvmrc`) and **pnpm** 10.

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Start each application (in separate terminals):

```bash
# API — http://127.0.0.1:8787
pnpm --filter @agrover/api dev

# Dashboard — http://127.0.0.1:5173
pnpm --filter @agrover/dashboard dev

# Landing — wrangler selects a local port
pnpm --filter @agrover/landing dev
```

Local API secrets: copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars` and fill in `OPENAI_API_KEY` if needed. Never commit `.dev.vars`.

The `DASHBOARD_ORIGIN` variable (default: `http://127.0.0.1:5173,http://localhost:5173`) controls CORS and WebSocket origin checks. In the dashboard, `VITE_API_BASE_URL` points to the API (default: `http://127.0.0.1:8787`).

## Cloudflare provisioning pending

The scaffold declares bindings and placeholders; it does **not** create account resources or configure DNS. Infrastructure still needed:

| Resource | Notes |
|---|---|
| Cloudflare zone for `agrover.ar` | DNS and certificates |
| Custom Domains | `agrover.ar`, `dash.agrover.ar`, `api.agrover.ar` (commented out in each `wrangler.jsonc`) |
| D1 database `agrover` | Replace the placeholder `database_id` in `apps/api/wrangler.jsonc` |
| `OPENAI_API_KEY` secret | API Worker only (`wrangler secret put`) |
| (Optional, later) R2 | Evidence/files; outside the minimal scaffold |

Queues, KV, Workers AI, Agents SDK, and Stream are not needed for the agreed MVP.

## Documentation

- [Domain glossary](GLOSSARY.md).
- [Architecture and scope decisions](docs/adr/).
- [Accepted Cloudflare and monorepo architecture](docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md).
- [Research and sources](docs/research/).
- [Team HTML document: NASA and the rovers](docs/research/agrover-nasa-equipo.html). Download and open it in a browser; it is self-contained and supports printing or saving as PDF.
- [Grilling → spec → tickets workflow verification](docs/research/flujo-grilling-spec-tickets.md).

Research reports reflect their date and may include earlier recommendations; consult the accepted ADRs and main specification for current decisions.

## Working with agents

- [Repository instructions](AGENTS.md).
- [GitHub Issues and ticket relationships](docs/agents/issue-tracker.md).
- [Triage labels](docs/agents/triage-labels.md).
- [Domain documentation rules](docs/agents/domain.md).

See the [language convention](AGENTS.md#language) for English repository prose and EN/ES product UI copy.

## Work status

The monorepo includes T1: create and retrieve a mission run from the dashboard ([issue #4](https://github.com/JPGallegos1/agrover/issues/4)). The [MVP spec](https://github.com/JPGallegos1/agrover/issues/3) guides the remaining tickets. [Backlog #2](https://github.com/JPGallegos1/agrover/issues/2) remains outside the MVP.

### Test creation/retrieval (T1)

1. Apply local D1 migrations (retain `0000` from main and apply upgrade `0001`):
   `pnpm --filter @agrover/api db:migrate:local`
2. In one terminal: `pnpm --filter @agrover/api dev`.
3. In another: `pnpm --filter @agrover/dashboard dev`.
4. Open `http://127.0.0.1:5173`, select **Create demo run**, and check its identity, synthetic scenario and rovers.
5. Reload `/runs/<runId>`: data is retrieved from the API/D1 (the browser is not the source of truth).
