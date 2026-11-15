# Agrover: verified grilling, spec and ticket workflow

Verified: **2026-11-15**, against `SKILL.md` and the official `mattpocock/skills` guides. `main` resolved to commit [`5863806dd4e15c63174bee4e7515a4256792ecfa`](https://github.com/mattpocock/skills/commit/5863806dd4e15c63174bee4e7515a4256792ecfa), dated **2026-11-12 08:42:38 UTC**. All links are pinned to that commit.

## Conclusion for Agrover

**State after this verification:** the user confirmed setup, chose `AGENTS.md` and approved the test seams. Configuration was applied and the [main specification was published as issue #3](https://github.com/JPGallegos1/agrover/issues/3), labeled `ready-for-agent`. The next phase is `/to-tickets`, which has not yet been run. The following sections preserve the requirements and state found during the initial verification.

**Yes: `/to-spec` is the next recommended documentation phase for Agrover; setup and test-seam confirmation are still needed before publication.** Upstream recommends retaining the grilling conversation; for small changes it allows `/implement` directly. There is no universally mandatory chain, and this request does not authorize publication. [1–4]

Verified state: `GLOSSARY.md`, ten accepted ADRs, no application or commits on `main`; remote `JPGallegos1/agrover`. GitHub Issues has already been chosen according to `alineamiento-skills-matt-pocock.md`. ADR-0010 establishes Cloudflare/a monorepo with a single glossary; ADR-0007 establishes real TanStack AI over simulated data and configurable `gpt-6-luna`. The spec must preserve those agreements.

## What each phase produces and requires

| Phase | GitHub result | Requirement and stopping point |
| --- | --- | --- |
| `/grill-with-docs` | No issues; glossary/ADRs when appropriate | Delegates to `grilling` and `domain-modeling`. Ends with an empty decision frontier and confirmation of shared understanding before acting. [1–2] |
| `/to-spec` | **One issue per spec**, not one per user story | Synthesizes without another interview; reads the glossary and relevant ADRs. Proposes test seams and confirms them with the user before drafting/publishing. Labels `ready-for-agent`, with no further triage. [3–4] |
| `/to-tickets` | **N issues for N tickets** | Verifiable vertical slices of one context, with title, blockers and deliverable. Requires approval of granularity/dependencies; publishes blockers first. From a spec issue, creates sub-issues and native dependencies; labels `ready-for-agent` unless instructed otherwise. Does not close or rewrite the parent. [5–6] |
| `/implement` | Does not prescribe creating issues | Accepts a spec or tickets; the guide allows small work directly from the conversation. TDD where possible at pre-agreed seams, typecheck, tests and review; commit on the current branch. Does not automatically close the ticket. [7–8] |
| `/implement-spec` | Does not create another spec or ticket series | **Assumes a spec and tickets** as a graph. Orchestrates subagents/worktrees on an integration branch, TDD per ticket and a final review of the whole. Further exploration is optional; a PR depends on the tracker workflow or a user request. [9–10] |

**Are tickets mandatory?** Not universally: `/implement` accepts a small spec directly. They are recommended for work spanning multiple sessions and are a prerequisite for `/implement-spec`. `/to-tickets` also accepts a plan/conversation without a prior spec. Given Agrover's scope, retaining the spec first is recommended. [3,5,7,10]

Required template: **Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions, Out of Scope and Further Notes**; extensive numbered stories and externally observable behavior tests. Avoids paths/code except for decisions expressed through prototypes. The prescribed explicit approval concerns seams, not a second general approval of the spec; reviewing seams/out-of-scope items is recommended. [3–4]

## Setup that was pending before publication

At the initial verification, `docs/agents/`, `AGENTS.md` and `CLAUDE.md` did not exist locally. The user subsequently approved the drafts, and `AGENTS.md` and the three `docs/agents/` documents were applied. The verified requirements were: [11]

1. Record the chosen tracker in `docs/agents/issue-tracker.md` and check access to the target repository. The remote already exists.
2. Confirm labels, since `triage` is installed: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`; record `docs/agents/triage-labels.md`. Authorized setup will create only missing remote labels. The main agent's supplementary remote check found `wontfix`, but the other four default labels are missing; there is no local configuration either.
3. Record `docs/agents/domain.md`, reusing the glossary/ADRs; ADR-0010 retains a single context despite the monorepo.
4. Ask whether to create `AGENTS.md` or `CLAUDE.md`; show the link block and three documents for review before writing. Do not invent project instructions.

## Approvals, seams and review: actual limits

- **Now:** stop at this verification. Publishing/implementation phases are invoked by the user; mentioning them does not authorize them. [12]
- **Seams:** confirm relevant design and public test boundaries, preferably existing, high-level and few—ideally one. With no application, they will need to be proposed and confirmed; none are recorded as agreed. [2,4]
- **Product:** first scenario pending (ADR-0002) and Field Shift alignment pending (ADR-0009). Resolve them if they constrain delivery; otherwise, declare them pending/out of scope. Specific adapter/runtime compatibility: verification pending under ADR-0007/0010.
- **Tickets:** approve slices/dependencies before publishing; publication and `ready-for-agent` do not trigger implementation. [4–6]
- **Review:** `/implement-spec` reviews when integrating all tickets and requires fixing findings. Its guide recommends focused checks afterward, not indefinite broad reviews. `/implement` requires review before committing, but its guide acknowledges that the diff against `HEAD` omits uncommitted changes: agree on a valid base and review the actual diff during implementation. Human approval per ticket is not prescribed; the current stopping point is required by the user. [8–10,13]

## Comparison with installed skills

`C:\Users\prueba\.config\opencode\skills\{to-spec,to-tickets,implement-spec,implement,setup-matt-pocock-skills,grill-with-docs}\SKILL.md` were read; readers can resolve them under `.agents\skills\`.

- `to-spec`, `to-tickets`, `implement` and `grill-with-docs`: same instructional content as upstream.
- `implement-spec`: upstream adds fresh context for every subagent and a fresh implementer per ticket and for the final fixes; the installed version does not explicitly state those details.
- Setup: upstream adds detection/migration of legacy `CONTEXT*` names and repository connection/checking when a remote for the chosen host is missing. Neither addition requires migrating files or adding a remote in the observed state.

No updates were installed. The subagent created this report and did not modify other files or GitHub. The main agent also reviewed outstanding documentation items and clarified in ADR-0006 which aspects had already been resolved by ADR-0008/0010 and which the spec must detail; no new issues or labels were published during this verification.

## Supplementary repository and GitHub check

The main agent ran read-only `gh` queries against `JPGallegos1/agrover`:

- `gh issue list --repo JPGallegos1/agrover --state all --limit 100 --json number,title,state,url` returned closed `#1 Create AGENTS.md` and open `#2 [Backlog] Solicitar observaciones adicionales desde un hallazgo` (request additional observations from a finding). No MVP spec issue has been published. The existence of closed issue #1 does not establish that `AGENTS.md` is present in the local copy, where it does not exist.
- `gh label list --repo JPGallegos1/agrover --limit 100 --json name,description` showed general GitHub labels, including `wontfix`, but not `needs-triage`, `needs-info`, `ready-for-agent` or `ready-for-human`.
- The local copy contains `GLOSSARY.md`, `docs/adr/` with ten ADRs and the research reports/artifact, with no application implemented. `git status --short` shows the documents as untracked files; no commit was created for this task.

Backlog #2 remains outside the MVP and does not become an implementable ticket merely because the rest of the project moves into a spec. The issue query described above is historical: issue #3 was subsequently created with the user's authorization.

## Pinned primary sources

[1]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/grill-with-docs/SKILL.md
[2]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/productivity/grilling/SKILL.md
[3]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/docs/engineering/to-spec.md
[4]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/to-spec/SKILL.md
[5]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/to-tickets/SKILL.md
[6]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/setup-matt-pocock-skills/issue-tracker-github.md
[7]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/implement/SKILL.md
[8]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/docs/engineering/implement.md
[9]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/implement-spec/SKILL.md
[10]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/docs/engineering/implement-spec.md
[11]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/setup-matt-pocock-skills/SKILL.md
[12]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/README.md
[13]: https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/code-review/SKILL.md

1. [grill-with-docs wrapper][1] · 2. [Grilling and final confirmation][2] · 3. [to-spec guide and alternatives][3] · 4. [to-spec contract][4] · 5. [to-tickets contract][5] · 6. [GitHub tracker][6] · 7. [implement contract][7] · 8. [implement guide and review limitation][8] · 9. [implement-spec contract][9] · 10. [implement-spec guide and review stopping point][10] · 11. [Setup][11] · 12. [Phase invocation][12] · 13. [code-review contract][13].
