# Agrover

Servicio con visión multicultivo para ampliar la capacidad de monitoreo del ingeniero agrónomo mediante rovers terrestres **T.A.T.U.**, evidencia georreferenciada y asistencia de **RoVertito**.

## MVP de hackathon

La primera entrega es una demostración con misión y datos simulados, consultas y análisis reales de IA, un canal WhatsApp demostrativo y contexto regional real de NASA POWER. El video 3D del rover es una pieza independiente para el pitch y la posible landing; la demo no incluye hardware ni pruebas de campo.

**Especificación principal:** [issue #3 — MVP de monitoreo multicultivo simulado con RoVertito y NASA POWER](https://github.com/JPGallegos1/agrover/issues/3).

La issue es la fuente de alcance e historias de usuario. Los acuerdos arquitectónicos están en los ADRs; las investigaciones preservan su evidencia y las alternativas consideradas.

## Documentación

- [Glosario de dominio](GLOSSARY.md).
- [Decisiones de arquitectura y alcance](docs/adr/).
- [Arquitectura Cloudflare y monorepo aceptada](docs/adr/0010-cloudflare-monorepo-capa-agentica-interna.md).
- [Investigaciones y fuentes](docs/research/).
- [Documento HTML para el equipo: NASA y los rovers](docs/research/agrover-nasa-equipo.html). Descargar y abrir en un navegador; es autocontenido y permite imprimir o guardar PDF.
- [Verificación del flujo grilling → spec → tickets](docs/research/flujo-grilling-spec-tickets.md).

Los informes de investigación reflejan su fecha y pueden incluir recomendaciones previas; para decisiones vigentes, consultar los ADRs aceptados y la especificación principal.

## Trabajo con agentes

- [Instrucciones del repositorio](AGENTS.md).
- [GitHub Issues y relaciones entre tickets](docs/agents/issue-tracker.md).
- [Etiquetas de triage](docs/agents/triage-labels.md).
- [Reglas de documentación de dominio](docs/agents/domain.md).

## Estado del trabajo

La investigación, el glosario, los diez ADRs y el setup de las skills están documentados. La [spec del MVP](https://github.com/JPGallegos1/agrover/issues/3) está publicada con `ready-for-agent`; la implementación aún no comenzó.

El siguiente paso es `/to-tickets`: proponer entregas verticales y dependencias, revisarlas con el equipo y publicar el desglose aprobado como sub-issues. El [backlog #2](https://github.com/JPGallegos1/agrover/issues/2) corresponde a observaciones adicionales futuras y permanece fuera del MVP.
