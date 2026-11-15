# Demonstrate Agrover with 3D, video, and simulated data

Status: defined by the user in the response to Q2 of round 8; independent video and time-based simulation confirmed in Q1 and Q3 of round 9.

The hackathon demo will be built with a 3D model and a video representing how the T.A.T.U. would act in the field, and may simulate the data the team interacts with. A physical rover, a real fleet, and field testing are excluded from this scope, focusing the demonstration on communicating and exploring the proposed operation.

## Consequences

- The 3D video is a demonstration asset for the pitch and possibly the landing page, independent of the dashboard; it does not require synchronization with application data. It is not a recording or transmission from an operational rover; the service's intended visual evidence remains images captured at the time.
- The demo does not establish real autonomous navigation, physical sensor measurements, detection accuracy, field coverage, or measured operational savings.
- Simulated records and their provenance must be distinguished from field observations and any real external source incorporated.
- The local storage, disconnection, and subsequent resumption of transmission agreed in ADR-0005 are behaviors to represent in the simulation, not verified hardware capabilities.
- The application plays out a simulated mission over time, with locations, readings, battery level, and findings evolving according to a coherent, restartable sequence. It must support representing a normal route, an agronomic finding, and a connection outage followed by reception of pending records.
- In the round 10 clarification, the user confirmed analysis and queries through a real integration of TanStack AI with the OpenAI API, using data emitted by the simulated mission, and a demonstration representation of the WhatsApp agent. ADR-0007 records the distinction between simulated source, real analysis, and simulated channel.
- Subsequent decisions establish shared canonical state and AI invocation for relevant queries/events in ADR-0008, and simulation coordination through a DO in ADR-0010. Concrete query contracts, scenario cadence, and context limits remain details for the spec to define; real analysis is not implicitly replaced with scripted responses.
- This bounds the current demo; it does not alter the commercial vision of fleet-based monitoring or turn the simulation into field validation of the product.
