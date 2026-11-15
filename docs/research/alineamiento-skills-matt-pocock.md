# Documentation alignment audit against Matt Pocock's skills

Local date: **2026-11-14**. Audit explicitly requested by the user and conducted read-only by an independent subagent; consolidated here by the main agent.

## Result

The research is correctly located in `docs/research/`. The skills do not literally mandate that directory: they require following the existing convention or choosing a sensible location when none exists. Agrover adopts that location for its current research. [S1]

The domain convention for a single-context repository is **`GLOSSARY.md` at the root and singular `docs/adr/`**, not `docs/adrs/`. There is no indication of a monorepo that would justify multiple glossaries. These documents are created when terms or decisions have been resolved, not as precautionary empty files. [S2–S4]

**Subsequent update: setup applied.** The user accepted GitHub Issues for `JPGallegos1/agrover`, the five default labels, `AGENTS.md` and the configuration drafts. The four missing remote labels were created, and [repository instructions](../../AGENTS.md), [the tracker](../agents/issue-tracker.md), [the label map](../agents/triage-labels.md) and [the domain rules](../agents/domain.md) were applied. The spec was published as [issue #3](https://github.com/JPGallegos1/agrover/issues/3).

## Observed state and this session's deliverables

At the time of the audit, the repository contained only `.git/` and `docs/research/hls-sentinel2.md`; there were no agent instructions or domain/tracker configuration. The remote is `https://github.com/JPGallegos1/agrover.git`. GitHub Issues is enabled according to the subagent's query, but had not been chosen by the user as the tracker.

When consolidating this research, the documentation files are:

```text
docs/
└── research/
    ├── hls-sentinel2.md
    ├── recursos-nasa-agrover.md
    └── alineamiento-skills-matt-pocock.md
```

Locations anticipated in the initial audit and subsequently populated with agreed content:

```text
GLOSSARY.md
docs/adr/0001-<decision>.md
docs/agents/domain.md
docs/agents/issue-tracker.md
docs/agents/triage-labels.md
```

`triage-labels.md` applies because the triage skill is installed. The user chose `AGENTS.md` as the instructions file. [S2]

## Verified content rules

- **Research:** findings supported by primary sources, reproducible queries and limits on what was actually verified. The HLS recommendation remains a proposal, not an accepted decision. [S1]
- **Glossary:** domain vocabulary with brief definitions; do not mix in implementation specifications. Record meanings resolved during the conversation. [S3]
- **ADRs:** justified when reversal is costly, the choice would be surprising without context, and there is a real trade-off. Not every reversible demo choice merits an ADR. Names follow `0001-slug.md`. [S3]
- **Consumers:** read the glossary and relevant ADRs; if missing, continue without requiring their creation in advance. Use canonical terms and flag contradictions with existing ADRs. [S4]
- **Hypotheses:** do not turn a crop candidate, expected savings or source recommendation into an agreed decision. Acceptance of the research scope is agreed and recorded in the consolidated report.

An ambiguity in the HLS report was corrected: “This is a technical decision” became a **recommendation pending the team's decision**. The audit did not reproduce the NASA/Copernicus experiments; those are supported by the research report and its queries, not by a second documentary verification.

## Confirmations and setup application

The installed skill prescribes resolving these sections in order and showing drafts before writing; they were completed as follows: [S2]

1. **Tracker:** GitHub Issues for `JPGallegos1/agrover`, accepted and recorded.
2. **Labels:** `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix` were accepted. The last already existed; the four missing labels were created and verified.
3. **Instructions:** `AGENTS.md` was chosen.
4. **Draft:** the user confirmed the `## Agent skills` block and the three configuration documents before they were applied.

The single context is retained even if the project is implemented as a monorepo, according to ADR-0010. Documentation setup is complete; the application and infrastructure were not implemented when configuring these instructions.

## Verification against upstream

### Subsequent clarification about the grilling record

Following the user's observation, `grilling/SKILL.md` and `grill-with-docs/SKILL.md` were reread. The former describes the interview in rounds and dependencies; the latter only calls `grilling` and `domain-modeling`. Neither prescribes `docs/producto/grilling.md` or any other session-minutes file.

That file had been an auxiliary choice by the agent, not a Matt Pocock convention. It was removed, and its current agreements were retained in the glossary, ADRs and this audit as appropriate: monitoring focus in ADR-0001, multi-crop scope and a bounded first scenario in ADR-0002, stack sequencing in ADR-0001, and the choice of GitHub Issues in this audit. Hypotheses were not turned into accepted decisions.

The subagent compared the installed skills with the official `mattpocock/skills` repository, pinned to commit **`5863806dd4e15c63174bee4e7515a4256792ecfa`**, dated `2026-11-12T08:42:38Z`. [U1]

They agree on a root glossary, singular `docs/adr/` and deferred creation. Reported differences:

- Upstream setup adds detection/migration of legacy `CONTEXT.md` and `CONTEXT-MAP.md` names, and tracker connection when a corresponding remote is missing.
- Upstream research explicitly states that the researcher starts with fresh context.
- No differences were observed in domain-modeling, the domain.md template or writing-for-agents.

No skills were installed or updated. The convention applied here is based on the installed skills; the upstream comparison serves as an alignment check, not an automatic instructions update.

## Sources

Local paths relative to `C:\Users\prueba\.config\opencode\skills\`; readers can resolve them under `.agents\skills\`:

- **S1:** `research/SKILL.md`, research process and findings location.
- **S2:** `setup-matt-pocock-skills/SKILL.md`, exploration, confirmations, layout and drafts.
- **S3:** `domain-modeling/SKILL.md`, `GLOSSARY-FORMAT.md`, `ADR-FORMAT.md`, glossary and decision rules.
- **S4:** `setup-matt-pocock-skills/domain.md`, consumption and deferred-creation rules; the main agent also read this template.
- **U1:** <https://github.com/mattpocock/skills/tree/5863806dd4e15c63174bee4e7515a4256792ecfa>.
- Setup: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/setup-matt-pocock-skills/SKILL.md>.
- Domain template: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/setup-matt-pocock-skills/domain.md>.
- Research: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/research/SKILL.md>.
- Domain modeling: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/domain-modeling/SKILL.md>.
- Writing for agents: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/productivity/writing-for-agents/SKILL.md>.
