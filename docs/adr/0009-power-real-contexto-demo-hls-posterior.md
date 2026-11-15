# Incorporar NASA POWER real como contexto de la misión simulada

Estado: aceptado por el usuario en Q4 de la ronda 11.

La primera demo incorpora una consulta real a NASA POWER para aportar contexto meteorológico regional de la zona y el período del escenario simulado. Elegimos esta integración acotada, cuyo acceso ya fue probado sin credenciales, y dejamos HLS como oportunidad investigada para una etapa posterior, evitando depender de un procesamiento de reflectancia que todavía no se ejecutó.

## Consecuencias

- Los valores de POWER se identifican como antecedentes regionales reales con su fecha, fuente y escala; no se presentan como mediciones tomadas por el T.A.T.U.
- Las mediciones locales del rover siguen siendo simuladas y se distinguen del contexto NASA, aunque se presenten juntas al analizar una misión.
- Las consultas usan la zona y el período del escenario, sin confundir datos históricos con condiciones actuales ni con un pronóstico.
- POWER aporta contexto, no un diagnóstico de plaga ni un umbral agronómico validado para emitir alertas.
- Incluir POWER no resuelve por sí solo el encuadre de Agrover en la consigna de rotaciones de Field Shift, pendiente según ADR-0001.

## Evidencia

Pruebas, resolución, latencia y consultas reproducibles: [recursos-nasa-agrover.md](../research/recursos-nasa-agrover.md). Comparación y límites de HLS: [hls-sentinel2.md](../research/hls-sentinel2.md).
