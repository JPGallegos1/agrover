# Mantener Agrover centrado en el monitoreo agronómico

Estado: aceptado por el usuario en la ronda 1 del grilling.

Agrover se centra en ampliar la capacidad del ingeniero agrónomo para monitorear tempranamente plagas o sus daños mediante rovers y evidencia visual revisable. Aunque Field Shift propone explorar rotaciones de cultivos, elegimos conservar el problema de monitoreo que sostiene la propuesta de valor y evaluar las integraciones NASA por su contribución a ese objetivo, en lugar de ampliar implícitamente el producto hacia recomendaciones de rotación.

## Consecuencias

- El encuadre de la propuesta en la hackathon sigue pendiente de resolver con la organización; usar datos NASA no demuestra por sí solo cumplimiento de la consigna de Field Shift.
- Posteriormente se aceptó POWER real como contexto de la demo en ADR-0009; HLS queda para una etapa posterior. La necesidad de conservar estas integraciones en el servicio comercial debe justificarse por su valor agronómico.
- La validación de hallazgos y las decisiones de intervención corresponden al ingeniero agrónomo.
- El flujo permite al agrónomo revisar un hallazgo con su imagen, ubicación y mediciones asociadas y decidir si requiere seguimiento o una intervención en campo. La propuesta inicial de solicitar observaciones adicionales durante la misión se pospuso en la ronda 5 por su complejidad operativa; el alcance vigente se precisa en ADR-0004.
- La incorporación de imágenes, sensores o fuentes externas se evalúa por el valor que aporta a una decisión concreta del agrónomo; acumular parámetros o mostrarlos con mayor frecuencia no demuestra por sí solo ese valor. El equipo busca disponer de información útil durante el recorrido, pero las acciones y los plazos de actualización todavía deben definirse.
- Cambiar el foco hacia recomendaciones de rotación requerirá una decisión explícita que reabra este alcance.
- El stack tecnológico se elegirá al final del grilling, a partir de las decisiones arquitectónicas derivadas del caso de uso y la operación.
