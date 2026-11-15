# Compartir el estado del dashboard, conservar ejecuciones e invocar IA por necesidad

Estado: aceptado por el usuario en Q1, Q2 y Q3 de la ronda 11.

La fuente de verdad de la misión vive en la plataforma del dashboard; el agente integrado y el canal WhatsApp simulado consultan esos mismos registros, sin mantener versiones independientes de los datos. Se conservan las ejecuciones, observaciones, eventos y conversaciones para revisar el historial y recuperar el estado al recargar la aplicación, con un reinicio explícito que distinga cada ejecución.

## Invocación de IA

La IA se invoca ante consultas del usuario y eventos relevantes, como hallazgos o contingencias del escenario; las actualizaciones rutinarias de posición, batería y sensores se muestran sin una llamada al modelo por cada lectura. Esta decisión concentra el gasto y el análisis en interacciones de valor, conservando el seguimiento temporal de la misión.

## Consecuencias

- Las respuestas del asistente y los mensajes del canal simulado deben ser consistentes con la ejecución y los registros que muestra el dashboard.
- Las conversaciones no reemplazan los registros canónicos de la misión ni se convierten en una fuente alternativa de mediciones.
- Cada reinicio distingue una ejecución nueva del historial anterior; las consultas deben utilizar el contexto de la ejecución pertinente.
- El cierre del stack en ADR-0010 establece D1 con Drizzle como persistencia canónica, DO como coordinador y WebSockets para novedades de misión; las respuestas de IA utilizan HTTP/SSE. Las interfaces concretas se implementarán sobre esa separación.
- El plazo de retención del historial no se ha establecido: persistir no implica conservar indefinidamente.
