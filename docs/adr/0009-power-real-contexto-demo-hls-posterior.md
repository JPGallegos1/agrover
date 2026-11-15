# Incorporate real NASA POWER data as context for the simulated mission

Status: accepted by the user in Q4 of round 11.

The first demo incorporates a real NASA POWER query to provide regional weather context for the area and period of the simulated scenario. We chose this bounded integration, whose access has already been tested without credentials, and left HLS as a researched opportunity for a later stage, avoiding a dependency on reflectance processing that has not yet been executed.

## Consequences

- POWER values are identified as real regional historical context with their date, source, and scale; they are not presented as measurements taken by the T.A.T.U.
- The rover's local measurements remain simulated and are distinguished from NASA context, even when presented together during mission analysis.
- Queries use the scenario's area and period, without confusing historical data with current conditions or a forecast.
- POWER provides context, not a pest diagnosis or a validated agronomic threshold for issuing alerts.
- Including POWER does not by itself resolve how Agrover fits the Field Shift rotation challenge, which remains pending under ADR-0001.

## Evidence

Tests, resolution, latency, and reproducible queries: [recursos-nasa-agrover.md](../research/recursos-nasa-agrover.md). HLS comparison and limitations: [hls-sentinel2.md](../research/hls-sentinel2.md).
