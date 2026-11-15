# Arquitectura Cloudflare y subdominios para la demo de Agrover

**Fecha de consulta y corte documental: 2026-11-15 UTC.**  
**Estado: investigación y recomendaciones; ninguna decisión de este documento constituye un ADR aceptado.**  
**Alcance: arquitectura documental, sin implementación, instalaciones, aprovisionamiento, despliegues ni cambios de DNS.**

**Decisión posterior:** el usuario aceptó la arquitectura descrita en [ADR-0010](../adr/0010-cloudflare-monorepo-capa-agentica-interna.md), que registra el acuerdo vigente. Este informe conserva su función de evidencia y comparación técnica.

## 1. Recomendación ejecutiva

Para esta demo recomiendo **Workers + Workers Static Assets, una D1 canónica y un Durable Object por ejecución de misión**. Incorporar **R2 cuando haya archivos de evidencia propios o un video que convenga servir fuera del build**. Mantener **RoVertito como paquete privado de código de servidor dentro de la API**, sin `agent.agrover.lat` inicialmente.

La distribución inicial más legible sería:

| Dirección propuesta | Responsabilidad | Unidad recomendada |
| --- | --- | --- |
| `agrover.lat` | Landing, explicación y pitch; video/modelo 3D independiente de la simulación | Worker de landing con Static Assets |
| `dash.agrover.lat` | Dashboard y canal WhatsApp simulado; ambos clientes del mismo backend | Worker de dashboard con Static Assets; SPA Vite + TanStack Router + Query |
| `api.agrover.lat` | API de lecturas, historial, conversaciones, consultas IA y acceso al canal de datos en vivo | Un Worker de API que también exporta la clase DO |
| `agent.agrover.lat` | Sin necesidad funcional inicial | No incorporarlo por ahora |
| WhatsApp simulado | Vista/canal de la demo dentro del dashboard | Sin dominio, Worker ni integración WhatsApp propios |

Son **tres unidades recomendadas de publicación, no tres microservicios obligatorios**, y la clase DO puede pertenecer al Worker de API: no requiere un cuarto Worker. Workers admite aplicaciones estáticas, SPA y full-stack; la documentación también presenta la integración del DO como más simple en Workers que en Pages. No hay una necesidad de crear proyectos Pages nuevos para este alcance.[^assets][^pages][^do-ws]

```text
Visitante ───────────────────> agrover.lat: landing + pitch visual

Dashboard / WhatsApp simulado
        ├── HTTPS: consultas, comandos y conversaciones ──> API Worker
        ├── WSS: novedades de una ejecución ──────────────> API -> DO(runId)
        └── SSE sobre HTTP: respuesta de RoVertito <────── API

API Worker
        ├── D1: registros e historial canónicos; conversaciones
        ├── DO(runId): coordinación, alarma y fanout de esa ejecución
        │       └── D1: confirma muestras/eventos y progreso antes de publicarlos
        ├── paquete privado rovertito -> TanStack AI -> OpenAI real
        ├── fetch -> NASA POWER: contexto real, identificado como externo
        └── R2 opcional: fotos/archivos y, si corresponde, video del pitch
```

El diagrama representa una propuesta, no infraestructura existente ni conexiones comprobadas en una cuenta. **El estado que ven el dashboard, RoVertito y el WhatsApp simulado procede del backend común**, no de tres simuladores locales.

## 2. Contexto que determina la arquitectura

Se toman como requisitos de esta investigación:

- Demo sin hardware: una simulación temporal, coherente y reiniciable de GPS, batería, sensores, contingencias y hallazgos del T.A.T.U.
- Historial de ejecuciones y conversaciones persistente; reiniciar crea otra ejecución y no mezcla registros anteriores.
- OpenAI se consulta realmente mediante TanStack AI, pero recibe entradas sintéticas identificadas como tales. La IA interviene en consultas y eventos seleccionados, no en cada actualización visual.
- Evidencia mediante fotos; no hay cámara en vivo, streaming de un rover ni videollamada. El video/modelo 3D del pitch es otra experiencia.
- NASA POWER aporta contexto real externo; HLS queda para una etapa posterior.

La terminología sigue `GLOSSARY.md`: Agrover es el servicio, T.A.T.U. el rover y RoVertito el asistente; un hallazgo no equivale a diagnóstico confirmado. Estas son premisas del producto, no capacidades verificadas de hardware ni resultados agronómicos.

El requisito de backend común e historial también está recogido en `docs/adr/0008-estado-canonico-dashboard-persistencia-ia-por-eventos.md`; aquí se investiga su posible realización técnica. La elección de motores y topología sigue siendo una recomendación. La retención del historial requiere una política posterior: persistir no significa conservar indefinidamente.

## 3. Qué hace cada producto y qué hace falta realmente

| Componente | Función propuesta | Evaluación para la demo |
| --- | --- | --- |
| Workers | HTTP, autorización de ejecución/conversación, adaptadores externos y llamadas a OpenAI | Base del backend |
| Workers Static Assets | HTML/CSS/JS, imágenes curadas y otros archivos del build | Base del frontend; no obliga a SSR |
| D1 | SQL para ejecuciones, lecturas, hallazgos, eventos, conversaciones y metadatos | Base persistente canónica |
| Durable Objects | Una instancia lógica por ejecución; coordina cambios y conexiones WS; despierta con alarmas | Justificado por simulación compartida y fanout; no por usar IA |
| R2 | Objetos binarios por clave; acceso desde Worker mediante binding | Condicional: evidencia propia, archivos grandes o video |
| RealtimeKit / Realtime SFU / TURN | Comunicación WebRTC y media; SFU también ofrece DataChannels | No justificados por esta demo |
| TanStack AI + adaptador OpenAI | Orquestación de consultas y herramientas del servidor | Biblioteca de aplicación, no producto de alojamiento |
| Cloudflare Agents SDK | Runtime/capacidades para agentes sobre DO, estado, WebSockets y scheduling | Disponible, pero no es una dependencia necesaria para este alcance |

Los bindings de D1, DO y R2 conectan el código del Worker con recursos; no requieren inventar dominios públicos para cada recurso. El Agents SDK añadiría otro modelo de ciclo de vida y persistencia que habría que integrar deliberadamente con D1; la existencia de un asistente llamado RoVertito no obliga a adoptarlo.[^d1-api][^do-storage][^r2][^agents][^ai-overview]

No aparece un requisito que justifique sumar Queues, Workflows, KV, Vectorize, AI Search o Workers AI a esta combinación. El proveedor solicitado es OpenAI y las consultas iniciales se pueden resolver con herramientas sobre registros estructurados. Esta es una recomendación de alcance, no una afirmación de que esos productos nunca sean útiles.

### Realtime de datos no equivale al producto Cloudflare Realtime

**Recomendación: WS del DO para novedades de misión; HTTP para comandos; SSE para streaming de texto IA.** Son transportes de aplicación, no una compra implícita de infraestructura audiovisual.

La documentación actual agrupa bajo Cloudflare Realtime a RealtimeKit, Realtime SFU y TURN. No sería correcto afirmar que sólo transportan audio/video: la SFU también tiene DataChannels y adaptadores de media sobre WebSocket. Sin embargo, usar WebRTC para pequeños eventos JSON de esta demo agregaría sesiones, señalización y permisos que el canal Worker/DO ya resuelve sin SFU.[^realtime][^do-ws][^ai-openai]

Si únicamente se necesitasen actualizaciones unidireccionales, SSE también es viable sobre las APIs de streaming de Workers. Para varios espectadores y coordinación por ejecución, WS con la Hibernation API es la recomendación inicial. SSE no hereda la hibernación de WebSockets: mantener una respuesta/solicitud activa altera el ciclo de vida del DO.[^limits][^do-lifecycle]

## 4. D1 y DO: responsabilidades sin doble fuente de verdad

### 4.1 Reparto de persistencia recomendado

| Dato | Ubicación propuesta | Regla de autoridad |
| --- | --- | --- |
| Ejecución: identificador, escenario/versión, semilla, estado, inicio, pausas, velocidad y cursor confirmado | D1 | Canónico; permite reconstruir el progreso reconocido |
| Muestras GPS, batería y sensores admitidas al historial | D1 | Canónicas, con secuencia y tiempo de simulación |
| Contingencias, hallazgos y eventos de misión | D1 | Canónicos; distinguibles de una interpretación IA |
| Conversaciones, mensajes, resultados de herramientas y estado de una respuesta IA | D1 | Canónicos; compartidos por los canales autorizados |
| Contexto POWER utilizado y referencias a evidencia | D1 | Procedencia, parámetros, tiempos, unidades y referencia/snapshot necesario para explicar una respuesta |
| Fotos/archivos | R2, si se incorpora | R2 conserva bytes; D1 conserva identidad, metadatos y vínculos |
| Próxima alarma y mínimo metadato operativo de recuperación | Storage SQLite del DO | Estado operativo del coordinador, no historial alternativo |
| Última secuencia conocida por el coordinador | DO, sólo como pista/checkpoint | Se reconcilia con D1; nunca permite saltarse datos no confirmados allí |
| Conexiones, buffers y caché del último snapshot | Memoria del DO; attachments de WS cuando corresponda | Efímeros/reconstruibles; no autoridad sobre registros |
| Estado de presentación, filtros y caché Query | Navegador | Proyección del backend |

**D1 canónica no significa que el DO carezca de almacenamiento duradero.** Su SQLite privado puede persistir una alarma/checkpoint operativo para recuperarse. Lo que se evita es tener dos historiales completos, dos estados de misión editables independientemente o conversaciones guardadas sólo dentro del DO. El storage de un DO es transaccional y fuertemente consistente para esa instancia; no es la base D1 ni una tabla SQL global compartida.[^do-storage]

Recomiendo que el cursor de avance, la semilla y los controles de misión también sean canónicos en D1. Así, si el DO pierde memoria o su checkpoint está atrasado, puede reconstruir una ejecución desde registros reconocidos. El estado no confirmado sólo puede presentarse como transitorio, nunca como una lectura histórica ya guardada.

### 4.2 De dónde salen los eventos

El **simulador del backend**, ejecutado bajo coordinación del DO de esa ejecución, produce las lecturas/eventos sintéticos. D1 los registra; **D1 no es aquí un broker de eventos ni se presupone un CDC que notifique automáticamente al dashboard**. Los comandos llegan por la API; el navegador no genera una cronología canónica paralela.

Flujo recomendado para cada avance persistible:

1. Identificar ejecución, escenario/versionado y tramo temporal pendiente desde el cursor D1.
2. Calcular muestras/eventos con identidad estable, por ejemplo la combinación de ejecución, secuencia y tipo. La semilla y la versión hacen reproducible el cálculo.
3. Confirmar en D1 el conjunto de registros y el progreso asociado en una operación atómica apropiada. `batch()` ejecuta sentencias preparadas como transacción y revierte el conjunto si falla una sentencia.[^d1-api]
4. Después de confirmar, publicar la novedad por WS y actualizar la caché derivada del DO. Si la persistencia falla, no emitir una confirmación de registro guardado.
5. Ante una repetición, aplicar idempotencia con restricciones/identidades estables. Ante desconexión, recuperar desde D1 por cursor o solicitar un snapshot.

Esto no exige adoptar event sourcing completo: tablas de registros más un cursor/eventos consultables bastan. La secuencia de misión es distinta de un bookmark de D1 y de los identificadores de chunks del streaming IA.

Recomiendo persistir cada muestra publicada como lectura del backend antes del fanout; la interpolación puramente visual no genera registros por fotograma. Ante atraso del reloj, recuperar las muestras programadas en bloques, sin borrar silenciosamente hallazgos o lecturas que debían formar parte del historial. La frecuencia de muestreo persistido se define por separado de la frecuencia de animación.

**Límite importante:** una transacción de storage del DO no incluye una llamada a D1, y una transacción D1 no incluye el envío WS, R2 u OpenAI. No hay que prometer atomicidad distribuida. Si D1 confirma y el proceso cae antes del fanout, el dato existe y el cliente lo recupera por historial; si falla el envío, eso no invalida el registro.[^do-storage][^d1-api][^do-lifecycle]

Un DO tiene una instancia activa por identidad, pero eso no convierte todo método asíncrono en una transacción: las operaciones pueden intercalarse al esperar I/O externo. La implementación futura deberá serializar explícitamente las mutaciones de misión alrededor de D1 y respaldarlas con restricciones/comprobaciones de versión. Las garantías de los gates del storage local no deben trasladarse automáticamente a D1 ni a OpenAI.[^do-memory][^do-storage]

### 4.3 Consistencia de D1 que afecta al dashboard y a la IA

La documentación distingue estos casos:[^d1-replication][^d1-api]

- Sin read replication, las consultas se ejecutan en la instancia primaria. Incluso si la replicación está habilitada, las consultas que no usan Sessions API continúan en la primaria.
- Las réplicas se actualizan asincrónicamente; no se puede dar por hecho que cualquier réplica contenga la última escritura.
- Sessions API ofrece **consistencia secuencial dentro de la sesión**, no una garantía de que todo consumidor independiente vea instantáneamente el mismo estado.
- `first-primary` dirige la primera consulta de una sesión a la primaria; consultas posteriores pueden usar réplicas respetando la sesión. Un bookmark permite iniciar otra sesión desde un estado al menos tan reciente como ese punto.

**Recomendación inicial:** consultar la primaria mediante el binding ordinario para los recorridos que requieren datos recientes; no introducir replicación de lecturas por anticipación. Devolver el registro y la secuencia confirmados junto a la respuesta del comando. Si posteriormente se usan Sessions, propagar bookmarks para las lecturas que deban seguir una escritura o una notificación, o iniciar con `first-primary` según el caso. No asumir que invalidar TanStack Query soluciona por sí solo la consistencia de una réplica.

Para RoVertito, construir un contexto delimitado por ejecución y secuencia/tiempo de corte. Si una respuesta exige un snapshot coherente de varias consultas, obtenerlo con una estrategia transaccional adecuada; una sesión secuencial no implica automáticamente un snapshot inmutable. Guardar esa referencia de corte ayuda a explicar por qué una respuesta y la pantalla actual pueden corresponder a momentos diferentes.

D1 es SQLite administrado, con un límite documentado de **10 GB por base en Workers Paid y 500 MB en Free**; cada instancia procesa consultas de una en una. La cantidad de DO de simulación no elimina el cuello de botella de una única D1. Para esta demo recomiendo índices por ejecución/secuencia y consultas paginadas; la suficiencia real depende del volumen y necesita medición, no una promesa de capacidad.[^d1-limits]

### 4.4 Drizzle: adaptador D1 y dialecto SQLite

La integración documentada usa **`drizzle-orm/d1` sobre el binding `D1Database`**, con esquemas del dialecto SQLite, como `drizzle-orm/sqlite-core`. No corresponde un driver PostgreSQL, `pg-core`, una URL PostgreSQL ni Hyperdrive para acceder a esta D1.[^drizzle]

Drizzle facilita esquemas/consultas; no cambia las garantías de D1. No se debe asumir que una API genérica de transacciones o Sessions de otro driver se traslada sin diferencias: confirmar la superficie de la versión que se elija y usar la API D1 nativa cuando haga falta. La documentación de Drizzle consultada incluye ejemplos de configuración antiguos y referencias a versiones RC; para compatibilidad Workers prevalece la documentación actual de Cloudflare, no copiar literalmente esas fechas/flags.[^drizzle][^node-compat]

## 5. Simulación temporal, alarmas e hibernación

### Garantías y restricciones verificadas

| Aspecto | Qué documenta Cloudflare | Consecuencia recomendada |
| --- | --- | --- |
| Alarmas por DO | Una alarma programada a la vez; otro `setAlarm()` la reemplaza | Programar el próximo vencimiento; guardar el calendario necesario como datos |
| Entrega | Ejecución al menos una vez; ante excepción no capturada, hasta seis reintentos con backoff exponencial desde 2 s | Handler idempotente; no prometer exactly-once |
| Precisión | Granularidad de milisegundos; normalmente cerca del momento indicado, con demoras documentadas de hasta un minuto por mantenimiento/failover | No prometer tick exacto ni latencia constante; tampoco convertir esa descripción en SLA absoluto |
| Hibernación WS | Clientes pueden permanecer conectados mientras el objeto sale de memoria | Rehidratar estado; no confundir conexión viva con memoria viva |
| Memoria | Se descarta al hibernar; el constructor se ejecuta nuevamente al despertar | Persistir progreso importante antes de depender de él |
| Timers JS | Callbacks pendientes de `setInterval`/`setTimeout` impiden hibernación; no constituyen programación persistida | No usarlos como reloj duradero de misión |
| Reinicios | Hay cierres por runtime, decisiones de alojamiento y actualizaciones; no hay shutdown hook garantizado | Recuperación incremental y reconexión con cursor |

Fuentes de la tabla: Alarms, storage SQLite, ciclo de vida y WebSockets de DO.[^alarms][^do-storage][^do-lifecycle][^do-ws]

**Propuesta de reloj:** derivar el tiempo simulado de inicio, pausas, velocidad y cursor confirmados; usar la alarma como oportunidad de avanzar, no como prueba de que transcurrió exactamente un tick. Ante un despertar tardío, procesar el atraso en bloques acotados y reprogramar. La UI puede interpolar movimiento entre snapshots, distinguiendo esa animación de una muestra efectivamente persistida.

Una cadencia de demo, por ejemplo una actualización aproximada cada pocos segundos, sería una decisión de UX a medir. No es una garantía de Cloudflare. Si hay eventos frecuentes el DO estará activo: usar la Hibernation API no significa que hiberne durante trabajo continuo. La documentación actual también detalla que I/O/timers pendientes pueden retener el objeto en memoria por ventanas limitadas; eso no vuelve duraderos los callbacks de JavaScript.[^do-lifecycle]

Para WebSockets, la recomendación oficial es la Hibernation API (`acceptWebSocket` del estado DO). Los attachments permiten recuperar metadatos de la conexión después de hibernar, pero se pierden al cerrarse ésta; no sustituyen D1 ni storage para el historial. Hibernación sólo aplica al DO como servidor WS, no a WebSockets salientes.[^do-ws]

### Reinicio y fallos: comportamiento propuesto

- **Reiniciar una simulación:** crear un `runId` nuevo y conservar la ejecución anterior. Detener la anterior y su alarma; cada callback verifica el estado D1 antes de producir datos. Cancelar una alarma no cancela un handler que ya está corriendo.[^do-storage]
- **Reactivar un DO:** reconstruir desde D1; tratar el checkpoint local como pista. No sobreescribir una alarma existente ciegamente desde el constructor.[^alarms]
- **Armar la primera alarma:** exigir confirmación de la llamada al coordinador antes de presentar la ejecución como correctamente iniciada. D1 y `setAlarm()` no se confirman en una sola transacción distribuida. Si se interrumpe ese arranque, la próxima consulta/comando debe poder reconciliarlo y mostrar/reintentar el armado.
- **Límite de autonomía:** si se agotan los reintentos y no se programa otra alarma, no hay un scheduler adicional que vaya a repararlo mágicamente. Puede requerirse una nueva petición/comando de recuperación. Esta demo reiniciable debe admitirlo explícitamente; no necesita incorporar otro producto para simular una garantía inexistente.[^alarms]
- **WS interrumpido:** reconectar, descartar duplicados por secuencia y recuperar huecos desde D1. La hibernación conserva conexiones en condiciones documentadas; no elimina desconexiones por fallos o ciertos tipos de actualización de código.[^do-ws]

## 6. RoVertito: ejecución real de IA, código privado y datos compartidos

### Modelo de ejecución recomendado

1. El dashboard o el WhatsApp simulado envía una consulta a la API con la ejecución/conversación correspondiente.
2. La API valida su alcance, registra el mensaje en D1 y reconstruye el historial/contexto autorizado desde el backend.
3. `packages/rovertito`, importado únicamente en el servidor, utiliza **`@tanstack/ai` + `@tanstack/ai-openai`**. Las herramientas del servidor leen datos canónicos y contexto POWER cuando corresponda.
4. El Worker llama a OpenAI realmente y devuelve texto por HTTP/SSE. La UI puede usar `@tanstack/ai-react`/`ai-client`; no necesita el adaptador del proveedor ni la clave.
5. La API persiste respuesta, partes relevantes de herramientas, referencia de contexto y estado de generación. Los dos canales consultan esa historia común.

TanStack documenta un core independiente del framework, herramientas `.server()`/`.client()` y respuestas SSE. Start es un host posible, no un requisito para ejecutar TanStack AI. El adaptador OpenAI admite una clave explícita mediante su factoría, útil para recibir el secret del entorno Workers sin depender de una lectura implícita de `process.env`.[^ai-overview][^ai-tools][^ai-openai]

El código fuente primario consultado confirma que `@tanstack/ai-openai` depende del SDK oficial `openai` y que su adaptador de texto delega en una base que llama a **Responses API**. No conviene confundir el nombre de la factoría de chat con una garantía de que usa Chat Completions: verificar la ruta concreta elegida y sus opciones, herramientas y formatos. Este hallazgo respalda la cadena SDK/HTTP, pero no sustituye probarla en `workerd` con versiones fijadas.[^ai-source]

**Secret propuesto:** `OPENAI_API_KEY` como secret binding del Worker que ejecuta la inferencia. `env` es la vía explícita documentada. No incluir la clave en variables públicas de Vite ni en contratos para navegador. Marcar un paquete como privado evita su publicación accidental en el registro, pero **no impide que un import lo incluya en el bundle cliente**: hacen falta límites de imports/exports server-only y comprobar el bundle en la implementación futura.[^secrets][^turbo][^openai-sdk]

Las herramientas recomendadas son consultas acotadas, como estado de ejecución, últimos hallazgos, evidencia e historial. La generación de telemetría continúa siendo determinista/sintética del backend; el modelo no es el reloj ni la fuente de coordenadas. Una salida IA se registra como interpretación con procedencia, no sobrescribe retroactivamente la medición que la motivó.

Para eventos relevantes seleccionados, registrar primero el evento y su identidad y disparar el análisis desde el backend; el trabajo IA se vincula a esa identidad y puede quedar pendiente/fallido. Si se procesa mediante una invocación/alarma del coordinador, hacerlo en unidades acotadas sin mantener bloqueada la sección crítica de avance durante la espera de OpenAI, y con deduplicación del resultado. El avance de misión y los pendientes IA compartirían el único calendario/alarma del DO, no una segunda alarma simultánea. Una consulta posterior puede recuperar o reintentar un análisis interrumpido. No invocar el modelo en cada lectura GPS/batería ni prometer que toda generación completará aunque se cierre la pestaña.

### Persistencia de conversaciones no equivale a stream durable

TanStack ofrece `@tanstack/ai-persistence`, middleware y contratos para adaptadores. Su ejemplo `memoryPersistence()` es memoria de proceso, y los ejemplos de recuperación de stream también exigen un log compartido para operación entre procesos. **Eso no instala ni aporta automáticamente una persistencia D1**.[^ai-persistence]

Recomiendo guardar en D1 el transcript y estado de solicitudes IA, mediante repositorios propios o un adaptador compatible si se adopta ese paquete. No basta `localStorage`, memoria del Worker o el estado de `useChat`. Si se necesita continuar exactamente un stream después de desconexión, hay que diseñar y verificar su ejecución/log recuperables; no es consecuencia automática de tener conversaciones guardadas.

Workers permite streaming mientras la conexión siga activa, sujeto a límites y reinicios. `waitUntil()` sólo extiende trabajo hasta 30 segundos tras respuesta/desconexión y no garantiza completitud. Para la demo es razonable conservar la pregunta y marcar/reconciliar una generación interrumpida, permitiendo reintento explícito, en lugar de agregar una plataforma de jobs sólo por el chat.[^limits][^services]

Compartir backend no obliga a mezclar conversaciones distintas: asociar cada thread a su ejecución/ámbito, conservar su canal de origen y reutilizar los mismos repositorios/herramientas. Si se quiere que dashboard y WhatsApp simulado muestren el mismo hilo, ambos deben usar la misma identidad de conversación autorizada.

### Compatibilidad Workers: qué está verificado y qué no

| Capa | Evidencia documental | Límite de la conclusión |
| --- | --- | --- |
| Core TanStack AI | Documentado para runtimes JavaScript y hosts diversos | No certifica toda combinación de adaptador, versión y función |
| Adaptador TanStack OpenAI | Documenta llamadas del servidor, clave explícita y streaming SSE | Verificar versión concreta, API usada, herramientas e imágenes con el runtime elegido |
| SDK oficial `openai` | Enumera Cloudflare Workers entre sus runtimes soportados y permite personalizar `fetch` | Sus ejemplos Node con `fs`, transportes específicos o procesos no son automáticamente portables |
| Workers | APIs web más compatibilidad parcial/nativa/polyfills de Node | No es un servidor Node.js 24 completo |
| Node.js 24 local/CI | Figura como LTS; Vite documenta sus requisitos Node | Es toolchain local, no la versión del runtime desplegado |

Fuentes: TanStack, OpenAI, Node, Vite y Cloudflare.[^ai-overview][^ai-openai][^openai-sdk][^node-compat][^node-releases][^vite]

**Detalle actual verificado:** la documentación de Cloudflare indica que para `compatibility_date` **2026-08-04 o posterior** la compatibilidad Node asociada a `nodejs_compat` y v2 está habilitada por defecto y recomienda omitir esos flags en configuraciones nuevas. Para fechas desde 2024-09-23 hasta 2026-08-03 documenta la activación mediante `nodejs_compat`. No corresponde repetir sin matices la receta antigua de “siempre añadir el flag”. Algunos módulos sólo son stubs importables y fallan al invocarse; instalar Node 24 no los transforma en implementaciones completas dentro de Workers.[^node-compat]

El Cloudflare Vite plugin ejecuta el código Worker en `workerd` local y permite preview del resultado en ese runtime. Es el entorno pertinente para validar compatibilidad futura, además del build y los tipos. **Esta investigación verifica soporte documental; no ejecutó un smoke test del conjunto ni fijó versiones de paquetes**.[^vite-plugin]

La selección y disponibilidad del modelo concreto, incluida la verificación de “luna”, queda fuera de este documento para no duplicar la investigación del otro agente. No se deduce compatibilidad de una modalidad o API a partir del nombre de un modelo.

## 7. Dashboard: Vite SPA frente a TanStack Start

| Opción | Ventaja pertinente | Qué añade o exige | Recomendación |
| --- | --- | --- | --- |
| Vite + React + TanStack Router + Query | Navegación tipada y caché/sincronización de estado de servidor; apta para un dashboard interactivo | API HTTP independiente, configuración SPA/deep links y canal de actualizaciones | Opción inicial para `apps/dash` |
| TanStack Start sobre Vite | SSR, streaming, server functions y acceso server-side a bindings | Una capa full-stack, separación servidor/cliente e hidratación/SSR cuando se use | Elegir si aparecen necesidades concretas de SSR o BFF/server functions |

Router se integra con cachés como Query; Query administra estado remoto, no reemplaza la base de datos. Router también tiene soporte SSR: no es que una SPA lo imposibilite en abstracto, sino que Start ofrece una integración full-stack lista para ese modelo. Para este dashboard de demo no se identificó una necesidad SEO/SSR que justifique adoptarlo sólo por RoVertito.[^router][^query][^start-guide]

La guía oficial de Cloudflare para Start usa **`@cloudflare/vite-plugin`** con el entorno Vite `ssr`, el plugin de TanStack Start y el de React. Documenta `@tanstack/react-start/server-entry`, entrypoint personalizado para exportar DO y acceso server-side a bindings. Advierte que esa guía no soporta proyectos Start basados en Rsbuild. No hace falta sumar otro adaptador de despliegue encima: la guía indica retirar uno existente, por ejemplo Nitro, antes de integrar el plugin Cloudflare.[^start-guide]

El plugin oficial también soporta SPA, Workers independientes y aplicaciones multi-Worker; **su uso no obliga a Start**. La página consultada distingue v1 estable de v2 beta: conviene elegir una combinación publicada compatible, no asumir que todos los ejemplos de canales distintos son intercambiables.[^vite-plugin]

Con Static Assets, una SPA requiere fallback explícito a `index.html`. Si convive con endpoints, el routing debe enviar API/WS/SSE al código Worker antes del fallback; de lo contrario, un error API puede terminar devolviendo HTML. Si se protegen también archivos/shell, no asumir que un handler de autenticación se ejecuta antes de assets: por defecto los archivos coincidentes se sirven sin invocar el script.[^assets]

La landing puede ser estática/prerenderizada aunque el dashboard sea SPA. El video del pitch no exige SSR ni Start.

## 8. Monorepo Turborepo: módulos no equivalen a servicios

Estructura **propuesta**, no creada:

```text
apps/
  landing/       sitio público y pitch
  dash/          dashboard + WhatsApp simulado
  api/           Worker HTTP, clase DO y composición del backend
packages/
  domain/        conceptos, invariantes y cálculo puro de simulación
  contracts/     esquemas/DTO de API y eventos aptos para cliente/servidor
  data/          esquemas SQLite/Drizzle y repositorios D1, sólo servidor
  rovertito/     prompts, herramientas y composición TanStack AI/OpenAI, sólo servidor
```

Turborepo trabaja sobre workspaces del gestor de paquetes, scripts y dependencias entre paquetes; su documentación recomienda `apps/` y `packages/` y entrypoints explícitos mediante `exports`. **No obliga a convertir cada paquete en un Worker, asignarle un hostname ni publicarlo en npm**.[^turbo]

Reglas de dependencia recomendadas:

- `dash` y `landing` pueden consumir contratos públicos; `domain` sólo cuando sea código puro y seguro para cliente. Ninguno importa `data`, el proveedor OpenAI ni la composición servidor de `rovertito`.
- `api` compone `domain`, `contracts`, `data` y `rovertito`, e inyecta bindings/repositorios en las funciones que los necesitan.
- `rovertito` usa las mismas capacidades de consulta que la API; no define otra base de verdad. No hace falta que se llame a sí mismo por HTTP para compartir lógica dentro del mismo Worker.
- El simulador de WhatsApp vive como interfaz/adaptador de canal; no necesita otra aplicación desplegable mientras siga siendo simulado.

La complejidad de un monorepo se justifica por código y contratos compartidos. La cantidad de despliegues se decide por independencia operativa; la cantidad de dominios, por las superficies públicas. Son tres decisiones relacionadas, pero diferentes.

## 9. Dominios, Routes y Service Bindings

### 9.1 Custom Domain frente a Route

Para un Worker que es el origen de la aplicación, recomiendo **Workers Custom Domains**: un hostname exacto, como `api.agrover.lat`, dirige todos sus paths al Worker. Cloudflare documenta creación de DNS y certificados al asociarlo. Se requiere una zona activa de Cloudflare y control de ésta; no se puede crear sobre un hostname con CNAME existente sin resolver ese conflicto. Un Worker puede tener varios Custom Domains.[^custom-domains]

Una **Route** coincide con patrones de URL y suele colocarse frente a un origen ya definido en DNS; exige registro proxied. Puede resultar útil para middleware o reparto de paths, pero no es necesaria para inventar un origen externo en esta arquitectura serverless. No confundir un Custom Domain completo con un patrón como `api.agrover.lat/*`: la selección por path ocurre en el router del Worker o mediante Routes si se decide usarlas.[^routes][^custom-domains]

No se consultó el DNS actual, titularidad ni cuenta de `agrover.lat`; los hostnames aquí son propuestas. El apex no incluye automáticamente `www`, y los Custom Domains no usan coincidencia wildcard. Tampoco hay un dominio público obligatorio para D1, el namespace DO, el bucket R2 o el WhatsApp simulado.[^custom-domains][^d1-api][^r2]

### 9.2 Entre Workers: binding privado, fetch público y RPC

Los Service Bindings permiten invocar un Worker de la misma cuenta **sin pasar por una URL pública**, mediante:[^services][^services-http]

- **HTTP sobre binding:** `fetch` con `Request`/`Response`, útil para conservar semántica HTTP y propagar una respuesta/stream. La URL de un `Request` construido manualmente debe ser válida y absoluta, pero su hostname no decide el destino del binding ni exige provisionar ese dominio.
- **RPC:** métodos de un `WorkerEntrypoint`, útil para una interfaz interna tipada y acotada. No es “RPC del navegador” ni exige publicar esos métodos como endpoints HTTP.

Una SPA en el navegador no puede utilizar un Service Binding: llama a la API pública. Si se añade un handler/BFF en el Worker de dashboard o Start, ese código de servidor sí puede usarlo. Para la topología inicial, recomiendo llamada directa del navegador a `api.agrover.lat`, con política cross-origin explícita; si se prefiere mismo origen, `dash.agrover.lat/api/...` puede actuar como proxy por binding, asumiendo la configuración adicional de routing y streaming.

**Privacidad:** tener un binding no elimina otros accesos públicos del Worker destino. Para un servicio realmente interno se deben omitir dominios/routes públicos y deshabilitar o proteger las superficies `workers.dev` y URLs de versión/preview que correspondan. La documentación advierte expresamente que deshabilitar `workers.dev` no deshabilita por sí solo esas otras URLs.[^services][^workers-dev]

Un `fetch` global a otro Worker sobre **Custom Domain** puede funcionar incluso en la misma zona; hacia un Worker sólo en una **Route** de la misma zona no se debe asumir ese comportamiento y la documentación requiere Service Bindings. Por tanto, tampoco es correcto decir “toda comunicación Worker-a-Worker obliga a un dominio público” ni “cualquier fetch same-zone invoca otro Worker”.[^custom-domains]

La privacidad de transporte no sustituye la autorización del ámbito de datos. Si se separan Workers, propagar identidad/alcance verificado explícitamente; Cloudflare documenta que `ctx.access` no se propaga automáticamente por un Service Binding. Además, llamadas y streams siguen el ciclo de vida del request: un binding no vuelve durable el trabajo.[^services]

### 9.3 Variantes mínimas de publicación

| Variante propuesta | Hostnames/unidades | Coste de complejidad real |
| --- | --- | --- |
| **Recomendada: tres Workers** | Landing, dash y API; DO dentro de API | Separación clara de assets y backend; hay que manejar CORS/sesión cross-origin si el navegador llama a API |
| **Compacta: dos Workers** | Landing aparte; un Worker sirve dash y API en sus dos Custom Domains | Menos unidades, pero selección por hostname, acceso a assets y fallbacks deben ser explícitos; mismo ciclo de publicación de dash/API |
| **Mínimo absoluto: un Worker** | Los tres Custom Domains sobre una unidad; salidas estáticas organizadas por app y routing de host/path | Posible por múltiples dominios y assets, pero agrega composición de builds/router y acopla las tres publicaciones |
| **Mismo origen para la app** | Landing más dash con API bajo path; backend separado por binding o integrado | Simplifica interacción del navegador; `api.agrover.lat` puede quedar opcional como superficie pública |

Las variantes compactas son inferencias arquitectónicas sobre capacidades documentadas, no recetas de configuración verificadas. En particular, **añadir varios dominios no selecciona mágicamente distintos directorios de assets**: hay que diseñar ese routing y evitar servir el shell de dashboard en respuestas API. Si se usa selección por host en el script, el modo assets-first no puede saltarse esa selección; requiere routing Worker-first apropiado.[^assets][^custom-domains]

Compartir el dominio registrable no hace que `dash.agrover.lat` y `api.agrover.lat` sean el mismo origen. Para llamadas directas, definir CORS/credenciales y validación de origen de WS coherentes; CORS no es autenticación. Un alias `agent` añadiría otro origen si el navegador lo consume, aunque reutilice exactamente el mismo Worker. Cloudflare documenta el tratamiento de cabeceras y preflight en su ejemplo CORS; para esta API se recomienda permitir explícitamente el origen del dashboard, en lugar de copiar un proxy genérico abierto.[^cors]

## 10. ¿Tiene sentido `agent.agrover.lat`?

**Recomendación inicial: devolver RoVertito a la API como módulo de servidor.** Endpoints conceptuales bajo `api.agrover.lat` para consultas, historial y respuesta en streaming bastan. La UI de RoVertito sigue en `dash`; trasladar una vista al front no significa trasladar allí el proveedor o la clave.

| Variante | Qué aporta | Complejidad que realmente introduce |
| --- | --- | --- |
| Paquete `rovertito` dentro de API | Reutilización de herramientas/repositorios, un secret y un límite HTTP | Menor superficie operativa; recomendada |
| `agent.agrover.lat` como alias del mismo Worker | Nombre público o enlace diferenciado | DNS/TLS, routing/contrato y eventualmente otro origen; **no** aislamiento de ejecución, secretos ni despliegue |
| Worker RoVertito privado por Service Binding, sin dominio | Separación de despliegue, bindings y secret del proveedor | Otro artefacto, contratos internos, trazas/cancelación entre Workers y coordinación de versiones |
| Worker público separado en `agent.agrover.lat` | Superficie IA independiente para clientes externos reales | Lo anterior más autenticación pública, política cross-origin, límites y exposición de API propios |
| Frontend separado en `agent.agrover.lat` | Producto/interfaz independiente | Otro build/navegación/sesión; el backend proveedor sigue siendo necesario |

Un Worker separado se justifica cuando exista una causa concreta: consumidores independientes de RoVertito, equipo/cadencia de publicación diferente, necesidad de aislar bindings y credenciales, perfiles de recursos medidos muy distintos o contrato público de agente que deba evolucionar por separado. **El dominio público sólo se justifica si alguien necesita acceder a esa superficie pública**; una separación interna puede permanecer sin hostname.[^services][^custom-domains]

Si se separa, recomiendo que la API siga siendo dueña de los repositorios y que el Worker IA reciba contexto autorizado o consulte capacidades internas por binding, evitando dos implementaciones de persistencia. Para evitar ciclos, elegir una dirección clara: API arma contexto y llama a IA, o un servicio de datos interno sirve a ambos; no introducir ambas topologías simultáneamente por anticipación.

No atribuyo un aumento monetario fijo a añadir un binding/dominio ni cito un “precio SMB”: esta investigación no calcula costos. La complejidad adicional descrita es de contratos, operación y superficies; no una tarifa inventada. Cloudflare documenta además que Service Bindings no requieren una URL pública y que los Workers vinculados siguen publicándose por separado.[^services]

## 11. Evidencia, video del pitch y NASA

### R2 y archivos

Fotos curadas pequeñas, inmutables y públicas pueden viajar como Static Assets; **R2 no es imprescindible sólo por mostrar una imagen**. Incorporarlo cuando las fotos/archivos deban persistir independientemente del build, se carguen desde la aplicación o tengan requisitos de tamaño/entrega propios. Usar claves de objeto estables y metadatos/vínculos en D1; servir evidencia privada mediante autorización del Worker, sin necesitar un dominio adicional del bucket.[^assets][^r2]

El video renderizado de actuación/3D pertenece al pitch. Si se sirve como archivo, considerar R2 para no acoplarlo al build y manejar rangos HTTP. Hay dos límites concretos de Static Assets que importan aquí: **25 MiB por archivo** y, en la documentación consultada, peticiones `Range` que reciben el archivo completo con `200`, no `206` nativo; algunos reproductores, incluido Safari, necesitan rangos. No asumir que cualquier MP4 puesto en assets funcionará igual en todos los navegadores.[^limits][^asset-limits]

R2 expone lecturas por rangos al Worker, pero el endpoint debe construir correctamente la respuesta HTTP; el binding por sí solo no configura un reproductor. **R2 almacena objetos, no transcodifica ni aporta ABR automáticamente**. Stream es el producto que documenta carga, almacenamiento, codificación y entrega de video adaptativo: evaluarlo sólo si el pitch pasa a necesitar esas capacidades, no por las lecturas en vivo de la simulación.[^r2][^stream]

Si hay carga de archivos, D1 y R2 no forman una única transacción: un futuro diseño debe distinguir archivo pendiente/listo y resolver objetos huérfanos o referencias fallidas. Eso no exige incorporar un procesador asíncrono para una demo de fotos ya preparadas.

### NASA POWER ahora; HLS después

Recomiendo que la API consulte **NASA POWER real por HTTP**, reutilizando resultados por ubicación/parámetros/período para no llamarlo en cada tick. POWER documenta APIs de distribución de datos listos para análisis, tiempos de respuesta variables y respuestas `429`. No es la telemetría del rover ni una garantía de disponibilidad instantánea.[^power]

Conservar procedencia, período, ubicación solicitada, unidades, fecha de obtención y el contexto efectivamente utilizado. El dashboard y RoVertito deben distinguir **telemetría sintética**, **contexto POWER real** e **interpretación IA**. Ante indisponibilidad, mostrar contexto ausente o previo con su fecha, en lugar de fabricarlo o bloquear el recorrido sintético.

HLS se refiere aquí a **Harmonized Landsat and Sentinel-2**, el producto NASA de reflectancia superficial armonizada, no a HTTP Live Streaming de video. Dejar su ingestión/procesamiento fuera del camino crítico inicial; sumar posteriormente metadatos/derivados cuando exista un caso definido. No se amplía aquí la investigación satelital ni se presupone que procesar rasters completos sea una carga adecuada para el Worker.[^hls]

## 12. Limitaciones verificadas y puntos abiertos

1. **Investigación documental, no prueba integral.** Se consultaron fuentes primarias públicas; no hay validación de una cuenta, región, DNS, plan, bundle, latencia ni consumo. No se instalaron SDK/CLI, no se ejecutó inferencia ni se crearon recursos.
2. **Soporte no significa paridad total.** Workers no es Node 24; el soporte del SDK OpenAI no certifica cada export de TanStack AI ni cada combinación de versiones. Deben fijarse y probarse las funciones realmente usadas al implementar.[^node-compat][^openai-sdk]
3. **Tiempo y entrega no son exactos.** Alarmas con entrega al menos una vez y reintentos limitados; WS puede desconectarse; la reconexión y recuperación por cursor son parte del diseño. No se promete continuidad perfecta ni exactly-once.[^alarms][^do-ws]
4. **Una D1 tiene límites.** Además del tamaño y procesamiento por instancia, la documentación establece máximo de 2 MB por fila/string/BLOB y 30 s por consulta; conviene guardar binarios aparte y paginar historiales. No convertir el contador de conexiones DO en una estimación de throughput SQL.[^d1-limits]
5. **Límites Workers separados de la espera de red.** Se documentan 128 MB por isolate y límites de CPU por plan; esperar `fetch` no es tiempo CPU, pero parsear/contextualizar sí. Que una respuesta pueda seguir abierta no garantiza que termine después de desconectar al cliente.[^limits]
6. **Atomicidad acotada.** Persistencia D1, storage DO, emisión WS, objetos R2 y llamada a OpenAI no son un commit conjunto. Hay que diseñar idempotencia y estados interrumpidos con expectativas de demo, no adjudicar garantías distribuidas inexistentes.[^d1-api][^do-storage][^limits]
7. **Versiones y documentación móvil.** La consulta usa páginas vivas al corte indicado, no un snapshot versionado del código. La guía Node de Cloudflare tiene reglas por fecha y el plugin Vite distingue estable/beta; revisar esos puntos al fijar dependencias.[^node-compat][^vite-plugin]
8. **Decisiones todavía propuestas.** Elegir tres Workers frente a una variante compacta, SPA frente a Start, frecuencia/muestreo persistido, política de recuperación IA y necesidad efectiva de R2 requiere confirmar experiencia y volumen. No cambia la recomendación base: backend compartido, D1 canónica y coordinación por ejecución.

**Conclusión:** empezar con tres superficies claras, un backend modular y la combinación Workers/Assets + D1 + DO; R2 según los archivos. RoVertito y WhatsApp simulado comparten datos e historial con el dashboard. Un dominio `agent` y la infraestructura audiovisual no resuelven una necesidad presente de esta demo; se incorporarían por requisitos específicos, no por el nombre “agente” o “realtime”.

## 13. Fuentes primarias

Todas las referencias siguientes fueron consultadas con **fecha de corte 2026-11-15 UTC**. Las citas en el texto enlazan la capacidad o restricción documentada; las recomendaciones propias se identifican como tales. No se utilizan precios ni fuentes secundarias como fundamento de la propuesta.

[^assets]: Cloudflare, [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/). Aplicaciones estáticas/full-stack, assets-first, binding, fallback SPA y `run_worker_first`.
[^pages]: Cloudflare, [Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/). Capacidades de Workers, matriz Pages/Workers y recomendación de integración DO con Workers.
[^do-ws]: Cloudflare, [Use WebSockets in Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/websockets/). Hibernation API recomendada, attachments, conexiones salientes y desconexión en actualizaciones.
[^do-storage]: Cloudflare, [SQLite-backed Durable Object Storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/). Storage privado/transaccional, gates, alarmas y precisión/failover.
[^alarms]: Cloudflare, [Durable Objects Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/). Una alarma, al menos una vez, seis reintentos y precauciones del constructor.
[^do-lifecycle]: Cloudflare, [Lifecycle of a Durable Object](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/). Hibernación, timers/I/O, pérdida de memoria y reinicios sin shutdown hooks.
[^do-memory]: Cloudflare, [In-memory state in a Durable Object](https://developers.cloudflare.com/durable-objects/reference/in-memory-state/). Instancia activa por identidad, rehidratación y memoria no duradera.
[^d1-api]: Cloudflare, [D1 Database binding API](https://developers.cloudflare.com/d1/worker-api/d1-database/). `prepare`, transacciones `batch`, Sessions y bookmarks.
[^d1-replication]: Cloudflare, [D1 Global read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/). Primaria, réplicas asincrónicas, consistencia secuencial y `first-primary`.
[^d1-limits]: Cloudflare, [D1 Limits](https://developers.cloudflare.com/d1/platform/limits/). Tamaño por base/fila, duración de consulta y procesamiento por instancia.
[^drizzle]: Drizzle Team, [Drizzle ORM: Cloudflare D1](https://orm.drizzle.team/docs/connect-cloudflare-d1) y [Get Started with Drizzle and D1](https://orm.drizzle.team/docs/get-started/d1-new). Adaptador `drizzle-orm/d1`, esquemas `sqlite-core` y dialecto `sqlite`; configuración de herramientas distinta del binding de ejecución.
[^r2]: Cloudflare, [Use R2 from Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/). Binding, operaciones, lecturas por rangos y autorización del acceso.
[^asset-limits]: Cloudflare, [Static Assets: Billing and Limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). Restricción de rangos HTTP y consideraciones de video.
[^realtime]: Cloudflare, [Cloudflare Realtime](https://developers.cloudflare.com/realtime/). RealtimeKit, SFU, TURN, media y DataChannels.
[^stream]: Cloudflare, [Cloudflare Stream](https://developers.cloudflare.com/stream/). Almacenamiento, codificación y entrega audiovisual adaptativa.
[^services]: Cloudflare, [Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/). Acceso privado, RPC/HTTP, misma cuenta, publicación independiente, cancelación y contexto Access.
[^services-http]: Cloudflare, [HTTP Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/http/). Semántica `Request`/`Response`, URL absoluta y manejo de cuerpos/cancelación.
[^custom-domains]: Cloudflare, [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). Múltiples hostnames, DNS/TLS, coincidencia exacta y fetch same-zone.
[^routes]: Cloudflare, [Workers Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/). Patrones, precedencia, origen y requisito DNS proxied.
[^workers-dev]: Cloudflare, [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Superficie pública y distinción frente a URLs de versión/preview.
[^secrets]: Cloudflare, [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Bindings de secretos y acceso por `env`.
[^node-compat]: Cloudflare, [Node.js compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/). Compatibilidad por fecha, implementación parcial, polyfills y stubs.
[^limits]: Cloudflare, [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/). CPU/memoria, duración de conexiones, `waitUntil` y límite de archivo Static Assets.
[^vite-plugin]: Cloudflare, [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/). Runtime local `workerd`, SPA/full-stack/multi-Worker y distinción v1 estable/v2 beta.
[^start-guide]: Cloudflare, [TanStack Start on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). Integración oficial Vite, entrypoints, SSR/server functions, DO y bindings.
[^ai-overview]: TanStack, [TanStack AI Overview](https://tanstack.com/ai/latest/docs/getting-started/overview). Core, adaptadores, separación cliente/servidor y hosts.
[^ai-openai]: TanStack, [OpenAI adapter](https://tanstack.com/ai/latest/docs/adapters/openai). Clave de servidor/factoría explícita, llamadas de chat y transporte SSE. Se consulta la integración; no se adopta su catálogo de modelos.
[^ai-tools]: TanStack, [Tools](https://tanstack.com/ai/latest/docs/tools/tools). Herramientas servidor/cliente, esquemas y ejecución.
[^ai-persistence]: TanStack, [Persistence Overview](https://tanstack.com/ai/latest/docs/persistence/overview). Persistencia del servidor, adaptadores y diferencias entre memoria, transcript y log recuperable.
[^openai-sdk]: OpenAI, [openai-node: README oficial](https://github.com/openai/openai-node#requirements). Workers entre runtimes soportados, `fetch`, streaming y credenciales del proveedor fuera del navegador.
[^agents]: Cloudflare, [Build Agents on Cloudflare](https://developers.cloudflare.com/agents/). Relación del Agents SDK con DO, ciclo de vida y capacidades.
[^router]: TanStack, [Router Overview](https://tanstack.com/router/latest/docs/framework/react/overview). Routing, loaders e integración con cachés/SSR.
[^query]: TanStack, [Query Overview](https://tanstack.com/query/latest/docs/framework/react/overview). Consulta, caché y sincronización del estado del servidor.
[^turbo]: Turborepo, [Structuring a repository](https://turborepo.com/docs/crafting-your-repository/structuring-a-repository). Workspaces, `apps`/`packages`, dependencias y exports; la consulta redirigió a documentación en `turborepo.dev`.
[^node-releases]: Node.js, [Node.js Releases](https://nodejs.org/en/about/previous-releases). Estado LTS de Node 24 para la toolchain.
[^vite]: Vite, [Getting Started](https://vite.dev/guide/). Rol de build/dev server y requisitos de Node.
[^power]: NASA POWER, [API Overview](https://power.larc.nasa.gov/docs/services/api/). API REST, categorías temporales, respuesta variable y errores `429`.
[^hls]: NASA GSFC, [Harmonized Landsat and Sentinel-2](https://hls.gsfc.nasa.gov/). Identidad y alcance del producto de reflectancia superficial; distinto de streaming audiovisual.
[^ai-source]: TanStack, repositorio oficial `TanStack/ai`: [`packages/ai-openai/package.json`](https://github.com/TanStack/ai/blob/main/packages/ai-openai/package.json) y [`src/adapters/text.ts`](https://github.com/TanStack/ai/blob/main/packages/ai-openai/src/adapters/text.ts). Dependencia del SDK OpenAI, adaptador Responses y factorías explícita/por entorno; rama viva consultada al corte indicado, no versión fijada para Agrover.
[^cors]: Cloudflare, [CORS header proxy](https://developers.cloudflare.com/workers/examples/cors-header-proxy/). Ejemplo oficial de cabeceras, respuesta al navegador y preflight; no constituye por sí solo un modelo de autorización.
