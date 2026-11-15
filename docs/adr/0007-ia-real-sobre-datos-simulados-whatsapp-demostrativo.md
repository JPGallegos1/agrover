# Ejecutar análisis real sobre datos simulados y representar WhatsApp como canal demostrativo

Estado: alineamiento confirmado por el usuario al responder la ronda 10.

El simulador emite datos a medida que el T.A.T.U. avanza por el campo representado; TanStack AI integrado con la API de OpenAI realiza consultas y análisis reales sobre esos datos. Elegimos esta combinación para mostrar una interacción útil con IA sin necesitar un rover físico ni simular también todas las respuestas del asistente; en Q2 del cierre ajustado de la ronda 12 el usuario aceptó `gpt-6-luna` como modelo inicial configurable.

## Canal WhatsApp

WhatsApp se representa con un agente/canal simulado para fines demostrativos, no mediante un número real ni una integración con Kapso u otro proveedor. Puede representar avisos que requieran presencia del agrónomo o del responsable humano de la flota, como una contingencia, y consultas sobre un parámetro concreto, utilizando la información de la misión.

## Consecuencias

- Se distinguen los datos de origen simulado, el análisis generado por una llamada real al modelo y la representación del canal de mensajería.
- El objetivo de costo bajo del modelo y el identificador inicial `gpt-6-luna` están aceptados. El presupuesto, esfuerzo de razonamiento y límites de contexto siguen por configurar; la política de llamadas ante consultas y eventos relevantes se aceptó en ADR-0008.
- La [verificación documental](../research/verificacion-gpt-6-luna.md) confirma el identificador, soporte de herramientas y menor precio por token frente a mini. El modelo debe evaluarse con consultas representativas de RoVertito; no se ha demostrado superioridad de calidad o latencia en Agrover ni se ejecutó una llamada paga durante el grilling.
- La integración de herramientas y razonamiento utiliza Responses API conforme a la documentación de Luna; debe comprobarse con la versión fijada del adaptador de TanStack AI y el runtime Workers.
- Los destinatarios conservan los roles definidos en ADR-0003; representar atención humana no añade por sí solo controles remotos, acciones físicas sobre un rover o pedidos de observación adicional al MVP.
- La interfaz de WhatsApp representa el producto propuesto; no acredita recepción ni entrega mediante la plataforma real.
- La demo muestra análisis de registros simulados; no acredita precisión de detección visual en campo ni eficacia agronómica.
- El contexto se obtiene de la fuente de verdad de la plataforma del dashboard, compartida con el canal WhatsApp simulado, según ADR-0008. El stack y la ubicación de la capa agéntica se aceptaron en ADR-0010; las herramientas concretas de consulta se delimitarán al implementar ese contrato de datos.

## Referencia de viabilidad de integración

La documentación oficial de [TanStack AI](https://tanstack.com/ai/latest/docs/getting-started/overview) describe consultas, streaming y herramientas, e incluye el adaptador `@tanstack/ai-openai`. Esto respalda la viabilidad general de la integración solicitada, no el desempeño ni el costo de un modelo concreto para Agrover; no se ejecutó una llamada de pago al proveedor.
