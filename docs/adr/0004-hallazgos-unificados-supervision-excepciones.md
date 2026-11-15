# Bring finding evidence together and supervise by exception

Status: accepted by the user in Q1 and Q2 of round 5; Q3 scope corrected according to the user's subsequent clarification.

Each finding brings together an image, location, date and time, source rover, alert reason, and available associated measurements, indicating when and where they were obtained and explicitly identifying missing or invalid measurements. Agronomic supervision is by exception, with notifications of findings requiring review and mission status available on demand, to expand the agronomist's capacity without requiring continuous observation of the entire fleet.

## Consequences

- The visual analysis score, if used, accompanies the evidence and does not constitute a confirmed diagnosis.
- Presenting images and readings together must not imply simultaneity or validity they do not have.
- Requests to repeat captures or expand inspection areas are postponed because of their operational complexity: [backlog #2](https://github.com/JPGallegos1/agrover/issues/2).
- The user's reference to a rover ID and an action X illustrated that complexity; it does not establish selection by ID, commands, teleoperation, or other MVP controls.
- The intended visual evidence consists of images captured at the time. The user clarified that video recording or transmission had not been proposed as a requirement.
- Continuing a predefined mission, retaining observations, and sending them after connection outages were agreed as an objective in ADR-0005. Update frequency, mission controls, and local rover stopping conditions remain open.
