# Issue tracker: GitHub

Specs y tickets viven en GitHub Issues de `JPGallegos1/agrover`: https://github.com/JPGallegos1/agrover/issues. Usar `gh` para las operaciones y seleccionar explícitamente ese repositorio.

## Operaciones

- Leer: `gh issue view <numero> --repo JPGallegos1/agrover --json number,title,body,labels,comments`.
- Publicar una spec: crear una issue con el contenido acordado y la etiqueta indicada por `docs/agents/triage-labels.md`.
- Publicar tickets desde una spec: una issue por entrega vertical aprobada, vinculada como sub-issue de la spec; usar las dependencias nativas de GitHub para sus bloqueadores. Si una función no está disponible, registrar `Part of #<spec>` y `Blocked by: #<numero>` en el cuerpo.
- Usar los identificadores numéricos de base de datos de GitHub al crear sub-issues o dependencias mediante `gh api`; no confundirlos con el número visible de issue.
- Trabajar los tickets cuyos bloqueadores estén resueltos. Resolver el trabajo mediante las operaciones del tracker que correspondan al encargo; la publicación de una issue no inicia su implementación.

## Pull requests as a request surface

PRs as a request surface: no.
