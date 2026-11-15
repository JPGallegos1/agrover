# Share dashboard state, retain runs, and invoke AI as needed

Status: accepted by the user in Q1, Q2, and Q3 of round 11.

The mission's source of truth lives in the dashboard platform; the integrated agent and the simulated WhatsApp channel query those same records without maintaining independent versions of the data. Runs, observations, events, and conversations are retained to review history and restore state when the application is reloaded, with an explicit restart that distinguishes each run.

## AI invocation

AI is invoked for user queries and relevant events, such as scenario findings or incidents; routine position, battery, and sensor updates are displayed without a model call for each reading. This decision concentrates spending and analysis on valuable interactions while retaining mission tracking over time.

## Consequences

- Assistant responses and simulated channel messages must be consistent with the run and records displayed by the dashboard.
- Conversations do not replace canonical mission records or become an alternative source of measurements.
- Each restart distinguishes a new run from the previous history; queries must use the context of the relevant run.
- The stack finalized in ADR-0010 establishes D1 with Drizzle as canonical persistence, a DO as coordinator, and WebSockets for mission updates; AI responses use HTTP/SSE. Concrete interfaces will be implemented along that separation.
- The history retention period has not been established: persistence does not imply indefinite retention.
