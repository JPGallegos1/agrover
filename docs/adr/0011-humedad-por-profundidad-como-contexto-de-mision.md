# Incorporar humedad por profundidad como contexto de la misión

Estado: aceptado por el usuario en la grilling de Aleph Rosario.

Agrover incorpora una capa de humedad del suelo al recorrido de la misma ejecución de misión. Se eligió reutilizar las observaciones confirmadas y mostrar diferencias entre puntos muestreados, en vez de crear un relevamiento independiente o interpolar una superficie de todo el lote. El objetivo es que el ingeniero agrónomo pueda comparar sectores al revisar un indicio de daño visible. Esto conserva el foco de [ADR-0001](0001-foco-en-monitoreo-agronomico.md), el manejo de evidencia de [ADR-0004](0004-hallazgos-unificados-supervision-excepciones.md) y la fuente canónica de [ADR-0008](0008-estado-canonico-dashboard-persistencia-ia-por-eventos.md).

## Consecuencias

- Las nuevas ejecuciones de demostración tienen lecturas de humedad a 10 y 20 cm nominales. Esas profundidades son ilustrativas y no especifican una sonda. Las ejecuciones anteriores, incluso si siguen en curso, conservan su formato; una lectura sin profundidad no se asigna a ninguna capa.
- Las capas comparten una escala fija en `% vol`. Se distinguen las lecturas válidas, los puntos recorridos sin lectura válida y las zonas sin observaciones. El indicio conserva su ubicación aunque falte una lectura de humedad en ese punto.
- La humedad contextualiza la revisión del hallazgo. Una evaluación de umbrales de plaga requeriría un muestreo y un criterio agronómico comparables; queda fuera de esta entrega, al igual que cualquier prescripción o integración con una pulverizadora.
- La página pública y la captura del pitch muestran el flujo de la misión de demostración. El pitch puede mostrar por separado una conversación ilustrativa en WhatsApp para explicar el rol de RoVertito. Esta entrega no modifica al asistente ni los canales existentes; se mantiene [ADR-0007](0007-ia-real-sobre-datos-simulados-whatsapp-demostrativo.md).
