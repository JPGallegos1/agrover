# Auditoría de alineamiento documental con las skills de Matt Pocock

Fecha local: **2026-11-14**. Auditoría solicitada explícitamente por el usuario y realizada por un subagente independiente, en modo lectura; consolidada aquí por el agente principal.

## Resultado

La investigación está ubicada correctamente en `docs/research/`. Las skills no imponen literalmente ese directorio: exigen respetar la convención existente o elegir un lugar sensato cuando no existe. Agrover adopta esa ubicación para las investigaciones actuales. [S1]

La convención de dominio para un repositorio de contexto único es **`GLOSSARY.md` en la raíz y `docs/adr/` en singular**, no `docs/adrs/`. No hay señales de monorepo que justifiquen múltiples glosarios. Se crean cuando hay términos o decisiones resueltos, no como archivos vacíos preventivos. [S2–S4]

**Actualización posterior: setup aplicado.** El usuario aceptó GitHub Issues de `JPGallegos1/agrover`, las cinco etiquetas predeterminadas, `AGENTS.md` y los borradores de configuración. Se crearon las cuatro etiquetas remotas faltantes y se aplicaron [las instrucciones del repositorio](../../AGENTS.md), [el tracker](../agents/issue-tracker.md), [el mapa de etiquetas](../agents/triage-labels.md) y [las reglas de dominio](../agents/domain.md). La spec quedó publicada como [issue #3](https://github.com/JPGallegos1/agrover/issues/3).

## Estado observado y entregables de esta sesión

Al auditar, el repositorio sólo contenía `.git/` y `docs/research/hls-sentinel2.md`; no existían instrucciones de agentes ni configuración de dominio/tracker. El remoto es `https://github.com/JPGallegos1/agrover.git`. GitHub Issues está habilitado según la consulta del subagente, pero no fue elegido por el usuario como tracker.

Al consolidar esta investigación, los archivos documentales son:

```text
docs/
└── research/
    ├── hls-sentinel2.md
    ├── recursos-nasa-agrover.md
    └── alineamiento-skills-matt-pocock.md
```

Ubicaciones previstas en la auditoría inicial y materializadas posteriormente con contenido acordado:

```text
GLOSSARY.md
docs/adr/0001-<decision>.md
docs/agents/domain.md
docs/agents/issue-tracker.md
docs/agents/triage-labels.md
```

`triage-labels.md` aplica por estar instalada la skill triage. El usuario eligió `AGENTS.md` como archivo de instrucciones. [S2]

## Reglas de contenido verificadas

- **Research:** hallazgos sustentados en fuentes primarias, consultas reproducibles y límites de lo efectivamente comprobado. La recomendación HLS permanece propuesta, no decisión aceptada. [S1]
- **Glosario:** vocabulario de dominio con definiciones breves; no mezclar especificaciones de implementación. Registrar los significados resueltos durante la conversación. [S3]
- **ADRs:** se justifican cuando coinciden reversión costosa, elección sorprendente sin contexto y trade-off real. No toda elección reversible de una demo merece un ADR. Nombres `0001-slug.md`. [S3]
- **Consumidores:** leer glosario y ADRs relevantes; si faltan, continuar sin exigir crearlos por adelantado. Utilizar términos canónicos y señalar contradicciones con ADRs existentes. [S4]
- **Hipótesis:** no convertir un candidato de cultivo, una expectativa de ahorro o una recomendación de fuente en una decisión acordada. La aceptación del recorte de investigación sí está acordada y consta en el informe consolidado.

Se corrigió una ambigüedad del informe HLS: “Esta es una decisión técnica” pasó a una **recomendación pendiente de decisión del equipo**. La auditoría no reprodujo los experimentos NASA/Copernicus; éstos están sustentados por el informe de investigación y sus consultas, no por una segunda verificación documental.

## Confirmaciones y aplicación del setup

La skill instalada prescribe resolver estas secciones en orden y mostrar borradores antes de escribir; se completaron así: [S2]

1. **Tracker:** GitHub Issues de `JPGallegos1/agrover`, aceptado y registrado.
2. **Labels:** se aceptaron `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` y `wontfix`. La última ya existía; las cuatro faltantes se crearon y verificaron.
3. **Instrucciones:** se eligió `AGENTS.md`.
4. **Borrador:** el usuario confirmó el bloque `## Agent skills` y los tres documentos de configuración antes de aplicarlos.

El contexto único se mantiene aunque el proyecto se implemente como monorepo, según ADR-0010. El setup documental está completo; la aplicación y la infraestructura no se implementaron al configurar estas instrucciones.

## Verificación contra upstream

### Aclaración posterior sobre el registro de grilling

Ante la observación del usuario se releyeron `grilling/SKILL.md` y `grill-with-docs/SKILL.md`. La primera describe la entrevista por rondas y dependencias; la segunda sólo llama a `grilling` y `domain-modeling`. Ninguna prescribe `docs/producto/grilling.md` ni otro archivo de actas de sesión.

Ese archivo había sido una elección auxiliar del agente, no una convención de Matt Pocock. Se retiró y sus acuerdos vigentes se conservaron en el glosario, los ADRs y esta auditoría, según corresponda: foco de monitoreo en ADR-0001, alcance multicultivo y primer escenario delimitado en ADR-0002, secuencia del stack en ADR-0001 y elección de GitHub Issues en esta auditoría. Las hipótesis no se convirtieron en decisiones aceptadas.

El subagente comparó las skills instaladas con el repositorio oficial `mattpocock/skills`, fijado al commit **`5863806dd4e15c63174bee4e7515a4256792ecfa`**, fechado `2026-11-12T08:42:38Z`. [U1]

Coinciden en glosario raíz, `docs/adr/` singular y creación diferida. Diferencias informadas:

- Setup upstream añade detección/migración de nombres heredados `CONTEXT.md` y `CONTEXT-MAP.md`, y conexión del tracker cuando falta un remoto correspondiente.
- Research upstream explicita que el investigador empieza con contexto nuevo.
- No se observaron diferencias en domain-modeling, plantilla domain.md ni writing-for-agents.

No se instalaron ni actualizaron skills. La convención aplicada aquí se apoya en las instaladas; la comparación upstream sirve como verificación de alineamiento, no como actualización automática de instrucciones.

## Fuentes

Rutas locales relativas a `C:\Users\prueba\.config\opencode\skills\`; el lector puede resolverlas bajo `.agents\skills\`:

- **S1:** `research/SKILL.md`, proceso de investigación y ubicación de resultados.
- **S2:** `setup-matt-pocock-skills/SKILL.md`, exploración, confirmaciones, layout y borradores.
- **S3:** `domain-modeling/SKILL.md`, `GLOSSARY-FORMAT.md`, `ADR-FORMAT.md`, reglas de glosario y decisiones.
- **S4:** `setup-matt-pocock-skills/domain.md`, reglas de consumo y creación diferida; plantilla leída también por el agente principal.
- **U1:** <https://github.com/mattpocock/skills/tree/5863806dd4e15c63174bee4e7515a4256792ecfa>.
- Setup: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/setup-matt-pocock-skills/SKILL.md>.
- Plantilla dominio: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/setup-matt-pocock-skills/domain.md>.
- Research: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/research/SKILL.md>.
- Domain modeling: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/domain-modeling/SKILL.md>.
- Writing for agents: <https://github.com/mattpocock/skills/blob/5863806dd4e15c63174bee4e7515a4256792ecfa/skills/productivity/writing-for-agents/SKILL.md>.
