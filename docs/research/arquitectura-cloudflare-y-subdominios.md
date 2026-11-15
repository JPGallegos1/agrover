# Cloudflare architecture and subdomains for the Agrover demo

**Consultation date and documentation cutoff: 2026-11-15 UTC.**  
**Status: research and recommendations; no decision in this document constitutes an accepted ADR.**  
**Scope: documentary architecture, without implementation, installations, provisioning, deployments or DNS changes.**

**Subsequent decision:** the user accepted the architecture described in [ADR-0010](../adr/0010-cloudflare-monorepo-capa-agentica-interna.md), which records the current agreement. This report retains its role as evidence and technical comparison.

## 1. Executive recommendation

For this demo I recommend **Workers + Workers Static Assets, a canonical D1 database and one Durable Object per mission run**. Add **R2 when there are evidence files of our own or a video better served outside the build**. Keep **RoVertito as a private server-code package within the API**, without `agent.agrover.ar` initially.

The clearest initial distribution would be:

| Proposed address | Responsibility | Recommended unit |
| --- | --- | --- |
| `agrover.ar` | Landing, explanation and pitch; video/3D model independent of the simulation | Landing Worker with Static Assets |
| `dash.agrover.ar` | Dashboard and simulated WhatsApp channel; both clients of the same backend | Dashboard Worker with Static Assets; Vite + TanStack Router + Query SPA |
| `api.agrover.ar` | API for readings, history, conversations, AI queries and live-data channel access | One API Worker that also exports the DO class |
| `agent.agrover.ar` | No initial functional need | Do not add it for now |
| Simulated WhatsApp | Demo view/channel within the dashboard | No domain, Worker or WhatsApp integration of its own |

These are **three recommended deployment units, not three mandatory microservices**, and the DO class can belong to the API Worker: it does not require a fourth Worker. Workers supports static applications, SPAs and full-stack applications; the documentation also presents DO integration as simpler in Workers than in Pages. There is no need to create new Pages projects for this scope.[^assets][^pages][^do-ws]

```text
Visitor ────────────────────> agrover.ar: landing + visual pitch

Dashboard / simulated WhatsApp
        ├── HTTPS: queries, commands and conversations ──> API Worker
        ├── WSS: updates for a run ──────────────────────> API -> DO(runId)
        └── SSE over HTTP: RoVertito response <─────────── API

API Worker
        ├── D1: canonical records and history; conversations
        ├── DO(runId): coordination, alarm and fanout for that run
        │       └── D1: commits samples/events and progress before publishing them
        ├── private rovertito package -> TanStack AI -> real OpenAI
        ├── fetch -> NASA POWER: real context, identified as external
        └── optional R2: photos/files and, if appropriate, pitch video
```

The diagram represents a proposal, not existing infrastructure or connections verified in an account. **The state seen by the dashboard, RoVertito and simulated WhatsApp comes from the shared backend**, not three local simulators.

## 2. Context determining the architecture

The following are taken as requirements for this research:

- Hardware-free demo: a time-based, coherent, restartable simulation of T.A.T.U. GPS, battery, sensors, contingencies and findings.
- Persistent run and conversation history; restarting creates another run and does not mix earlier records.
- OpenAI is actually queried through TanStack AI, but receives synthetic inputs labeled as such. AI participates in queries and selected events, not every visual update.
- Photo-based evidence; no live camera, rover streaming or video call. The pitch video/3D model is a separate experience.
- NASA POWER provides real external context; HLS remains for a later stage.

Terminology follows `GLOSSARY.md`: Agrover is the service, T.A.T.U. the rover and RoVertito the assistant; a finding is not a confirmed diagnosis. These are product premises, not verified hardware capabilities or agronomic results.

The shared-backend and history requirement is also recorded in `docs/adr/0008-estado-canonico-dashboard-persistencia-ia-por-eventos.md`; this report investigates its possible technical realization. The choice of engines and topology remains a recommendation. History retention requires a later policy: persisting does not mean retaining indefinitely.

## 3. What each product does and what is actually needed

| Component | Proposed role | Assessment for the demo |
| --- | --- | --- |
| Workers | HTTP, run/conversation authorization, external adapters and OpenAI calls | Backend foundation |
| Workers Static Assets | HTML/CSS/JS, curated images and other build files | Frontend foundation; does not require SSR |
| D1 | SQL for runs, readings, findings, events, conversations and metadata | Canonical persistent database |
| Durable Objects | One logical instance per run; coordinates changes and WS connections; wakes through alarms | Justified by shared simulation and fanout, not by using AI |
| R2 | Binary objects by key; Worker access through a binding | Conditional: own evidence, large files or video |
| RealtimeKit / Realtime SFU / TURN | WebRTC communication and media; SFU also offers DataChannels | Not justified by this demo |
| TanStack AI + OpenAI adapter | Orchestration of server queries and tools | Application library, not a hosting product |
| Cloudflare Agents SDK | Runtime/capabilities for agents on DO, state, WebSockets and scheduling | Available, but not a necessary dependency for this scope |

D1, DO and R2 bindings connect Worker code to resources; they do not require inventing public domains for each resource. The Agents SDK would add another lifecycle and persistence model that would need deliberate integration with D1; having an assistant named RoVertito does not require adopting it.[^d1-api][^do-storage][^r2][^agents][^ai-overview]

No requirement emerges that justifies adding Queues, Workflows, KV, Vectorize, AI Search or Workers AI to this combination. The requested provider is OpenAI, and initial queries can be handled through tools over structured records. This is a scope recommendation, not a claim that those products are never useful.

### Real-time data is not the same as the Cloudflare Realtime product

**Recommendation: DO WS for mission updates; HTTP for commands; SSE for AI text streaming.** These are application transports, not an implicit purchase of audiovisual infrastructure.

Current documentation groups RealtimeKit, Realtime SFU and TURN under Cloudflare Realtime. It would be incorrect to claim that they transport only audio/video: the SFU also has DataChannels and media adapters over WebSocket. However, using WebRTC for this demo's small JSON events would add sessions, signaling and permissions that the Worker/DO channel already handles without an SFU.[^realtime][^do-ws][^ai-openai]

If only one-way updates were needed, SSE is also viable through Workers' streaming APIs. For multiple viewers and per-run coordination, WS with the Hibernation API is the initial recommendation. SSE does not inherit WebSocket hibernation: keeping an active response/request changes the DO lifecycle.[^limits][^do-lifecycle]

## 4. D1 and DO: responsibilities without a dual source of truth

### 4.1 Recommended persistence allocation

| Data | Proposed location | Authority rule |
| --- | --- | --- |
| Run: identifier, scenario/version, seed, status, start, pauses, speed and committed cursor | D1 | Canonical; allows acknowledged progress to be reconstructed |
| GPS, battery and sensor samples admitted to history | D1 | Canonical, with sequence and simulation time |
| Contingencies, findings and mission events | D1 | Canonical; distinguishable from an AI interpretation |
| Conversations, messages, tool results and AI response status | D1 | Canonical; shared by authorized channels |
| POWER context used and evidence references | D1 | Provenance, parameters, times, units and reference/snapshot needed to explain a response |
| Photos/files | R2, if added | R2 retains bytes; D1 retains identity, metadata and links |
| Next alarm and minimal operational recovery metadata | DO SQLite storage | Coordinator operational state, not an alternative history |
| Last sequence known to the coordinator | DO, only as a hint/checkpoint | Reconciled with D1; never allows skipping data not committed there |
| Connections, buffers and latest-snapshot cache | DO memory; WS attachments where appropriate | Ephemeral/reconstructible; no authority over records |
| Presentation state, filters and Query cache | Browser | Backend projection |

**Canonical D1 does not mean that the DO lacks durable storage.** Its private SQLite can persist an operational alarm/checkpoint for recovery. What is avoided is two complete histories, two independently editable mission states or conversations stored only inside the DO. DO storage is transactional and strongly consistent for that instance; it is neither the D1 database nor a globally shared SQL table.[^do-storage]

I recommend that the progress cursor, seed and mission controls also be canonical in D1. This lets the DO reconstruct a run from acknowledged records if it loses memory or its checkpoint lags. Uncommitted state may only be presented as transient, never as an already-saved historical reading.

### 4.2 Where events come from

The **backend simulator**, running under the coordination of that run's DO, produces synthetic readings/events. D1 records them; **D1 is not an event broker here, nor is CDC assumed to notify the dashboard automatically**. Commands arrive through the API; the browser does not generate a parallel canonical timeline.

Recommended flow for each persistable advancement:

1. Identify run, scenario/versioning and pending time interval from the D1 cursor.
2. Calculate samples/events with stable identity, for example the combination of run, sequence and type. The seed and version make the calculation reproducible.
3. Commit the record set and associated progress in D1 in an appropriate atomic operation. `batch()` executes prepared statements as a transaction and rolls back the set if a statement fails.[^d1-api]
4. After committing, publish the update over WS and refresh the DO's derived cache. If persistence fails, do not emit confirmation of a saved record.
5. On repetition, apply idempotency through constraints/stable identities. On disconnection, recover from D1 by cursor or request a snapshot.

This does not require full event sourcing: record tables plus a cursor/queryable events are sufficient. The mission sequence differs from a D1 bookmark and from AI-streaming chunk identifiers.

I recommend persisting every sample published as a backend reading before fanout; purely visual interpolation does not generate per-frame records. If the clock falls behind, recover scheduled samples in batches without silently deleting findings or readings that should have been part of the history. Persisted sampling frequency is defined separately from animation frequency.

**Important limit:** a DO storage transaction does not include a D1 call, and a D1 transaction does not include WS delivery, R2 or OpenAI. Distributed atomicity must not be promised. If D1 commits and the process crashes before fanout, the data exists and the client recovers it through history; failed delivery does not invalidate the record.[^do-storage][^d1-api][^do-lifecycle]

A DO has one active instance per identity, but that does not turn every asynchronous method into a transaction: operations may interleave while awaiting external I/O. The future implementation must explicitly serialize mission mutations around D1 and back them with constraints/version checks. Local storage gate guarantees must not automatically be extended to D1 or OpenAI.[^do-memory][^do-storage]

### 4.3 D1 consistency affecting the dashboard and AI

The documentation distinguishes these cases:[^d1-replication][^d1-api]

- Without read replication, queries run on the primary instance. Even with replication enabled, queries not using Sessions API remain on the primary.
- Replicas update asynchronously; an arbitrary replica cannot be assumed to contain the latest write.
- Sessions API provides **sequential consistency within the session**, not a guarantee that every independent consumer instantly sees the same state.
- `first-primary` directs a session's first query to the primary; later queries may use replicas while respecting the session. A bookmark allows another session to start from a state at least as recent as that point.

**Initial recommendation:** query the primary through the ordinary binding for flows requiring fresh data; do not introduce read replication preemptively. Return the committed record and sequence with the command response. If Sessions are later used, propagate bookmarks for reads that must follow a write or notification, or start with `first-primary` as appropriate. Do not assume that invalidating TanStack Query alone solves replica consistency.

For RoVertito, build context bounded by run and cutoff sequence/time. If a response requires a consistent snapshot across several queries, obtain it through an appropriate transactional strategy; a sequential session does not automatically imply an immutable snapshot. Saving that cutoff reference helps explain why a response and the current screen may correspond to different times.

D1 is managed SQLite, with a documented limit of **10 GB per database on Workers Paid and 500 MB on Free**; each instance processes queries one at a time. The number of simulation DOs does not eliminate a single D1's bottleneck. For this demo I recommend run/sequence indexes and paginated queries; actual adequacy depends on volume and needs measurement, not a capacity promise.[^d1-limits]

### 4.4 Drizzle: D1 adapter and SQLite dialect

The documented integration uses **`drizzle-orm/d1` over the `D1Database` binding**, with SQLite-dialect schemas such as `drizzle-orm/sqlite-core`. A PostgreSQL driver, `pg-core`, PostgreSQL URL or Hyperdrive is not appropriate for accessing this D1.[^drizzle]

Drizzle facilitates schemas/queries; it does not change D1's guarantees. Do not assume that a generic transaction API or another driver's Sessions transfers without differences: confirm the chosen version's API surface and use the native D1 API when needed. The consulted Drizzle documentation includes old configuration examples and RC-version references; current Cloudflare documentation takes precedence for Workers compatibility rather than copying those dates/flags literally.[^drizzle][^node-compat]

## 5. Time-based simulation, alarms and hibernation

### Verified guarantees and constraints

| Aspect | What Cloudflare documents | Recommended consequence |
| --- | --- | --- |
| Alarms per DO | One scheduled alarm at a time; another `setAlarm()` replaces it | Schedule the next deadline; save the necessary schedule as data |
| Delivery | At-least-once execution; on an uncaught exception, up to six retries with exponential backoff starting at 2 s | Idempotent handler; do not promise exactly-once |
| Precision | Millisecond granularity; normally near the specified time, with documented delays of up to one minute for maintenance/failover | Do not promise exact ticks or constant latency; do not turn that description into an absolute SLA either |
| WS hibernation | Clients may remain connected while the object leaves memory | Rehydrate state; do not confuse a live connection with live memory |
| Memory | Discarded during hibernation; constructor runs again on waking | Persist important progress before relying on it |
| JS timers | Pending `setInterval`/`setTimeout` callbacks prevent hibernation; they are not persisted scheduling | Do not use them as a durable mission clock |
| Restarts | Shutdowns occur due to runtime, hosting decisions and updates; no guaranteed shutdown hook | Incremental recovery and cursor-based reconnection |

Table sources: DO Alarms, SQLite storage, lifecycle and WebSockets.[^alarms][^do-storage][^do-lifecycle][^do-ws]

**Clock proposal:** derive simulated time from committed start, pauses, speed and cursor; use the alarm as an opportunity to advance, not proof that exactly one tick elapsed. On a late wake-up, process the backlog in bounded batches and reschedule. The UI may interpolate movement between snapshots, distinguishing that animation from an actually persisted sample.

A demo cadence, for example an approximate update every few seconds, would be a UX decision to measure. It is not a Cloudflare guarantee. With frequent events the DO will be active: using the Hibernation API does not mean it hibernates during continuous work. Current documentation also details that pending I/O/timers may retain the object in memory for limited windows; that does not make JavaScript callbacks durable.[^do-lifecycle]

For WebSockets, the official recommendation is the Hibernation API (`acceptWebSocket` on DO state). Attachments allow connection metadata to be recovered after hibernation, but are lost when the connection closes; they do not replace D1 or storage for history. Hibernation applies only to the DO as a WS server, not to outgoing WebSockets.[^do-ws]

### Restart and failures: proposed behavior

- **Restart a simulation:** create a new `runId` and retain the previous run. Stop the previous run and its alarm; every callback checks D1 state before producing data. Canceling an alarm does not cancel an already-running handler.[^do-storage]
- **Reactivate a DO:** reconstruct from D1; treat the local checkpoint as a hint. Do not blindly overwrite an existing alarm from the constructor.[^alarms]
- **Arm the first alarm:** require confirmation of the coordinator call before presenting the run as successfully started. D1 and `setAlarm()` do not commit in a single distributed transaction. If startup is interrupted, the next query/command must be able to reconcile it and display/retry arming.
- **Autonomy limit:** if retries are exhausted and no other alarm is scheduled, there is no additional scheduler to magically repair it. A new recovery request/command may be required. This restartable demo must explicitly accommodate that; it need not add another product to simulate a nonexistent guarantee.[^alarms]
- **Interrupted WS:** reconnect, discard sequence duplicates and recover gaps from D1. Hibernation preserves connections under documented conditions; it does not eliminate disconnections due to failures or certain code-update types.[^do-ws]

## 6. RoVertito: real AI execution, private code and shared data

### Recommended execution model

1. The dashboard or simulated WhatsApp sends a query to the API with the corresponding run/conversation.
2. The API validates its scope, records the message in D1 and reconstructs authorized history/context from the backend.
3. `packages/rovertito`, imported only on the server, uses **`@tanstack/ai` + `@tanstack/ai-openai`**. Server tools read canonical data and POWER context where appropriate.
4. The Worker actually calls OpenAI and returns text over HTTP/SSE. The UI may use `@tanstack/ai-react`/`ai-client`; it needs neither the provider adapter nor the key.
5. The API persists the response, relevant tool parts, context reference and generation status. Both channels query that shared history.

TanStack documents a framework-independent core, `.server()`/`.client()` tools and SSE responses. Start is one possible host, not a requirement for running TanStack AI. The OpenAI adapter accepts an explicit key through its factory, useful for receiving the Workers environment secret without relying on an implicit `process.env` read.[^ai-overview][^ai-tools][^ai-openai]

The primary source code consulted confirms that `@tanstack/ai-openai` depends on the official `openai` SDK and that its text adapter delegates to a base that calls **Responses API**. Do not confuse the chat factory's name with a guarantee that it uses Chat Completions: verify the specific path chosen and its options, tools and formats. This finding supports the SDK/HTTP chain but does not replace testing it in `workerd` with pinned versions.[^ai-source]

**Proposed secret:** `OPENAI_API_KEY` as a secret binding on the Worker performing inference. `env` is the documented explicit access path. Do not include the key in public Vite variables or browser contracts. Marking a package private prevents accidental registry publication, but **does not prevent an import from including it in the client bundle**: server-only import/export boundaries and bundle checks are needed in the future implementation.[^secrets][^turbo][^openai-sdk]

Recommended tools are bounded queries such as run status, latest findings, evidence and history. Telemetry generation remains deterministic/synthetic in the backend; the model is neither the clock nor the coordinate source. AI output is recorded as an interpretation with provenance; it does not retroactively overwrite the measurement that prompted it.

For selected relevant events, first record the event and its identity, then trigger analysis from the backend; AI work is linked to that identity and may remain pending/failed. If processed through a coordinator invocation/alarm, use bounded units without locking the progress critical section while waiting for OpenAI, and deduplicate the result. Mission advancement and pending AI work would share the DO's single schedule/alarm, not a second simultaneous alarm. A later query may recover or retry interrupted analysis. Do not invoke the model for every GPS/battery reading or promise that every generation will complete even if the tab closes.

### Conversation persistence is not a durable stream

TanStack offers `@tanstack/ai-persistence`, middleware and adapter contracts. Its `memoryPersistence()` example uses process memory, and stream-recovery examples also require a shared log for cross-process operation. **This does not install or automatically provide D1 persistence**.[^ai-persistence]

I recommend saving the transcript and AI-request status in D1 through our own repositories or a compatible adapter if that package is adopted. `localStorage`, Worker memory or `useChat` state is insufficient. If a stream needs to resume exactly after disconnection, recoverable execution/logging must be designed and verified; saved conversations do not automatically provide it.

Workers allows streaming while the connection remains active, subject to limits and restarts. `waitUntil()` only extends work for up to 30 seconds after response/disconnection and does not guarantee completion. For the demo, retaining the question and marking/reconciling interrupted generation with an explicit retry is reasonable, rather than adding a job platform solely for chat.[^limits][^services]

Sharing a backend does not require mixing distinct conversations: associate each thread with its run/scope, retain its source channel and reuse the same repositories/tools. If the dashboard and simulated WhatsApp should show the same thread, both must use the same authorized conversation identity.

### Workers compatibility: what is verified and what is not

| Layer | Documentary evidence | Limit of the conclusion |
| --- | --- | --- |
| TanStack AI core | Documented for JavaScript runtimes and various hosts | Does not certify every adapter, version and feature combination |
| TanStack OpenAI adapter | Documents server calls, explicit key and SSE streaming | Verify the specific version, API used, tools and images with the chosen runtime |
| Official `openai` SDK | Lists Cloudflare Workers among supported runtimes and allows custom `fetch` | Its Node examples using `fs`, specific transports or processes are not automatically portable |
| Workers | Web APIs plus partial/native/polyfilled Node compatibility | Not a complete Node.js 24 server |
| Local/CI Node.js 24 | Listed as LTS; Vite documents its Node requirements | Local toolchain, not the deployed runtime version |

Sources: TanStack, OpenAI, Node, Vite and Cloudflare.[^ai-overview][^ai-openai][^openai-sdk][^node-compat][^node-releases][^vite]

**Verified current detail:** Cloudflare documentation states that for `compatibility_date` **2026-08-04 or later**, Node compatibility associated with `nodejs_compat` and v2 is enabled by default, and recommends omitting those flags in new configurations. For dates from 2024-09-23 through 2026-08-03, it documents enabling it through `nodejs_compat`. The old “always add the flag” recipe should not be repeated without qualification. Some modules are only importable stubs and fail when invoked; installing Node 24 does not turn them into full implementations inside Workers.[^node-compat]

The Cloudflare Vite plugin runs Worker code in local `workerd` and allows previewing the result in that runtime. This is the relevant environment for validating future compatibility, alongside builds and types. **This research verifies documentary support; it did not run an end-to-end stack smoke test or pin package versions**.[^vite-plugin]

Selection and availability of the specific model, including verification of “luna,” are outside this document to avoid duplicating the other agent's research. Compatibility with a modality or API is not inferred from a model's name.

## 7. Dashboard: Vite SPA versus TanStack Start

| Option | Relevant advantage | What it adds or requires | Recommendation |
| --- | --- | --- | --- |
| Vite + React + TanStack Router + Query | Typed navigation and server-state caching/synchronization; suited to an interactive dashboard | Independent HTTP API, SPA/deep-link configuration and update channel | Initial option for `apps/dash` |
| TanStack Start on Vite | SSR, streaming, server functions and server-side binding access | A full-stack layer, server/client separation and hydration/SSR when used | Choose if concrete SSR or BFF/server-function needs emerge |

Router integrates with caches such as Query; Query manages remote state and does not replace the database. Router also supports SSR: a SPA does not make it abstractly impossible, but Start provides a ready full-stack integration for that model. No SEO/SSR need was identified for this demo dashboard that would justify adopting it solely for RoVertito.[^router][^query][^start-guide]

Cloudflare's official Start guide uses **`@cloudflare/vite-plugin`** with Vite's `ssr` environment, the TanStack Start plugin and the React plugin. It documents `@tanstack/react-start/server-entry`, a custom entrypoint for exporting DOs and server-side binding access. It warns that the guide does not support Rsbuild-based Start projects. No additional deployment adapter is needed on top: the guide instructs removing an existing one, such as Nitro, before integrating the Cloudflare plugin.[^start-guide]

The official plugin also supports SPAs, standalone Workers and multi-Worker applications; **using it does not require Start**. The consulted page distinguishes stable v1 from beta v2: choose a compatible published combination rather than assuming all examples from different release channels are interchangeable.[^vite-plugin]

With Static Assets, a SPA requires an explicit fallback to `index.html`. If it coexists with endpoints, routing must send API/WS/SSE to Worker code before the fallback; otherwise an API error may end up returning HTML. If files/the shell are also protected, do not assume an authentication handler runs before assets: matching files are served without invoking the script by default.[^assets]

The landing page can be static/prerendered even if the dashboard is a SPA. The pitch video requires neither SSR nor Start.

## 8. Turborepo monorepo: modules do not equal services

**Proposed** structure, not created:

```text
apps/
  landing/       public site and pitch
  dash/          dashboard + simulated WhatsApp
  api/           HTTP Worker, DO class and backend composition
packages/
  domain/        concepts, invariants and pure simulation calculations
  contracts/     API/event schemas/DTOs suitable for client/server
  data/          SQLite/Drizzle schemas and D1 repositories, server-only
  rovertito/     prompts, tools and TanStack AI/OpenAI composition, server-only
```

Turborepo works with package-manager workspaces, scripts and inter-package dependencies; its documentation recommends `apps/` and `packages/` and explicit entrypoints through `exports`. **It does not require turning every package into a Worker, assigning it a hostname or publishing it to npm**.[^turbo]

Recommended dependency rules:

- `dash` and `landing` may consume public contracts; `domain` only when its code is pure and client-safe. Neither imports `data`, the OpenAI provider or `rovertito`'s server composition.
- `api` composes `domain`, `contracts`, `data` and `rovertito`, injecting bindings/repositories into functions that need them.
- `rovertito` uses the same query capabilities as the API; it does not define another source of truth. It need not call itself over HTTP to share logic within the same Worker.
- The WhatsApp simulator lives as a channel interface/adapter; it does not need another deployable application while it remains simulated.

Monorepo complexity is justified by shared code and contracts. Deployment count is decided by operational independence; domain count by public surfaces. These are three related but different decisions.

## 9. Domains, Routes and Service Bindings

### 9.1 Custom Domain versus Route

For a Worker that is the application's origin, I recommend **Workers Custom Domains**: an exact hostname, such as `api.agrover.ar`, directs all its paths to the Worker. Cloudflare documents DNS and certificate creation when associating it. An active Cloudflare zone and control of it are required; it cannot be created on a hostname with an existing CNAME without resolving that conflict. A Worker may have multiple Custom Domains.[^custom-domains]

A **Route** matches URL patterns and is usually placed in front of an origin already defined in DNS; it requires a proxied record. It may be useful for middleware or path distribution, but no external origin needs to be invented for this serverless architecture. Do not confuse a complete Custom Domain with a pattern such as `api.agrover.ar/*`: path selection happens in the Worker's router or through Routes if they are chosen.[^routes][^custom-domains]

Current DNS, ownership and the `agrover.ar` account were not checked; hostnames here are proposals. The apex does not automatically include `www`, and Custom Domains do not use wildcard matching. Nor is a public domain mandatory for D1, the DO namespace, the R2 bucket or simulated WhatsApp.[^custom-domains][^d1-api][^r2]

### 9.2 Between Workers: private binding, public fetch and RPC

Service Bindings allow invoking a Worker in the same account **without going through a public URL**, through:[^services][^services-http]

- **HTTP over a binding:** `fetch` with `Request`/`Response`, useful for preserving HTTP semantics and forwarding a response/stream. A manually constructed `Request` URL must be valid and absolute, but its hostname neither determines the binding's destination nor requires provisioning that domain.
- **RPC:** methods on a `WorkerEntrypoint`, useful for a typed, bounded internal interface. This is not “browser RPC” and does not require publishing those methods as HTTP endpoints.

A browser SPA cannot use a Service Binding: it calls the public API. If a handler/BFF is added in the dashboard Worker or Start, that server code can use one. For the initial topology I recommend direct browser calls to `api.agrover.ar` with an explicit cross-origin policy; if same-origin is preferred, `dash.agrover.ar/api/...` may proxy through a binding, accepting the extra routing and streaming configuration.

**Privacy:** having a binding does not remove other public access to the target Worker. A truly internal service must omit public domains/routes and disable or protect the applicable `workers.dev` surfaces and version/preview URLs. The documentation explicitly warns that disabling `workers.dev` alone does not disable those other URLs.[^services][^workers-dev]

A global `fetch` to another Worker on a **Custom Domain** may work even in the same zone; that behavior must not be assumed for a Worker only on a **Route** in the same zone, for which the documentation requires Service Bindings. Thus neither “all Worker-to-Worker communication requires a public domain” nor “any same-zone fetch invokes another Worker” is correct.[^custom-domains]

Transport privacy does not replace data-scope authorization. If Workers are separated, explicitly propagate verified identity/scope; Cloudflare documents that `ctx.access` does not propagate automatically through a Service Binding. Calls and streams also follow the request lifecycle: a binding does not make work durable.[^services]

### 9.3 Minimal deployment variants

| Proposed variant | Hostnames/units | Actual complexity cost |
| --- | --- | --- |
| **Recommended: three Workers** | Landing, dash and API; DO within API | Clear separation of assets and backend; CORS/cross-origin sessions must be handled if the browser calls the API |
| **Compact: two Workers** | Separate landing; one Worker serves dash and API on their two Custom Domains | Fewer units, but hostname selection, asset access and fallbacks must be explicit; shared dash/API release cycle |
| **Absolute minimum: one Worker** | All three Custom Domains on one unit; static outputs organized by app and host/path routing | Possible through multiple domains and assets, but adds build/router composition and couples all three releases |
| **Same-origin app** | Landing plus dash with API under a path; backend separated through a binding or integrated | Simplifies browser interaction; `api.agrover.ar` may remain optional as a public surface |

Compact variants are architectural inferences from documented capabilities, not verified configuration recipes. In particular, **adding multiple domains does not magically select different asset directories**: that routing must be designed, avoiding serving the dashboard shell in API responses. If host selection is performed in the script, assets-first mode cannot bypass that selection; appropriate Worker-first routing is required.[^assets][^custom-domains]

Sharing the registrable domain does not make `dash.agrover.ar` and `api.agrover.ar` the same origin. For direct calls, define consistent CORS/credentials and WS-origin validation; CORS is not authentication. An `agent` alias would add another origin if consumed by the browser, even when reusing exactly the same Worker. Cloudflare documents header and preflight handling in its CORS example; for this API, explicitly allowing the dashboard origin is recommended rather than copying a generic open proxy.[^cors]

## 10. Does `agent.agrover.ar` make sense?

**Initial recommendation: return RoVertito to the API as a server module.** Conceptual endpoints under `api.agrover.ar` for queries, history and streaming responses are sufficient. RoVertito's UI remains in `dash`; moving a view to the frontend does not mean moving the provider or key there.

| Variant | What it adds | Complexity it actually introduces |
| --- | --- | --- |
| `rovertito` package inside API | Tool/repository reuse, one secret and one HTTP boundary | Smaller operational surface; recommended |
| `agent.agrover.ar` as an alias of the same Worker | Public name or distinct link | DNS/TLS, routing/contract and potentially another origin; **no** execution, secret or deployment isolation |
| Private RoVertito Worker through a Service Binding, without a domain | Separate deployment, bindings and provider secret | Another artifact, internal contracts, cross-Worker tracing/cancellation and version coordination |
| Separate public Worker at `agent.agrover.ar` | Independent AI surface for actual external clients | The above plus its own public authentication, cross-origin policy, limits and API exposure |
| Separate frontend at `agent.agrover.ar` | Independent product/interface | Another build/navigation/session; the provider backend is still needed |

A separate Worker is justified when there is a concrete reason: independent RoVertito consumers, a different team/release cadence, a need to isolate bindings and credentials, very different measured resource profiles or a public agent contract that must evolve separately. **A public domain is justified only if someone needs access to that public surface**; an internal separation may remain without a hostname.[^services][^custom-domains]

If separated, I recommend keeping repository ownership in the API and having the AI Worker receive authorized context or query internal capabilities through a binding, avoiding two persistence implementations. To avoid cycles, choose one clear direction: the API builds context and calls AI, or an internal data service serves both; do not introduce both topologies preemptively.

I do not attribute a fixed monetary increase to adding a binding/domain or cite an “SMB price”: this research does not calculate costs. The additional complexity described concerns contracts, operations and surfaces, not an invented rate. Cloudflare also documents that Service Bindings require no public URL and that bound Workers remain separately deployed.[^services]

## 11. Evidence, pitch video and NASA

### R2 and files

Small, immutable, public curated photos can ship as Static Assets; **R2 is not essential merely to show an image**. Add it when photos/files must persist independently of the build, are uploaded from the application or have their own size/delivery requirements. Use stable object keys and metadata/links in D1; serve private evidence through Worker authorization without needing an additional bucket domain.[^assets][^r2]

The rendered rover-action/3D video belongs to the pitch. If served as a file, consider R2 to decouple it from the build and handle HTTP ranges. Two specific Static Assets limits matter here: **25 MiB per file** and, in the consulted documentation, `Range` requests receiving the entire file with `200`, not native `206`; some players, including Safari, need ranges. Do not assume any MP4 placed in assets will work identically across browsers.[^limits][^asset-limits]

R2 exposes range reads to the Worker, but the endpoint must construct the HTTP response correctly; the binding alone does not configure a player. **R2 stores objects; it does not transcode or automatically provide ABR**. Stream is the product documenting adaptive-video upload, storage, encoding and delivery: evaluate it only if the pitch comes to need those capabilities, not because of the simulation's live readings.[^r2][^stream]

If files are uploaded, D1 and R2 do not form one transaction: a future design must distinguish pending/ready files and resolve orphaned objects or failed references. This does not require adding an asynchronous processor for a demo of pre-prepared photos.

### NASA POWER now; HLS later

I recommend that the API query **real NASA POWER over HTTP**, reusing results by location/parameters/period to avoid calling it every tick. POWER documents APIs distributing analysis-ready data, variable response times and `429` responses. It is neither rover telemetry nor a guarantee of instantaneous availability.[^power]

Retain provenance, period, requested location, units, retrieval date and the context actually used. The dashboard and RoVertito must distinguish **synthetic telemetry**, **real POWER context** and **AI interpretation**. When unavailable, show missing or previous context with its date rather than fabricating it or blocking the synthetic route.

HLS here means **Harmonized Landsat and Sentinel-2**, NASA's harmonized surface-reflectance product, not video HTTP Live Streaming. Keep its ingestion/processing off the initial critical path; add metadata/derivatives later when a defined use case exists. Satellite research is not expanded here, nor is processing full rasters assumed to be a suitable Worker workload.[^hls]

## 12. Verified limitations and open points

1. **Documentary research, not an end-to-end test.** Public primary sources were consulted; no account, region, DNS, plan, bundle, latency or usage was validated. No SDK/CLI was installed, inference run or resources created.
2. **Support does not mean full parity.** Workers is not Node 24; OpenAI SDK support does not certify every TanStack AI export or version combination. The features actually used must be pinned and tested during implementation.[^node-compat][^openai-sdk]
3. **Timing and delivery are not exact.** Alarms have at-least-once delivery and limited retries; WS may disconnect; cursor-based reconnection and recovery are part of the design. Perfect continuity and exactly-once are not promised.[^alarms][^do-ws]
4. **A D1 has limits.** Beyond per-instance size and processing, documentation sets a maximum of 2 MB per row/string/BLOB and 30 s per query; storing binaries separately and paginating histories is advisable. Do not turn a DO connection count into an SQL-throughput estimate.[^d1-limits]
5. **Workers limits are separate from network waiting.** Documentation specifies 128 MB per isolate and CPU limits by plan; awaiting `fetch` is not CPU time, but parsing/contextualizing is. A response being able to stay open does not guarantee completion after client disconnection.[^limits]
6. **Bounded atomicity.** D1 persistence, DO storage, WS emission, R2 objects and an OpenAI call are not one joint commit. Idempotency and interrupted states must be designed with demo expectations rather than attributing nonexistent distributed guarantees.[^d1-api][^do-storage][^limits]
7. **Versions and changing documentation.** The consultation uses live pages at the stated cutoff, not a versioned code snapshot. Cloudflare's Node guide has date-based rules and the Vite plugin distinguishes stable/beta; review these when pinning dependencies.[^node-compat][^vite-plugin]
8. **Still-proposed decisions.** Choosing three Workers versus a compact variant, SPA versus Start, persisted frequency/sampling, AI recovery policy and actual R2 need requires confirming experience and volume. The base recommendation is unchanged: shared backend, canonical D1 and per-run coordination.

**Conclusion:** start with three clear surfaces, a modular backend and Workers/Assets + D1 + DO; R2 according to the files. RoVertito and simulated WhatsApp share data and history with the dashboard. An `agent` domain and audiovisual infrastructure do not address a current need in this demo; they would be added for specific requirements, not because of the names “agent” or “realtime.”

## 13. Primary sources

All references below were consulted with a **cutoff date of 2026-11-15 UTC**. In-text citations link to the documented capability or constraint; original recommendations are identified as such. Neither prices nor secondary sources are used as the proposal's foundation.

[^assets]: Cloudflare, [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/). Static/full-stack applications, assets-first, binding, SPA fallback and `run_worker_first`.
[^pages]: Cloudflare, [Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/). Workers capabilities, Pages/Workers matrix and recommendation for DO integration with Workers.
[^do-ws]: Cloudflare, [Use WebSockets in Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). Recommended Hibernation API, attachments, outgoing connections and disconnection during updates.
[^do-storage]: Cloudflare, [SQLite-backed Durable Object Storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/). Private/transactional storage, gates, alarms and precision/failover.
[^alarms]: Cloudflare, [Durable Objects Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/). One alarm, at-least-once, six retries and constructor precautions.
[^do-lifecycle]: Cloudflare, [Lifecycle of a Durable Object](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/). Hibernation, timers/I/O, memory loss and restarts without shutdown hooks.
[^do-memory]: Cloudflare, [In-memory state in a Durable Object](https://developers.cloudflare.com/durable-objects/reference/in-memory-state/). Active instance per identity, rehydration and nondurable memory.
[^d1-api]: Cloudflare, [D1 Database binding API](https://developers.cloudflare.com/d1/worker-api/d1-database/). `prepare`, `batch` transactions, Sessions and bookmarks.
[^d1-replication]: Cloudflare, [D1 Global read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/). Primary, asynchronous replicas, sequential consistency and `first-primary`.
[^d1-limits]: Cloudflare, [D1 Limits](https://developers.cloudflare.com/d1/platform/limits/). Per-database/row size, query duration and per-instance processing.
[^drizzle]: Drizzle Team, [Drizzle ORM: Cloudflare D1](https://orm.drizzle.team/docs/connect-cloudflare-d1) and [Get Started with Drizzle and D1](https://orm.drizzle.team/docs/get-started/d1-new). `drizzle-orm/d1` adapter, `sqlite-core` schemas and `sqlite` dialect; tooling configuration differs from the runtime binding.
[^r2]: Cloudflare, [Use R2 from Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/). Binding, operations, range reads and access authorization.
[^asset-limits]: Cloudflare, [Static Assets: Billing and Limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). HTTP-range restriction and video considerations.
[^realtime]: Cloudflare, [Cloudflare Realtime](https://developers.cloudflare.com/realtime/). RealtimeKit, SFU, TURN, media and DataChannels.
[^stream]: Cloudflare, [Cloudflare Stream](https://developers.cloudflare.com/stream/). Storage, encoding and adaptive audiovisual delivery.
[^services]: Cloudflare, [Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/). Private access, RPC/HTTP, same account, independent deployment, cancellation and Access context.
[^services-http]: Cloudflare, [HTTP Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/http/). `Request`/`Response` semantics, absolute URL and body/cancellation handling.
[^custom-domains]: Cloudflare, [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). Multiple hostnames, DNS/TLS, exact matching and same-zone fetch.
[^routes]: Cloudflare, [Workers Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/). Patterns, precedence, origin and proxied-DNS requirement.
[^workers-dev]: Cloudflare, [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Public surface and distinction from version/preview URLs.
[^secrets]: Cloudflare, [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Secret bindings and access through `env`.
[^node-compat]: Cloudflare, [Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/). Date-based compatibility, partial implementation, polyfills and stubs.
[^limits]: Cloudflare, [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/). CPU/memory, connection duration, `waitUntil` and Static Assets file limit.
[^vite-plugin]: Cloudflare, [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/). Local `workerd` runtime, SPA/full-stack/multi-Worker and stable v1/beta v2 distinction.
[^start-guide]: Cloudflare, [TanStack Start on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). Official Vite integration, entrypoints, SSR/server functions, DO and bindings.
[^ai-overview]: TanStack, [TanStack AI Overview](https://tanstack.com/ai/latest/docs/getting-started/overview). Core, adapters, client/server separation and hosts.
[^ai-openai]: TanStack, [OpenAI adapter](https://tanstack.com/ai/latest/docs/adapters/openai). Server key/explicit factory, chat calls and SSE transport. The integration is consulted; its model catalog is not adopted.
[^ai-tools]: TanStack, [Tools](https://tanstack.com/ai/latest/docs/tools/tools). Server/client tools, schemas and execution.
[^ai-persistence]: TanStack, [Persistence Overview](https://tanstack.com/ai/latest/docs/persistence/overview). Server persistence, adapters and differences between memory, transcript and recoverable log.
[^openai-sdk]: OpenAI, [openai-node: official README](https://github.com/openai/openai-node#requirements). Workers among supported runtimes, `fetch`, streaming and provider credentials kept out of the browser.
[^agents]: Cloudflare, [Build Agents on Cloudflare](https://developers.cloudflare.com/agents/). Agents SDK relationship with DO, lifecycle and capabilities.
[^router]: TanStack, [Router Overview](https://tanstack.com/router/latest/docs/framework/react/overview). Routing, loaders and cache/SSR integration.
[^query]: TanStack, [Query Overview](https://tanstack.com/query/latest/docs/framework/react/overview). Server-state querying, caching and synchronization.
[^turbo]: Turborepo, [Structuring a repository](https://turborepo.com/docs/crafting-your-repository/structuring-a-repository). Workspaces, `apps`/`packages`, dependencies and exports; the query redirected to documentation at `turborepo.dev`.
[^node-releases]: Node.js, [Node.js Releases](https://nodejs.org/en/about/previous-releases). Node 24 LTS status for the toolchain.
[^vite]: Vite, [Getting Started](https://vite.dev/guide/). Build/dev-server role and Node requirements.
[^power]: NASA POWER, [API Overview](https://power.larc.nasa.gov/docs/services/api/). REST API, temporal categories, variable response and `429` errors.
[^hls]: NASA GSFC, [Harmonized Landsat and Sentinel-2](https://hls.gsfc.nasa.gov/). Surface-reflectance product identity and scope; distinct from audiovisual streaming.
[^ai-source]: TanStack, official `TanStack/ai` repository: [`packages/ai-openai/package.json`](https://github.com/TanStack/ai/blob/main/packages/ai-openai/package.json) and [`src/adapters/text.ts`](https://github.com/TanStack/ai/blob/main/packages/ai-openai/src/adapters/text.ts). OpenAI SDK dependency, Responses adapter and explicit/environment-based factories; live branch consulted at the stated cutoff, not a pinned Agrover version.
[^cors]: Cloudflare, [CORS header proxy](https://developers.cloudflare.com/workers/examples/cors-header-proxy/). Official example of headers, browser response and preflight; not an authorization model by itself.
