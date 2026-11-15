---
status: accepted
---

# Cloudflare with a monorepo and RoVertito internal to the API

We chose Cloudflare, Turborepo, Vite, and the TanStack stack instead of the initial proposal of PostgreSQL and a deployed Node application. The architecture uses Workers, D1, one Durable Object per run, and R2 for files, keeping RoVertito as a server module within the API, initially without its own subdomain or service.

**Acceptance:** confirmed by the user in Q1 of the revised wrap-up of round 12. This ADR records the decision; the infrastructure has not yet been provisioned or deployed.

## Agreed application surfaces

| Hostname | Function | Agreed deployment |
|---|---|---|
| `agrover.ar` | Landing page and demonstration video | Worker + Static Assets, static/prerendered content |
| `dash.agrover.ar` | Dashboard and simulated WhatsApp channel | Vite + React + TanStack Router/Query on Worker + Static Assets |
| `api.agrover.ar` | Data, simulation, conversations, AI, and POWER | API Worker exporting the Durable Object coordinator |

The dashboard will be an SPA because the API already has an explicit separation and there is no currently identified need for SSR in that interface. TanStack Start remains compatible with Cloudflare and TanStack AI, but is not initially adopted. The inference provider is OpenAI, with `gpt-6-luna` as the configurable initial model under ADR-0007.

## Agreed responsibilities

- **D1:** canonical records of runs, observations, events, findings, and conversations, using SQLite schemas and Drizzle through its D1 adapter. This is the shared persistence backing the dashboard platform's source of truth.
- **Durable Object per run:** coordinates simulator progress and broadcasts updates over WebSocket. Its operational state does not create another editable history independent of D1; persisted updates are published after their recording is confirmed and can be retrieved from history.
- **R2:** evidence files and, where appropriate, the pitch video, with references/metadata in D1. Small build assets can remain in Static Assets.
- **Workers/DO WebSockets:** mission updates. HTTP/SSE serves streaming AI responses. RealtimeKit, an SFU, and audiovisual integration are not required for this scope.
- **RoVertito:** private server package integrated by the API, using TanStack AI, the OpenAI adapter, and tools querying the same canonical data. The chat interface is in the frontend; credentials, data access, and provider calls remain on the server.
- **NASA POWER:** real context integration in accordance with ADR-0009.

Cloudflare Workers is not a full Node.js 24 server; Node 24 remains a local/CI tool where compatible with the pinned versions. The concrete combination must be verified in `workerd` during implementation.

## Agentic layer and domains

A separate code package does not require its own Worker or domain. Initially, the API can import RoVertito and expose a query route, for example `/ai/chat`, without an HTTP call to another service.

If independent deployment, lifecycle, or operational responsibility requirements arise, RoVertito can be extracted into another Worker and accessed through a private Service Binding; this does not require publishing `agent.agrover.ar` either. A public domain would only make sense if the layer were offered as an independently accessible surface.

The simulated WhatsApp channel lives in the demo application and does not require a domain, real webhook, or WhatsApp provider.

## Repository structure

```text
apps/
  landing/
  dashboard/
  api/
packages/
  contracts/     public API/event contracts
  db/            D1 schema and queries, server-only
  rovertito/     AI composition and tools, server-only
```

This is the minimal structure derived from the accepted separation; it has not yet been scaffolded. Turborepo coordinates packages and their tasks; it does not turn each package into a microservice. The monorepo retains a single business glossary as long as the applications share Agrover's domain; reversible organizational details may be adjusted during implementation.

## Relevant implementation constraints

DO alarms do not guarantee an exact tick and may repeat or be delayed. Simulated progress must be reconstructable and recoverable; there is also no single transaction spanning D1, DO storage, and a WebSocket send. These constraints are developed in the technical research, without imposing an additional queue or job platform at this stage.

## Evidence

- [Cloudflare architecture, subdomains, and primary sources](../research/arquitectura-cloudflare-y-subdominios.md).
- [gpt-6-luna verification and documented compatibility with TanStack AI](../research/verificacion-gpt-6-luna.md).
