# Issue tracker: GitHub

Specs and tickets live in GitHub Issues in `JPGallegos1/agrover`: https://github.com/JPGallegos1/agrover/issues. Use `gh` for operations and explicitly select that repository.

## Operations

- Read: `gh issue view <numero> --repo JPGallegos1/agrover --json number,title,body,labels,comments`.
- Publish a spec: create an issue with the agreed content and the label specified in `docs/agents/triage-labels.md`.
- Publish tickets from a spec: create one issue per approved vertical slice, linked as a sub-issue of the spec; use GitHub's native dependencies for blockers. If a feature is unavailable, record `Part of #<spec>` and `Blocked by: #<numero>` in the body.
- Use GitHub's numeric database IDs when creating sub-issues or dependencies through `gh api`; do not confuse them with the visible issue number.
- Work on tickets whose blockers are resolved. Complete the work using the tracker operations appropriate to the assignment; publishing an issue does not start its implementation.

## Pull requests as a request surface

PRs as a request surface: no.
