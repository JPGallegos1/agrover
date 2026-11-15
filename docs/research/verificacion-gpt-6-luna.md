# Verificación de `gpt-6-luna` frente a `gpt-5.4-mini` para RoVertito

Consulta: **2026-11-15 UTC**; referencia horaria registrada durante la investigación: `2026-11-15T05:05:34Z`. Fuentes primarias públicas consultadas de nuevo, sin depender de memoria del modelo. Investigación documental; no se usaron credenciales, llamadas de inferencia pagas ni recursos de un proyecto del proveedor.

## Resultado

**Decisión posterior:** el usuario aceptó `gpt-6-luna` como modelo inicial configurable en el cierre de la ronda 12. El acuerdo se registra en [ADR-0007](../adr/0007-ia-real-sobre-datos-simulados-whatsapp-demostrativo.md); los resultados de esta investigación siguen siendo documentales, sin una evaluación ejecutada de inferencia.

**Sí pude verificar `gpt-6-luna` como identificador exacto de un modelo de la API de OpenAI.** La ficha oficial, el catálogo y la tabla de precios coinciden: **USD 0,10/1M tokens de entrada sin caché y USD 0,50/1M de salida**, en Standard y contexto corto. La ficha de `gpt-5.4-mini` y pricing confirman **USD 0,75 y USD 4,50**, respectivamente. [O1–O4]

Para el mismo supuesto de 100 consultas con 2.000 tokens de entrada y 500 tokens de salida facturable cada una, Luna cuesta **USD 0,045**, frente a **USD 0,375** de mini: **USD 0,33 de ahorro, un 88 %**. Es una comparación aritmética a igual consumo, no una medición por tarea resuelta.

La hipótesis del usuario queda **confirmada en precio por token**. OpenAI también presenta Luna como su modelo más eficiente para tareas acotadas y de alto volumen, pero **no pude verificar en las fuentes consultadas una ventaja cuantificada de inteligencia, latencia o consumo de tokens frente a `gpt-5.4-mini` en tareas comparables de Agrover**. No corresponde deducirla por el número de generación. [O1, O3, O7]

## Identidad, alias y ciclo de vida

- La ficha dice literalmente `Model ID: gpt-6-luna`, lo admite en Responses y Chat Completions y lo lista también como snapshot predeterminado. En su sección de snapshots solo aparece `gpt-6-luna`; no ofrece allí un snapshot fechado separado. Esto verifica el identificador documentado, sin garantizar inmutabilidad futura del alias. [O1]
- El catálogo lo recomienda para cargas sensibles al costo y de alto volumen. No está presentado allí como un nombre exclusivo de un intermediario ni como `gpt-6-luna-preview`. [O3]
- La ficha distingue proveedores: Amazon Bedrock usa `openai.gpt-6-luna`; Google Cloud figura en **private preview** con `gpt-6-luna`. Esa etiqueta pertenece a la oferta de Google Cloud descrita en la ficha; no debe trasladarse automáticamente a la API directa de OpenAI. No se verificaron precios de esos proveedores. [O1]
- La página de deprecations consultada no anuncia retiro de `gpt-6-luna` ni de `gpt-5.4-mini`. Sí recomienda Luna como reemplazo de otros modelos: entre ellos `gpt-5-nano`, con cierre el 11 de diciembre de 2026, y `gpt-5.4-nano`, con cierre el 1 de abril de 2027. **Mini y nano son identificadores distintos.** La ausencia de aviso se refiere a esta consulta y no constituye una garantía futura de disponibilidad. [O5]
- No se llamó a `GET /v1/models` ni se probó inferencia: la disponibilidad efectiva para una cuenta o proyecto particular queda sin verificar.

## Precio comparable

USD por **1.000.000 de tokens de texto**, API directa de OpenAI, Standard; Luna con hasta 272.000 tokens de entrada por solicitud. [O1, O2, O4]

| Concepto | `gpt-6-luna` | `gpt-5.4-mini` | Diferencia a igual cantidad de tokens |
| --- | ---: | ---: | --- |
| Entrada sin caché | 0,10 | 0,75 | Luna cuesta un 86,67 % menos; mini cuesta 7,5 veces lo de Luna |
| Entrada leída de caché | 0,01 | 0,075 | Luna cuesta un 86,67 % menos |
| Salida | 0,50 | 4,50 | Luna cuesta un 88,89 % menos; mini cuesta 9 veces lo de Luna |

Condiciones relevantes para no convertir la tarifa en un presupuesto universal:

- **Contexto largo de Luna:** más de 272.000 tokens de entrada implica USD 0,20 de entrada sin caché, USD 0,02 de lectura de caché y USD 0,75 de salida por millón, aplicados a toda la solicitud. [O1, O4]
- **Escrituras de caché de Luna:** pricing diferencia USD 0,125/1M para 30 minutos y USD 0,25/1M para 12 horas en contexto corto. No se presupone que una entrada esté cacheada ni que escribir caché sea gratis. [O4]
- **Modalidad de procesamiento:** Batch y Flex publican para Luna USD 0,05 de entrada y USD 0,25 de salida; Fast publica USD 0,20 y USD 1,00 en contexto corto. El cálculo principal usa Standard, sin mezclar modalidades. [O4]
- **Procesamiento regional:** las fichas indican un recargo del 10 % donde corresponde. [O1, O2]
- **Herramientas integradas:** pricing publica cargos adicionales, por ejemplo web search y file search, además de tokens según la herramienta. Las funciones propias que consulten registros de misión requieren contabilizar el contexto y las rondas del modelo; no deben confundirse con una búsqueda web alojada por OpenAI. [O4, T1]
- **Razonamiento:** sus tokens se facturan como salida aunque no sean visibles. Luna predetermina `medium`; mini predetermina `none`. Una sustitución que conserve los valores por defecto no compara necesariamente el mismo esfuerzo ni el mismo consumo. [O1, O2, O8]
- Los precios anteriores no se atribuyen a un gateway, plan de ChatGPT ni proveedor cloud por compartir un nombre de modelo. Pricing señala facturación propia de las plataformas cloud. [O4]

### Ejemplo recalculado

Supuestos: 100 solicitudes, 2.000 tokens de entrada sin caché y **500 tokens totales de salida facturable** por solicitud; Standard, sin imágenes adicionales, escrituras de caché, recargos ni cargos de herramientas. Si los 500 tokens solo representan texto visible, habría que añadir los demás tokens facturables que se generen. [O8]

```text
Entrada total: 100 × 2.000 = 200.000 tokens
Salida total:  100 ×   500 =  50.000 tokens

gpt-5.4-mini
  Entrada: 200.000 / 1.000.000 × 0,75 = USD 0,150
  Salida:   50.000 / 1.000.000 × 4,50 = USD 0,225
  Total:                                  USD 0,375
  Por consulta:                           USD 0,00375

gpt-6-luna
  Entrada: 200.000 / 1.000.000 × 0,10 = USD 0,020
  Salida:   50.000 / 1.000.000 × 0,50 = USD 0,025
  Total:                                  USD 0,045
  Por consulta:                           USD 0,00045

Ahorro: 0,375 − 0,045 = USD 0,330
Reducción: (1 − 0,045 / 0,375) × 100 = 88 %
Relación: 0,375 / 0,045 ≈ 8,33
```

Los cálculos se comprobaron localmente. Una consulta de usuario puede desencadenar varias solicitudes al modelo cuando usa herramientas; el historial reenviado, las imágenes, los reintentos y el razonamiento pueden modificar ambas cantidades. El ejemplo no es costo medido ni costo total de la demostración.

## Capacidades documentadas

La tabla usa las fichas de OpenAI como autoridad sobre la API, no los metadatos de una biblioteca como prueba de disponibilidad del proveedor. [O1, O2]

| Capacidad | `gpt-6-luna` | `gpt-5.4-mini` |
| --- | --- | --- |
| Entradas | Texto e imagen | Texto e imagen |
| Salida propia del modelo | Texto | Texto |
| Streaming | Sí | Sí |
| Salidas estructuradas | Sí | Sí |
| Function calling | Sí; Responses recomendado. En Chat Completions exige `reasoning_effort: "none"` | Sí |
| Responses / Chat Completions / Batch | Admitidos | Admitidos |
| Ventana de contexto | 1.050.000 tokens | 400.000 tokens |
| Entrada máxima | 922.000 tokens | 272.000 tokens |
| Salida máxima | 128.000 tokens | 128.000 tokens |
| Esfuerzo de razonamiento | `none`, `low`, `medium` predeterminado, `high`, `xhigh`, `max` | `none` predeterminado, `low`, `medium`, `high`, `xhigh` |

Ambas fichas enumeran herramientas de Responses como búsqueda web, búsqueda de archivos, generación de imágenes, intérprete de código, shell alojado, apply patch, skills, computer use, MCP y tool search. La existencia de una herramienta de generación de imágenes no convierte la salida propia del modelo en imagen ni elimina los cargos o requisitos de esa herramienta. [O1, O2, O4]

Para herramientas propias de **consulta de misión**, la capacidad relevante es function calling: el modelo solicita la función y la aplicación obtiene los datos. La guía de migración confirma específicamente que Luna requiere Responses para combinar razonamiento con herramientas; no basta cambiar el identificador si una integración usa Chat Completions con razonamiento activo. [O6, T1]

El soporte de entrada de imagen está documentado, pero no demuestra precisión en identificación de plagas, interpretación agronómica ni costo por fotografía. Este informe no establece un presupuesto de visión ni una evaluación de imágenes de Agrover.

## TanStack AI: comprobación del adaptador oficial

**También pude verificar Luna en TanStack AI.** La documentación de `@tanstack/ai-openai` incluye `gpt-6-luna` en los modelos de chat para `openaiText`, documenta streaming, herramientas y salidas estructuradas, y explica que `reasoning: "off"` se traduce a `effort: "none"` en los modelos compatibles. [T1]

Se verificó además el código fuente oficial `packages/ai-openai/src/model-meta.ts`, tanto en `main` como fijado al commit **`1888233ddb501d14b17aa9a5f3497373a0e9242e`** obtenido de la API pública de GitHub. Su bloque `GPT_6_LUNA` declara: [T2–T4]

- `name: 'gpt-6-luna'`.
- Entrada `['image', 'text']`, salida `['text']`.
- Funciones `streaming`, `function_calling` y `structured_outputs`.
- Contexto de 1.050.000 y salida máxima de 128.000 tokens.
- Precio normal de entrada 0,1, caché 0,01 y salida 0,5.
- `reasoning: EFFORT_NONE_LOW_TO_MAX`, que incluye la traducción `off: 'none'`.

Esto corrobora reconocimiento en la documentación y el código consultados. **No se verificó una versión publicada e instalada del paquete ni una integración ejecutándose**: el repositorio Agrover consultado contiene documentos y glosario. El código en `main` y la documentación `latest` pueden adelantarse a una versión fijada por una aplicación.

La página de TanStack contiene además nombres auxiliares y ejemplos para otras actividades. Este informe verifica el identificador OpenAI directo `gpt-6-luna`; no convierte automáticamente cualquier variante de biblioteca o identificador de proveedor en un modelo API independiente. Para precios y retiros prevalecen las fuentes de OpenAI.

## Qué significa «más eficiente» y qué sigue sin medirse

| Dimensión | Evidencia de esta investigación | Conclusión admisible |
| --- | --- | --- |
| Precio por token | Tarifas coincidentes en ficha y pricing | Luna es más barato en las condiciones comparadas |
| Tokens facturables por tarea | No hubo ejecución; los valores predeterminados de razonamiento difieren | No se ha medido si Luna necesita menos tokens ni menos rondas |
| Latencia por consulta | No se obtuvo una comparación cuantitativa Luna/mini con carga, esfuerzo y herramientas iguales | No pude verificar una ventaja de tiempo al primer token ni de tiempo total |
| Inteligencia/calidad por tarea | Descripciones cualitativas oficiales; sin evaluación directa comparable encontrada en las fuentes consultadas | No pude verificar que Luna supere a mini en las tareas de RoVertito |
| Costo por tarea aceptada | Solo cálculo a tokens constantes, sin tasa de éxito ni reintentos | El ahorro del 88 % pertenece al ejemplo, no es un ahorro medido de la aplicación |

OpenAI describe Luna como «Our most efficient model for focused, high-volume tasks» y su guía de selección lo llama el modelo más eficiente en costo. La ficha de mini lo presenta como un mini fuerte para programación, computer use y subagentes. Son caracterizaciones oficiales, no una evaluación directa de ambos con idénticas condiciones. La propia guía recomienda experimentar con las mismas entradas y medir calidad y tiempo de finalización. [O1, O2, O7]

## Implicación para Agrover

**`gpt-6-luna` queda respaldado documentalmente como candidato de menor costo por token para RoVertito**, por delante de la recomendación preliminar de mini de [la investigación anterior](viabilidad-stack-y-modelo-ia.md). Esta conclusión no registra una implementación ni una elección aceptada mediante ADR.

Su soporte de funciones, streaming y salidas estructuradas encaja con el objetivo acordado: **análisis real con TanStack AI y OpenAI sobre datos sintéticos de la simulación de misión**. RoVertito asiste al ingeniero agrónomo; los hallazgos no equivalen a diagnósticos confirmados y la demo no acredita eficacia agronómica. Se mantiene la fuente de verdad compartida del dashboard y la invocación de IA ante consultas o eventos relevantes. [R1–R3]

Para una evaluación posterior, las tareas representativas serían consultar el estado de la ejecución pertinente mediante herramientas, resumir hallazgos con sus registros, distinguir datos faltantes o antiguos y devolver una salida estructurada coherente. Habría que comparar el mismo conjunto de entradas y herramientas con esfuerzo explícito, registrar tokens de entrada/salida/razonamiento, rondas, reintentos, latencia y aceptación de la respuesta. Esa evaluación permitiría decidir calidad y costo por tarea; **no se ejecutó en esta investigación**.

## Registro de consultas reproducibles

Todas las peticiones fueron GET públicos sin autenticación. Los estados HTTP de las ocho primeras URL se comprobaron con `curl.exe -sS -L -o NUL -w "HTTP %{http_code} URL %{url_effective}\n" "URL"`; el contenido se leyó con la herramienta de consulta web. Un HTTP 200 prueba recuperación de la página, no disponibilidad de inferencia para una cuenta.

| URL o endpoint documental consultado | Resultado observado |
| --- | --- |
| <https://developers.openai.com/api/docs/models/gpt-6-luna> | HTTP 200; identificador, capacidades y tarifas verificados |
| <https://developers.openai.com/api/docs/models/gpt-5.4-mini> | HTTP 200; capacidades y tarifas de referencia verificadas |
| <https://developers.openai.com/api/docs/models> | HTTP 200; Luna presente en el catálogo |
| <https://developers.openai.com/api/docs/pricing> | HTTP 200; filas de ambos modelos y condiciones consultadas |
| <https://developers.openai.com/api/docs/deprecations> | HTTP 200; revisión de avisos y reemplazos |
| <https://developers.openai.com/llms.txt> | HTTP 200; índice raíz que remite al índice API `/api/llms.txt` |
| <https://tanstack.com/ai/latest/docs/adapters/openai> | HTTP 200; documentación del adaptador con Luna |
| <https://raw.githubusercontent.com/TanStack/ai/main/packages/ai-openai/src/model-meta.ts> | HTTP 200; bloque `GPT_6_LUNA` verificado |
| <https://developers.openai.com/api/llms.txt> | HTTP 200; no se usa como prueba independiente de presencia del nombre |
| <https://developers.openai.com/api/docs/guides/latest-model.md> | Contenido recuperado; restricciones de function calling y migración |
| <https://developers.openai.com/api/docs/guides/model-selection.md> | Contenido recuperado; orientación cualitativa y evaluación |
| <https://developers.openai.com/api/docs/guides/reasoning.md> | Contenido recuperado; defaults y facturación del razonamiento |
| <https://api.github.com/repos/TanStack/ai/commits/main> | Contenido recuperado; SHA de referencia indicado arriba |
| <https://raw.githubusercontent.com/TanStack/ai/1888233ddb501d14b17aa9a5f3497373a0e9242e/packages/ai-openai/src/model-meta.ts> | HTTP 200; bloque Luna verificado en referencia fija |
| <https://raw.githubusercontent.com/TanStack/ai/main/packages/typescript/ai-openai/src/model-meta.ts> | HTTP 404; ruta tentativa incorrecta, corregida a `packages/ai-openai` |
| <https://api.github.com/repos/TanStack/ai/contents/packages/typescript/ai-openai/src> | HTTP 404; misma ruta tentativa incorrecta |
| <https://api.github.com/repos/TanStack/ai/contents/packages> | Contenido recuperado; permitió localizar `packages/ai-openai` |

Consultas mínimas reproducibles en PowerShell 5.1, sin archivos auxiliares ni claves:

```powershell
curl.exe -sS -L -o NUL -w "HTTP %{http_code} URL %{url_effective}\n" "https://developers.openai.com/api/docs/models/gpt-6-luna"
curl.exe -sS -L "https://developers.openai.com/api/docs/models/gpt-6-luna.md"
curl.exe -sS -L "https://developers.openai.com/api/docs/pricing.md"
curl.exe -sS -L "https://developers.openai.com/api/docs/deprecations.md"
curl.exe -sS -L "https://raw.githubusercontent.com/TanStack/ai/1888233ddb501d14b17aa9a5f3497373a0e9242e/packages/ai-openai/src/model-meta.ts"
100 * (2000 * 0.10 + 500 * 0.50) / 1000000
100 * (2000 * 0.75 + 500 * 4.50) / 1000000
```

Las variantes `.md` son el formato alternativo anunciado por las propias páginas de OpenAI; las URL exactas efectivamente consultadas figuran en el registro. No se interpretan los 404 de una ruta tentativa de TanStack como evidencia contra la existencia de un modelo de OpenAI.

## Fuentes primarias y referencias locales

- **O1 — OpenAI, GPT-6 Luna:** <https://developers.openai.com/api/docs/models/gpt-6-luna>.
- **O2 — OpenAI, GPT-5.4 mini:** <https://developers.openai.com/api/docs/models/gpt-5.4-mini>.
- **O3 — OpenAI, catálogo de modelos:** <https://developers.openai.com/api/docs/models>.
- **O4 — OpenAI, Pricing:** <https://developers.openai.com/api/docs/pricing>; secciones Standard, Batch/Flex, Fast y Tools.
- **O5 — OpenAI, Deprecations:** <https://developers.openai.com/api/docs/deprecations>; secciones Upcoming deprecations y Migration guidance.
- **O6 — OpenAI, Using GPT-6:** <https://developers.openai.com/api/docs/guides/latest-model.md>; Migration quickstart / Tool calling.
- **O7 — OpenAI, Model selection:** <https://developers.openai.com/api/docs/guides/model-selection.md>; How to think about models and reasoning effort / Experiment.
- **O8 — OpenAI, Reasoning models:** <https://developers.openai.com/api/docs/guides/reasoning.md>; Reasoning mode, How reasoning works y Controlling costs.
- **O9 — OpenAI, índice documental raíz:** <https://developers.openai.com/llms.txt>.
- **T1 — TanStack AI, adaptador OpenAI:** <https://tanstack.com/ai/latest/docs/adapters/openai>; Stream a chat, Provider tools, Reasoning y Models.
- **T2 — TanStack AI, metadatos en `main`:** <https://raw.githubusercontent.com/TanStack/ai/main/packages/ai-openai/src/model-meta.ts>.
- **T3 — TanStack AI, metadatos fijados:** <https://github.com/TanStack/ai/blob/1888233ddb501d14b17aa9a5f3497373a0e9242e/packages/ai-openai/src/model-meta.ts#L2406-L2444>.
- **T4 — GitHub, commit de referencia del repositorio oficial:** <https://api.github.com/repos/TanStack/ai/commits/main>; SHA observado `1888233ddb501d14b17aa9a5f3497373a0e9242e`.
- **R1 — Glosario Agrover:** [RoVertito, hallazgo y demostración simulada](../../GLOSSARY.md).
- **R2 — ADR-0007:** [IA real sobre datos simulados y WhatsApp demostrativo](../adr/0007-ia-real-sobre-datos-simulados-whatsapp-demostrativo.md).
- **R3 — ADR-0008:** [Estado canónico, persistencia e IA por eventos](../adr/0008-estado-canonico-dashboard-persistencia-ia-por-eventos.md).

Las páginas y los precios pueden cambiar. Los metadatos fijados preservan la referencia del adaptador, pero no congelan la oferta ni las tarifas de OpenAI. Quedan sin verificar el acceso de una cuenta concreta, la versión de paquete que se instalaría y el desempeño real de ambos modelos en Agrover.
