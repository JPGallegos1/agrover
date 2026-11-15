# Domain Docs

Agrover maintains a single business context, even though its implementation is organized as a monorepo.

## Before exploring, specifying, or implementing

1. Read the root `GLOSSARY.md` and use its canonical terms.
2. Read the ADRs in `docs/adr/` relevant to the area and respect their status.
3. If a proposal contradicts an accepted ADR, flag the conflict and explicitly propose revisiting that decision.

If a domain document is missing, continue without creating empty placeholder files. `domain-modeling` adds resolved terms and ADRs when appropriate.

## Documentation authority

- `GLOSSARY.md`: domain definitions, without implementation details.
- `docs/adr/`: decisions and rationale; drafts are not accepted agreements.
- `docs/research/`: evidence and recommendations supporting decisions; they do not replace accepted ADRs.

Use a root glossary and global ADRs as long as the applications share Agrover's domain. Create separate context documentation only when there is a genuine domain separation, not merely because there are multiple packages.
