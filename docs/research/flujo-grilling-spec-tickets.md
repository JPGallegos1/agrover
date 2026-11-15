# Agrover: flujo verificado de grilling, spec y tickets

Verificación: **2026-11-15**, contra `SKILL.md` y guías oficiales de `mattpocock/skills`. `main` resolvió al commit [`5863806dd4e15c63174bee4e7515a4256792ecfa`](https://github.com/mattpocock/skills/commit/5863806dd4e15c63174bee4e7515a4256792ecfa), fechado **2026-11-12 08:42:38 UTC**. Todos los enlaces quedan fijados a ese commit.

## Conclusión para Agrover

**Estado posterior a esta verificación:** el usuario confirmó el setup, eligió `AGENTS.md` y aprobó los puntos de prueba. Se aplicó la configuración y se publicó la [especificación principal como issue #3](https://github.com/JPGallegos1/agrover/issues/3), etiquetada `ready-for-agent`. La siguiente fase es `/to-tickets`, todavía no ejecutada. Las secciones siguientes preservan los requisitos y el estado encontrado durante la verificación inicial.

**Sí: `/to-spec` es la siguiente fase documental recomendada para Agrover; antes de publicarla faltan setup y confirmación de los puntos de prueba.** Upstream recomienda conservar la conversación del grilling; para cambios pequeños permite `/implement` directamente. No existe una cadena universal obligatoria ni autorización de publicación en este pedido. [1–4]

Estado comprobado: `GLOSSARY.md`, diez ADRs aceptados, sin aplicación ni commits en `main`; remoto `JPGallegos1/agrover`. GitHub Issues ya fue elegido según `alineamiento-skills-matt-pocock.md`. ADR-0010 fija Cloudflare/monorepo con glosario único; ADR-0007, TanStack AI real sobre datos simulados y `gpt-6-luna` configurable. La spec debe conservar esos acuerdos.

## Qué produce cada fase y qué exige

| Fase | Resultado en GitHub | Requisito y parada |
| --- | --- | --- |
| `/grill-with-docs` | Ningún issue; glosario/ADRs cuando corresponden | Delega en `grilling` y `domain-modeling`. Termina con la frontera de decisiones vacía y confirmación de entendimiento compartido antes de actuar. [1–2] |
| `/to-spec` | **Una issue por spec**, no una por historia de usuario | Sintetiza sin nueva entrevista; lee glosario y ADRs relevantes. Propone seams de prueba y los confirma con el usuario antes de redactar/publicar. Etiqueta `ready-for-agent`, sin triage adicional. [3–4] |
| `/to-tickets` | **N issues para N tickets** | Cortes verticales verificables de un contexto, con título, bloqueadores y entrega. Exige aprobar granularidad/dependencias; publica bloqueadores primero. Desde una issue-spec, crea sub-issues y dependencias nativas; etiqueta `ready-for-agent` salvo indicación contraria. No cierra ni reescribe el padre. [5–6] |
| `/implement` | No prescribe crear issues | Acepta spec o tickets; la guía permite trabajo pequeño desde la conversación. TDD donde sea posible en seams preacordados, typecheck, pruebas y review; commit en rama actual. No cierra automáticamente el ticket. [7–8] |
| `/implement-spec` | No crea otra spec ni otra serie de tickets | **Presupone spec y tickets** como grafo. Orquesta subagentes/worktrees en una rama de integración, TDD por ticket y revisión final del conjunto. Exploración adicional es opcional; PR es condicional al flujo del tracker o a petición del usuario. [9–10] |

**¿Tickets obligatorios?** No universalmente: `/implement` admite una spec pequeña directamente. Son recomendados para varias sesiones y prerrequisito de `/implement-spec`. `/to-tickets` también acepta plan/conversación sin spec previa. Para Agrover se recomienda conservar primero la spec por su alcance. [3,5,7,10]

Plantilla obligatoria: **Problem Statement, Solution, User Stories, Implementation Decisions, Testing Decisions, Out of Scope y Further Notes**; historias numeradas extensas y pruebas de comportamiento externo. Evita rutas/código salvo decisiones expresadas por prototipos. La aprobación explícita prescrita es de seams, no una segunda aprobación general de la spec; revisar seams/fuera de alcance es recomendado. [3–4]

## Setup que estaba pendiente antes de publicar

En la verificación inicial no existían localmente `docs/agents/`, `AGENTS.md` ni `CLAUDE.md`. El usuario aprobó después los borradores y se aplicaron `AGENTS.md` y los tres documentos de `docs/agents/`. Los requisitos comprobados fueron: [11]

1. Registrar el tracker elegido en `docs/agents/issue-tracker.md` y comprobar acceso al repositorio objetivo. El remoto ya existe.
2. Confirmar etiquetas, pues `triage` está instalada: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`; registrar `docs/agents/triage-labels.md`. El setup autorizado creará sólo las remotas faltantes. En la comprobación remota complementaria del agente principal existe `wontfix`, pero faltan las otras cuatro etiquetas predeterminadas; tampoco hay configuración local.
3. Registrar `docs/agents/domain.md`, reutilizando glosario/ADRs; ADR-0010 conserva contexto único pese al monorepo.
4. Preguntar si crear `AGENTS.md` o `CLAUDE.md`; mostrar bloque de enlaces y los tres documentos para revisión antes de escribir. No inventar instrucciones del proyecto.

## Aprobaciones, seams y review: límites reales

- **Ahora:** detenerse en esta verificación. Las fases publicadoras/implementadoras son invocadas por el usuario; mencionarlas no las autoriza. [12]
- **Seams:** confirmar diseño relevante y fronteras públicas de prueba, preferentemente existentes, altas y pocas —idealmente una—. Sin aplicación, habrá que proponerlas y confirmarlas; no constan acordadas. [2,4]
- **Producto:** primer escenario pendiente (ADR-0002) y encuadre Field Shift pendiente (ADR-0009). Resolverlos si condicionan la entrega; de otro modo, declararlos pendientes/fuera de alcance. Compatibilidad concreta adaptador/runtime: verificación pendiente según ADR-0007/0010.
- **Tickets:** aprobar cortes/dependencias antes de publicar; su publicación y `ready-for-agent` no disparan implementación. [4–6]
- **Review:** `/implement-spec` revisa al integrar todos los tickets y exige corregir hallazgos. Su guía recomienda comprobaciones focalizadas después, no revisiones amplias indefinidas. `/implement` ordena review antes del commit, pero su guía reconoce que el diff contra `HEAD` omite cambios sin commit: acordar base válida y revisar el diff real al implementar. No se prescribe aprobación humana por ticket; la parada actual la exige el usuario. [8–10,13]

## Contraste con las instaladas

Se leyeron `C:\Users\prueba\.config\opencode\skills\{to-spec,to-tickets,implement-spec,implement,setup-matt-pocock-skills,grill-with-docs}\SKILL.md`; el lector las resuelve bajo `.agents\skills\`.

- `to-spec`, `to-tickets`, `implement` y `grill-with-docs`: mismo contenido instructivo que upstream.
- `implement-spec`: upstream añade contexto nuevo para cada subagente e implementador nuevo por ticket y para la corrección final; la instalada no explicita esas precisiones.
- Setup: upstream añade detección/migración de nombres heredados `CONTEXT*` y conexión/comprobación de repositorio cuando falta remoto del host elegido. Ninguna adición obliga a migrar archivos o añadir remoto en el estado observado.

No se instalaron actualizaciones. El subagente creó este informe y no modificó otros archivos ni GitHub. El agente principal revisó además los pendientes documentales y precisó en ADR-0006 qué aspectos ya quedaron resueltos por ADR-0008/0010 y cuáles debe concretar la spec; no publicó nuevas issues ni etiquetas en esta verificación.

## Comprobación complementaria del repositorio y GitHub

El agente principal ejecutó consultas de sólo lectura mediante `gh` sobre `JPGallegos1/agrover`:

- `gh issue list --repo JPGallegos1/agrover --state all --limit 100 --json number,title,state,url` devolvió `#1 Create AGENTS.md` cerrada y `#2 [Backlog] Solicitar observaciones adicionales desde un hallazgo` abierta. No hay una issue-spec del MVP publicada. La existencia de la issue #1 cerrada no acredita un `AGENTS.md` presente en la copia local, donde no existe.
- `gh label list --repo JPGallegos1/agrover --limit 100 --json name,description` mostró etiquetas generales de GitHub, incluida `wontfix`, pero no `needs-triage`, `needs-info`, `ready-for-agent` ni `ready-for-human`.
- La copia local contiene `GLOSSARY.md`, `docs/adr/` con diez ADRs y los informes/artefacto de investigación, sin aplicación implementada. `git status --short` muestra los documentos como archivos sin seguimiento; no se creó un commit para esta tarea.

El backlog #2 permanece fuera del MVP y no se transforma en un ticket implementable por el hecho de pasar el resto del proyecto a una spec. La consulta de issues descrita arriba es histórica: posteriormente se creó la issue #3 con autorización del usuario.

## Fuentes primarias fijadas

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

1. [Wrapper grill-with-docs][1] · 2. [Grilling y confirmación final][2] · 3. [Guía to-spec y alternativas][3] · 4. [Contrato to-spec][4] · 5. [Contrato to-tickets][5] · 6. [Tracker GitHub][6] · 7. [Contrato implement][7] · 8. [Guía implement y límite del review][8] · 9. [Contrato implement-spec][9] · 10. [Guía implement-spec y parada del review][10] · 11. [Setup][11] · 12. [Invocación de fases][12] · 13. [Contrato code-review][13].
