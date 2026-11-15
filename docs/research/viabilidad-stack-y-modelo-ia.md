# Technical verification to finalize Agrover's stack

Consulted: **2026-11-15 UTC**. Read-only research; no packages have been installed and no application has been implemented yet. This report supports recommendations; it does not record the user's acceptance of a stack or model.

**Subsequent update:** the user proposed Cloudflare (Workers, Durable Objects, D1 and R2), Turborepo and Vite as the desired infrastructure. This report's proposal for PostgreSQL and a deployed Node runtime was not accepted; the revision is investigated in [arquitectura-cloudflare-y-subdominios.md](arquitectura-cloudflare-y-subdominios.md). [gpt-6-luna](verificacion-gpt-6-luna.md) was also verified, with a lower per-token price than mini; mini is no longer the leading model recommendation. This document is retained as background, not as an agreed stack.

## Agreed constraints

Dashboard with a time-based, restartable simulated mission, persistent records and conversations, real AI using TanStack AI and OpenAI, a simulated WhatsApp channel and a real NASA POWER query. AI is invoked for queries and relevant events, not for every routine update. The pitch/landing page's 3D video is independent of the application.

## Verified compatibility

- TanStack AI has the `@tanstack/ai` core and official `@tanstack/ai-openai` adapter; it documents streaming, tools and structured outputs. Its documentation supports both TanStack Start and Next.js. **Choosing TanStack AI does not require choosing Start or React.** [T1–T3]
- TanStack Start describes itself as stable and provides routes, typed search parameters, server functions/routes and client/server builds. It is a reasonable candidate for keeping the dashboard and query services in one project, without claiming superiority evaluated in Agrover. [T4]
- The local runtime checked with `node --version` is **v24.14.1**. The subagent verified a Node 22 minimum in the current OpenAI SDK and `>=22.12.0` in the current React Start manifest. These are documentation/manifest references, not an installed and tested combination of versions. [T5–T6]

## Candidate model: gpt-5.4-mini

OpenAI's official page identifies `gpt-5.4-mini`, with text/image input, text output, streaming, function calling and structured outputs. This makes it a candidate for the agreed queries and analysis, without demonstrating accuracy or latency in Agrover. [O1]

Published Standard text price per million tokens: **USD 0.75 for uncached input and USD 4.50 for output**. [O1]

Purely arithmetic example of 100 queries with 2,000 input tokens and 500 output tokens each:

```text
Input:  100 × 2,000 / 1,000,000 × 0.75 = USD 0.15
Output: 100 ×   500 / 1,000,000 × 4.50 = USD 0.225
Total: USD 0.375
```

This is not measured usage, a guaranteed budget or the project's total cost: histories, tool rounds, reasoning, images or other tokens may exceed the assumption. No paid calls or model benchmarks were run. The model and limits remain subject to a decision and evaluation.

The same official page compares `gpt-5.4-nano` at a lower text price, USD 0.20/1M input and USD 1.25/1M output. Mini is not the catalog's lowest-priced model: the initial recommendation prioritizes capability headroom for analysis and tools with a limited absolute cost in the example. Whether nano is sufficient for Agrover has not been tested. [O1]

## Scope of the recommendation

Proposal for discussion: TypeScript and React with TanStack Start in a full-stack project, Node 24, relational persistence and TanStack AI/OpenAI. PostgreSQL, ORM, UI components, map, update mechanism and deployment remain choices to confirm; this research does not impose them merely because they belong to an ecosystem.

## Primary sources

- **T1:** TanStack AI, overview: <https://tanstack.com/ai/latest/docs/getting-started/overview>.
- **T2:** Quick start and hosts: <https://tanstack.com/ai/latest/docs/getting-started/quick-start>.
- **T3:** OpenAI adapter: <https://tanstack.com/ai/latest/docs/adapters/openai>; adapter metadata: <https://raw.githubusercontent.com/TanStack/ai/main/packages/ai-openai/src/model-meta.ts>.
- **T4:** TanStack Start: <https://tanstack.com/start/latest/docs/framework/react/overview>.
- **T5:** OpenAI SDK, requirements: <https://github.com/openai/openai-node#requirements>.
- **T6:** React Start manifest: <https://raw.githubusercontent.com/TanStack/router/main/packages/react-start/package.json>.
- **O1:** OpenAI, model page and price: <https://developers.openai.com/api/docs/models/gpt-5.4-mini>.

The main agent also consulted the AI and Start overview pages and the model page. The subagent performed the other checks; `main` paths and model aliases may change and require version pinning during implementation.
