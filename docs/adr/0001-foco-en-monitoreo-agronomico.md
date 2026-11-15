# Keep Agrover focused on agronomic monitoring

Status: accepted by the user in grilling round 1.

Agrover focuses on expanding the agronomist's capacity for early monitoring of pests or their damage through rovers and reviewable visual evidence. Although Field Shift proposes exploring crop rotations, we chose to retain the monitoring problem that underpins the value proposition and evaluate NASA integrations by their contribution to that objective, rather than implicitly expanding the product into rotation recommendations.

## Consequences

- How the proposal fits the hackathon remains to be resolved with the organizers; using NASA data does not by itself demonstrate compliance with the Field Shift challenge.
- Real POWER data was subsequently accepted as demo context in ADR-0009; HLS remains for a later stage. Retaining these integrations in the commercial service must be justified by their agronomic value.
- The agronomist is responsible for validating findings and making intervention decisions.
- The workflow allows the agronomist to review a finding with its image, location, and associated measurements and decide whether it requires follow-up or field intervention. The initial proposal to request additional observations during the mission was postponed in round 5 because of its operational complexity; ADR-0004 specifies the current scope.
- Adding images, sensors, or external sources is evaluated by the value they bring to a specific agronomist decision; accumulating parameters or displaying them more frequently does not by itself demonstrate that value. The team aims to provide useful information during the route, but the actions and update intervals still need to be defined.
- Shifting the focus to rotation recommendations will require an explicit decision to reopen this scope.
- The technology stack will be chosen at the end of the grilling, based on architectural decisions derived from the use case and operations.
