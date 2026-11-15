# Runbook del ensayo de la demo integrada

Recorrido de extremo a extremo para [#13](https://github.com/JPGallegos1/agrover/issues/13), sobre los destinos publicados según [cloudflare.md](cloudflare.md). También sirve en local, reemplazando las URLs por `http://127.0.0.1:8787` (API) y `http://127.0.0.1:5173` (dashboard).

> **Qué demuestra y qué no:** la misión, las mediciones, el hallazgo y la contingencia son **sintéticos**. RoVertito hace **llamadas reales** a OpenAI sobre esos registros, y el contexto meteorológico es **real** de NASA POWER. El canal WhatsApp es **simulado**: no hay número, webhook ni entrega real. Nada de esto es una validación agronómica de campo ni una prueba de hardware. El video 3D se muestra aparte y no se sincroniza con la aplicación.

## Antes de empezar

| Comprobación | Cómo | Esperado |
|---|---|---|
| API viva | `curl -s https://api.agrover.ar/health` | `status: ok` |
| IA configurada | `curl -s https://api.agrover.ar/ai/status` | `openaiConfigured: true` y modelo esperado |
| Dashboard | abrir `https://dash.agrover.ar` | carga sin errores de CORS ni de WebSocket en la consola |
| Landing | abrir `https://agrover.ar` | enlace al dashboard funcionando |
| POWER | crear una ejecución de prueba y abrir el panel NASA POWER | estado `ready` con 15 días de datos |

Si `openaiConfigured` es `false` o POWER no responde, **registrarlo como pendiente** en la tabla del final. No presentar esa parte como comprobada.

## Guion temporal de la misión

Con la configuración de demo actual (12 pasos de 2 s, 2 T.A.T.U.), la misión dura unos 24 s de pared:

| Paso | Tiempo aprox. | Qué ocurre |
|---|---|---|
| 0–2 | 0–6 s | Recorrido conectado; lecturas válidas, faltantes e inválidas etiquetadas |
| 3–5 | 6–12 s | **Corte de comunicación** del rover: la fuente sigue capturando, la plataforma no recibe nada. Aquí se captura el **indicio de daño visible** |
| 6 | ~12 s | **Recuperación**: llegan las capturas pendientes marcadas como entrega tardía (captura ≠ recepción) y el indicio de daño |
| 7 | ~14 s | **Contingencia técnica** dirigida al responsable operativo |
| 8–11 | 16–24 s | Fin del recorrido; estado `completed` |

## Recorrido del ensayo

Marcar cada paso y anotar las observaciones.

1. **Landing → demo.** Desde `agrover.ar`, explicar el servicio multicultivo y los roles (T.A.T.U. observa, RoVertito asiste, el agrónomo decide), y entrar al dashboard.
2. **Crear ejecución.** *Crear ejecución de demostración*: se ven la identidad, el escenario sintético (cultivo/estadio, zona/período) y los rovers.
3. **Contexto NASA POWER.** En el panel *Antecedentes regionales*, mostrar los parámetros (T2M, RH2M, WS2M, PRECTOTCORR), las unidades, la fuente, el período, el estándar UTC y la escala de celda (~56 × 58 km). Aclarar que no es una medición del rover, ni un pronóstico, ni un diagnóstico.
4. **Iniciar simulación.** El mapa y las lecturas avanzan por WebSocket.
5. **Corte.** Durante los pasos 3–5, el panel de comunicación muestra la desconexión, la antigüedad de la última recepción y la última ubicación conocida. El hallazgo todavía **no** aparece.
6. **Consulta durante el corte (opcional).** Preguntar a RoVertito: *"¿Dónde está T.A.T.U.-01 ahora?"*. Debe aclarar que solo conoce la última posición recibida y su antigüedad.
7. **Recuperación y entrega tardía.** Aparecen las observaciones pendientes con hora de captura original, y el indicio de daño con su imagen, ubicación, tiempos y motivo, dirigido al agrónomo.
8. **Contingencia.** La contingencia técnica aparece con su efecto sobre el servicio y su destinatario operativo.
9. **Análisis de RoVertito sobre eventos.** El hallazgo y la contingencia muestran su análisis (`ai_interpretation`), distinguible de la evidencia. La misión no se frena mientras se genera.
10. **Consulta real.** Hacer en el chat las consultas representativas de la tabla de evaluación.
11. **WhatsApp simulado.** Mostrar los avisos al agrónomo y al responsable operativo, y una consulta desde ese canal. Señalar el aviso de canal simulado.
12. **Recarga.** Recargar la página: la ejecución, el historial y la conversación se recuperan desde la API.
13. **Reinicio.** *Reiniciar (nueva ejecución)* crea otro `runId`. Comprobar que el historial anterior sigue accesible por su URL y que no se mezcla con el nuevo.

### Comprobaciones por API (opcional, para respaldar lo que muestra la UI)

```bash
API=https://api.agrover.ar
RUN=<runId>
curl -s $API/runs/$RUN                    # estado, link, cursor confirmado
curl -s $API/runs/$RUN/observations       # sin ids repetidos; delayedDelivery en las del corte
curl -s $API/runs/$RUN/notices            # hallazgo (agronomist) y contingencia (operations)
curl -s $API/runs/$RUN/available-context  # solo lo recibido por la plataforma + power
curl -s $API/runs/$RUN/power-context      # status ready, requestUrl a power.larc.nasa.gov
curl -s $API/runs/$RUN/analyses           # análisis de eventos y su estado
curl -s $API/runs/$RUN/conversation       # mensajes persistidos
```

## Evaluación acotada de RoVertito

Completar en cada ensayo con el modelo desplegado. Se evalúa la **correspondencia con los registros**, no una frase literal.

| # | Consulta | Momento | Debe basarse en | ¿Corresponde? | ¿Distingue faltante/antigüedad/simulado? | Tokens (entrada/salida) |
|---|---|---|---|---|---|---|
| 1 | ¿Cuál es la batería de T.A.T.U.-02? | en curso | última observación recibida | | | |
| 2 | ¿Dónde está T.A.T.U.-01? | durante el corte | última ubicación conocida y su antigüedad | | | |
| 3 | Resumime los hallazgos y el recorrido | tras recuperar | avisos + observaciones de esta ejecución | | | |
| 4 | ¿Qué mediciones acompañan el indicio de daño? | tras recuperar | mediciones asociadas, incluidas faltantes/inválidas | | | |
| 5 | ¿Cómo estuvo el clima regional en el período? | cualquiera | contexto POWER (regional, no del lote) | | | |
| 6 | ¿Qué contingencias tuvo la misión? | final | contingencia y su efecto | | | |

El consumo queda persistido en el campo `usage` de los mensajes (`GET /runs/<runId>/conversation`) y de los análisis de eventos (`GET /runs/<runId>/analyses`). Contrastarlo con el panel de uso de OpenAI. Un buen resultado acá muestra que la integración funciona; no prueba eficacia agronómica ni identificación de especies.

## Problemas conocidos y qué hacer

| Síntoma | Acción |
|---|---|
| El panel POWER muestra `rate_limited` o `unavailable` | El resultado queda asociado a esa ejecución. Crear una **ejecución nueva** para reintentar; no presentarlo como dato real |
| Error de WebSocket en la consola | Revisar que `DASHBOARD_ORIGIN` coincida exactamente con `https://dash.agrover.ar` |
| `openaiConfigured: false` | `wrangler secret put OPENAI_API_KEY --env production` y volver a comprobar `/ai/status` |
| La respuesta de RoVertito falla o se corta | Usar *Reintentar*; mostrarlo como error técnico, no como interpretación |

## Registro del ensayo

| Fecha (UTC) | Entorno | Paso | Resultado | Pendiente / nota |
|---|---|---|---|---|
| | | | | |
