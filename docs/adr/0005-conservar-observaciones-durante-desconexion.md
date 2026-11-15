# Continue a predefined mission and retain observations during outages

Status: retention and transmission accepted in Q2 of round 6; mission continuity accepted as an objective in Q1 of round 7.

With intermittent connectivity, the T.A.T.U. retains the observations it collects locally and sends them when the connection is restored, preserving their capture time. We chose to preserve evidence and make its age visible, rather than depend on uninterrupted transmission or present stale data as current.

The accepted objective is for the T.A.T.U. to be able to continue a previously defined mission even if it loses connection, without requiring continuous dashboard instructions to execute the route. This capability must be checked with the electronics and navigation team before being presented as demonstrated.

## Consequences

- The interface shows the disconnection and the age of the last information received; an earlier position is identified as the last known location.
- Observations received after an outage retain their capture time, distinct from their reception time.
- Real-time remote supervision is not offered while disconnected.
- Local storage capacity and resumption of transmission must be sized and verified when defining the architecture and pilot.
- Connection loss alone must not force the predefined mission to stop if the vehicle has the local capabilities needed to execute it.
- Local conditions that do require a stop, such as a navigation problem, remain to be defined and verified with the electronics team; they are not presumed resolved.
