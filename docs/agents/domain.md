# Domain Docs

Agrover conserva un único contexto de negocio, aunque su implementación se organice como monorepo.

## Antes de explorar, especificar o implementar

1. Leer `GLOSSARY.md` en la raíz y usar sus términos canónicos.
2. Leer los ADRs de `docs/adr/` relevantes para el área y respetar su estado.
3. Si la propuesta contradice un ADR aceptado, señalar el conflicto y plantear explícitamente su revisión.

Si falta un documento de dominio, continuar sin crear archivos vacíos preventivos. `domain-modeling` incorpora términos resueltos y ADRs cuando corresponde.

## Autoridad documental

- `GLOSSARY.md`: definiciones del dominio, sin detalles de implementación.
- `docs/adr/`: decisiones y razones; los borradores no equivalen a acuerdos aceptados.
- `docs/research/`: evidencia y recomendaciones que sustentan decisiones; no reemplazan los ADRs aceptados.

Usar un glosario raíz y ADRs globales mientras las aplicaciones compartan el dominio de Agrover. Crear documentación de contextos separados sólo ante una separación real de dominio, no por el mero hecho de tener varios paquetes.
