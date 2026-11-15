# Recursos NASA para Agrover: viabilidad y límites

Fecha local de investigación: **2026-11-14**. Algunas respuestas HTTP corresponden a **2026-11-15 UTC**, aún 14 de noviembre en Argentina. Estado: investigación terminada dentro del recorte autorizado; selección de fuentes y alcance del producto pendientes del grilling.

## 1. Alcance acordado y conclusión

El usuario aceptó investigar **HLS y NASA POWER**, comparando **Sentinel-2 L2A** como alternativa a HLS. No se investigaron en profundidad los demás recursos del catálogo. Aceptar el recorte de investigación no equivale a aceptar esas integraciones en el MVP.

Recomendación pendiente de aceptación:

- **HLS v2:** explorar prioridades de inspección a escala de manchas, con muestreo base independiente. Hay escenas históricas para el área estudiada, pero aún no se descargaron bandas ni se calculó NDVI.
- **POWER:** aportar contexto meteorológico regional histórico/reciente. Acceso a series reales comprobado sin credenciales; no es una estación del lote ni un pronóstico operativo.
- **Sentinel-2 L2A:** alternativa si conservar detalle rojo/NIR a 10 m resulta decisivo. No integrar simultáneamente ambas fuentes sin una necesidad demostrada.

Estas son fuentes abiertas preexistentes propuestas para el evento, no recursos privados o exclusivos creados para la hackathon. La pertinencia para Agrover depende de la escala, la fecha y la pregunta agronómica, además de figurar en Resources. [F1, F2, H1, P1]

## 2. Encaje: consigna global y ejes locales son diferentes

### Consigna oficial Field Shift, recuperada y leída

Fuente: [Field Shift: Adapting Farms with NASA Data][F1]. La lectura inicial mediante webfetch falló. Un GET con Python requests sí respondió HTTP 200; la descripción estaba en los datos de renderizado de Next.js. Se decodificaron los arrays JSON de `self.__next_f.push(...)` y se extrajo el texto HTML, sin ejecutar scripts.

Prueba de lectura: header `Date: Sun, 15 Nov 2026 02:23:24 GMT`. Metadatos de página: primera publicación `2026-09-17T14:22:15.778000Z`, última publicación `2026-11-13T03:53:29.737029Z`. No se confundió el año del evento con una edición anterior.

Extractos relevantes de la consigna:

> “Your challenge is to create a decision-support tool that uses NASA Earth observations along with local soil information, crop characteristics, and farmer priorities to help farmers explore rotation strategies that could strengthen soil health and adapt their farms to changing conditions.”

> “The goal is to help farmers explore crop-rotation options that may improve soil health and strengthen resilience to changing weather and water conditions.”

El texto menciona oportunidades para rotaciones que interrumpan ciclos de plagas. También dice **“You may compare at least three rotation strategies, including the existing rotation”**: es una sugerencia formulada con *may*, no se registra aquí como requisito obligatorio de entregar exactamente tres escenarios. Potential Considerations se presenta explícitamente como opcional. [F1]

**Conclusión de encaje:** monitorear plagas con rovers tiene relación temática con agricultura y plagas, pero por sí solo no responde al objetivo central de explorar rotaciones. Añadir un mapa NASA no demuestra ese cumplimiento. Hace falta decidir entre preservar el caso de uso y resolver su inscripción con la organización, o ampliar/reformular el producto hacia rotaciones; esta investigación no toma esa decisión por el equipo.

### Documento local Rosario

La página local y el PDF, p. 7, proponen el eje **04: Automatización, robótica y monitoreo de malezas y plagas**, con HLS para ubicar manchas y POWER para planificar aplicaciones. Agrover comparte robótica, visión local y monitoreo, aunque no propone aplicación selectiva. El eje **05: Innovación abierta** permite soluciones más amplias. La web local indica que todos los proyectos eligen un desafío oficial: cambiar de eje local no resuelve automáticamente la consigna global. [F2, F3]

Los objetivos locales de reducir entre 50 % y 90 % los fitosanitarios **no son resultados medidos ni promesas de Agrover**. El PDF admite simulación/mockup/arquitectura fundamentada sin hardware; solicita una métrica de beneficio contra una línea de base y un método de medición. Su formato indicado de entrega es hasta siete diapositivas o video de hasta treinta segundos y enlace público; se conserva como indicación del documento local, sin inferir otras reglas globales. [F3, pp. 7, 9–10]

## 3. HLS y Sentinel-2: evidencia y elección propuesta

El detalle de productos, bandas, QA, licencias, autenticación, consultas e inventario de escenas está en [hls-sentinel2.md](hls-sentinel2.md). [H1]

| Aspecto | HLS v2 | Sentinel-2 L2A nativo |
|---|---|---|
| Resolución relevante | Reflectancia armonizada a 30 m | Rojo B04 y NIR amplio B08 a 10 m; red-edge y B8A a 20 m |
| Utilidad potencial | Comparar vigor/manchas entre observaciones de Landsat y Sentinel | Mayor detalle espacial rojo/NIR si la señal lo justifica |
| Disponibilidad ensayada | 30 gránulos en noviembre 2025, 12 fechas calendario distintas | Dos productos L2A el 13/11/2025 |
| Cielo utilizable | Ocho gránulos HLS con nube declarada ≤20 %, en tres fechas | Baja nubosidad declarada en los dos productos encontrados |
| Acceso anónimo ensayado | CMR y STAC sí; banda TIFF redirige a Earthdata Login | Catálogo sí; descarga OData responde 401 sin token |
| Latencia documentada | Habitualmente 2–3 días | Expectativa CDSE de 24 h, no garantía de imagen despejada |
| Ráster/NDVI real en esta investigación | No obtenido / no calculado | No obtenido / no calculado |

Área de descubrimiento: bbox WGS84 `[-61.2,-33.3,-60.7,-32.8]`. Es un área alrededor de Rosario, **no un lote agrícola confirmado**. Las tres fechas HLS candidatas con el filtro exploratorio son 13, 14 y 26 de noviembre de 2025. Una nube baja en toda la tesela no demuestra píxeles válidos dentro de un lote. [H1, experimentos E1–E6]

La recomendación HLS se basa en armonización y encaje con la sugerencia local, no en una superioridad agronómica demostrada ni en ausencia de Sentinel-2 para Argentina. Los datos de noviembre de 2025 sirven para una eventual reproducción histórica identificada como tal, no como estado actual de noviembre de 2026.

## 4. NASA POWER: características verificadas

### Variables, cobertura y escala

La comunidad `AG` permite solicitar parámetros meteorológicos en formatos preparados para análisis, incluido JSON. Las variables ensayadas fueron:

| Alias | Variable | Unidad devuelta |
|---|---|---|
| `T2M` | Temperatura a 2 m | °C (`C` en API) |
| `RH2M` | Humedad relativa a 2 m | % |
| `WS2M` | Velocidad del viento a 2 m | m/s |
| `PRECTOTCORR` | Precipitación corregida | mm/day |

Fuente meteorológica principal: **MERRA-2**, con continuación reciente **GEOS-IT**, modelos de asimilación/reanálisis; no mediciones de una estación colocada en las coordenadas pedidas. Resolución nativa meteorológica: **0,5° de latitud × 0,625° de longitud**. A 33° S equivale aproximadamente a 56 × 58 km, cálculo geométrico orientativo, no detalle del lote. POWER describe sus valores como promedios de la celda. La respuesta GeoJSON conserva el punto solicitado; eso no aumenta su resolución espacial. [P1, P2, P3]

Los servicios permiten series horarias, diarias, mensuales y climatológicas según parámetro. La consulta diaria probada entrega promedios/valores diarios y no describe condiciones instantáneas. El archivo diario meteorológico comienza en 1981 y llega a datos recientes; la documentación informa alrededor de dos días de latencia GEOS-IT y la FAQ meteorológica general 2–3 días. No es un pronóstico. La prueba reciente de abajo registra disponibilidad puntual, no un SLA. [P1–P4]

El valor predeterminado diario es **LST, tiempo solar local**, distinto de la hora civil argentina UTC−3. Para cruzar series con misiones debe conservarse explícitamente el estándar temporal. La segunda prueba pidió UTC. [P1, P5]

### Prueba A: histórico, sin credenciales

Punto WGS84: longitud `-60.95`, latitud `-33.05`, dentro del área regional de interés, sin afirmar que sea un lote del equipo. Intervalo 1–7 de noviembre de 2025.

Consulta exacta ejecutada:

<https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,WS2M,PRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20251101&end=20251107&format=JSON>

Resultado: respuesta JSON válida, `POWER Daily API`, versión `v2.10.3`, fuentes `MERRA2, POWER`, `time_standard=LST`, fill `-999.0`, `messages=[]`. Las cuatro variables devolvieron los siete días sin fill. La lectura mediante webfetch no expuso un timestamp HTTP; no se le atribuye uno inventado. [P7]

| Fecha LST | T2M °C | RH2M % | WS2M m/s | PRECTOTCORR mm/day |
|---|---:|---:|---:|---:|
| 2025-11-01 | 21.83 | 59.86 | 2.15 | 0.00 |
| 2025-11-02 | 22.83 | 61.72 | 1.15 | 0.00 |
| 2025-11-03 | 24.24 | 59.03 | 2.71 | 1.31 |
| 2025-11-04 | 20.84 | 74.94 | 3.45 | 20.72 |
| 2025-11-05 | 17.70 | 62.99 | 3.25 | 0.27 |
| 2025-11-06 | 16.54 | 55.99 | 3.65 | 0.00 |
| 2025-11-07 | 14.12 | 77.30 | 2.77 | 16.17 |

### Prueba B: disponibilidad reciente y valores faltantes

Mismo punto, intervalo 10–14 de noviembre de 2026, solicitado en UTC:

<https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M%2CRH2M%2CWS2M%2CPRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20261110&end=20261114&format=JSON&time-standard=UTC>

Resultado con requests: **HTTP 200**, `Content-Type: application/json`, `Date: Sun, 15 Nov 2026 02:22:08 GMT`. API `v2.10.3`, fuentes `GEOSIT, POWER`, `time_standard=UTC`, fill `-999.0`, `messages=[]`. [P8]

| Fecha UTC | T2M °C | RH2M % | WS2M m/s | PRECTOTCORR mm/day |
|---|---:|---:|---:|---:|
| 2026-11-10 | 21.09 | 53.37 | 2.89 | 0.60 |
| 2026-11-11 | 24.07 | 61.94 | 0.94 | 0.60 |
| 2026-11-12 | 26.71 | 60.13 | 2.34 | 0.00 |
| 2026-11-13 | 27.33 | 60.44 | 3.40 | 0.99 |
| 2026-11-14 | faltante | faltante | faltante | faltante |

Los cuatro faltantes son literalmente `-999.0`, **no ceros ni clima extremo**. HTTP 200 y `messages=[]` no garantizan días completos. En esta respuesta hay datos hasta el 13/11, pero no se concluye que todos los parámetros/ubicaciones tengan esa frescura. Los datos recientes pueden reemplazarse al incorporarse MERRA-2; conservar respuesta, fecha de consulta y procedencia si se comparan resultados posteriormente. [P2, P8]

### Acceso, costos, uso y citas

- Las dos consultas funcionaron sin API key ni cuenta. No se identificó un cargo en las rutas ensayadas; no se presupone disponibilidad ilimitada ni se contrató infraestructura.
- El endpoint diario permite hasta veinte parámetros en una consulta de punto; una consulta regional se limita a un parámetro. Se documenta HTTP 429 por exceso de solicitudes y advertencia contra consultar repetidamente una misma celda. Usar caché y reutilizar datos regionales si varios lotes comparten la fuente, sin inventar precisión adicional. [P1, P6]
- Citar POWER, nombre de servicio, versión y fecha. La guía pide reconocer NASA Langley Research Center y el proyecto POWER. Para estas pruebas corresponde **Daily v2.10.3**, no copiar “Hourly” del ejemplo de la guía. No se identificó en estas páginas una licencia adicional nominada para el endpoint; no se asigna una licencia inventada. La política general y las condiciones de terceros se detallan en el informe HLS. [P9, H1, §4]
- La documentación actual ofrece otras fuentes mediante aliases distintos. Esta investigación se limita a los cuatro aliases ensayados: `PRECTOTCORR` aquí no se presenta como IMERG y no se añadieron SMAP/IMERG al alcance por aparecer en una página de POWER. [P2]

## 5. Qué utilidad quedó demostrada y cuál sigue siendo hipótesis

| Afirmación | Estado |
|---|---|
| Existen escenas HLS/Sentinel-2 históricas para el área | Comprobado mediante catálogos |
| Es posible obtener series POWER para el punto regional | Comprobado con valores reales |
| Ya existe un mapa NDVI operativo de un lote Agrover | No: faltan autenticación, ráster, QA y polígono |
| Una anomalía de vigor demuestra una plaga | No: señal inespecífica |
| Un sector sin anomalía no necesita inspección | No respaldado: mantener muestreo base |
| POWER predice la plaga elegida | No: no hay plaga ni modelo agronómico seleccionados |
| POWER decide viento seguro de aplicación o transitabilidad | No: escala/latencia no equivalen a verificación local actual |
| NASA/Sentinel permiten navegar entre surcos | No: resolución y desfase no sirven para esa función |
| Agrover ahorra horas o reduce insumos en un porcentaje concreto | Hipótesis: requiere línea de base y piloto |

La vegetación temprana puede compartir píxel con suelo descubierto; ni 30 m ni 10 m aseguran detectar síntomas pequeños. Antes de usar anomalías como prioridad hay que comprobar que la señal existe en el estadio y tamaño de foco relevantes. [H1, §2]

## 6. Siguiente evidencia mínima y condiciones que cambiarían la decisión

1. **Encaje del desafío:** resolver con el equipo si preservar monitoreo de plagas y consultar su inscripción con la organización, o perseguir el objetivo de rotaciones. La descripción oficial ya está verificada: no pedir al usuario que la investigue otra vez.
2. **Caso agronómico:** elegir cultivo, hallazgo observable, ventana de decisión y circulación del rover. Las cámaras laterales y 360° siguen abiertas; NASA no decide esa elección.
3. **Recorte satelital auténtico:** con Earthdata Login y un polígono de demostración identificado, obtener rojo/NIR/QA en dos o más fechas, registrar fracción válida, procesar y revisar si la variación es interpretable. No solicitar contraseñas en el chat.
4. **Criterio para cambiar HLS por Sentinel-2:** evidencia de que 30 m diluye sectores relevantes y 10 m conserva señal útil, con imágenes válidas y procesamiento viable. No basta con preferir una cifra menor.
5. **Criterio para quitar prioridades satelitales:** ausencia de imágenes útiles en la ventana, poca vegetación, señal no interpretable o falta de relación con el objetivo temprano. Mantener muestreo base y contexto transparente; no reemplazar datos ausentes por un mapa inventado sin etiquetar.
6. **Criterio para mantener POWER:** una decisión o explicación del usuario mejora con ese contexto regional. Si sólo adorna el tablero, posponer su integración. Un modelo por temperatura/humedad requiere respaldo y validación específica antes de rotular “riesgo de plaga”.
7. **Piloto posterior:** comparar ruta base frente a ruta base más prioridades, con presupuesto de muestreo y confirmación agronómica comparables; medir hallazgos confirmados, omisiones y tiempo humano total. Separar tiempo de misión, horas humanas y calidad; no convertir una simulación en eficacia de campo.

Estos pasos son recomendaciones para decidir y validar, no una implementación autorizada ni decisiones aceptadas. La investigación técnica solicitada está terminada; extracción de píxeles y validación agronómica son etapas posteriores delimitadas.

## Fuentes primarias y evidencia

- **F1.** Descripción, Objectives y Resources oficiales de Field Shift: <https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/>. GET y extracción de datos embebidos probados; método y fecha documentados arriba.
- **F2.** Organizador local: <https://www.nasaspaceappschallenge.com/#agro>.
- **F3.** Documento local: <https://www.nasaspaceappschallenge.com/docs/desafios-agtech-rosario-2026.pdf>, texto y páginas facilitados por el usuario, coincidentes con el extracto del investigador HLS.
- **H1.** [Investigación HLS/Sentinel-2 con fuentes NASA/Copernicus, consultas CMR/CDSE y pruebas de acceso](hls-sentinel2.md).
- **P1.** Daily API, parámetros máximos, formatos y LST: <https://power.larc.nasa.gov/docs/services/api/temporal/daily/>.
- **P2.** Fuentes meteorológicas, grilla nativa, GEOS-IT/MERRA-2, latencia y viento regional: <https://power.larc.nasa.gov/docs/methodology/data/sources_meteorology/>.
- **P3.** Metodología y versiones de procesamiento: <https://power.larc.nasa.gov/docs/methodology/>.
- **P4.** Resolución, calidad y latencia: <https://power.larc.nasa.gov/docs/faqs/data/>.
- **P5.** Estándares temporales: <https://power.larc.nasa.gov/docs/faqs/other/>; variables por altura: <https://power.larc.nasa.gov/docs/faqs/meteorology/>.
- **P6.** API y códigos 200/422/429: <https://power.larc.nasa.gov/docs/services/api/>.
- **P7.** Consulta histórica ejecutada: <https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,WS2M,PRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20251101&end=20251107&format=JSON>.
- **P8.** Consulta reciente ejecutada: <https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M%2CRH2M%2CWS2M%2CPRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20261110&end=20261114&format=JSON&time-standard=UTC>.
- **P9.** Referencias y atribución POWER: <https://power.larc.nasa.gov/docs/referencing/>.

[F1]: https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/
[F2]: https://www.nasaspaceappschallenge.com/#agro
[F3]: https://www.nasaspaceappschallenge.com/docs/desafios-agtech-rosario-2026.pdf
[H1]: hls-sentinel2.md
[P1]: https://power.larc.nasa.gov/docs/services/api/temporal/daily/
[P2]: https://power.larc.nasa.gov/docs/methodology/data/sources_meteorology/
[P3]: https://power.larc.nasa.gov/docs/methodology/
[P4]: https://power.larc.nasa.gov/docs/faqs/data/
[P5]: https://power.larc.nasa.gov/docs/faqs/other/
[P6]: https://power.larc.nasa.gov/docs/services/api/
[P7]: https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,WS2M,PRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20251101&end=20251107&format=JSON
[P8]: https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M%2CRH2M%2CWS2M%2CPRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20261110&end=20261114&format=JSON&time-standard=UTC
[P9]: https://power.larc.nasa.gov/docs/referencing/
