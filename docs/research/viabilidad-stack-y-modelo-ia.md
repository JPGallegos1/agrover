# Verificación técnica para cerrar el stack de Agrover

Consulta: **2026-11-15 UTC**. Investigación de solo lectura; todavía no hay paquetes instalados ni una aplicación implementada. Este informe sustenta recomendaciones, no registra la aceptación de un stack o de un modelo por el usuario.

**Actualización posterior:** el usuario planteó Cloudflare (Workers, Durable Objects, D1 y R2), Turborepo y Vite como infraestructura deseada. La propuesta de PostgreSQL y runtime Node desplegado de este informe no fue aceptada; el ajuste se estudia en [arquitectura-cloudflare-y-subdominios.md](arquitectura-cloudflare-y-subdominios.md). También se verificó [gpt-6-luna](verificacion-gpt-6-luna.md), con menor precio por token que mini; mini deja de ser la recomendación principal de modelo. Se conserva este documento como antecedente, no como stack acordado.

## Restricciones acordadas

Dashboard con misión simulada temporal y reiniciable, registros y conversaciones persistentes, IA real con TanStack AI y OpenAI, canal WhatsApp simulado y consulta real NASA POWER. La IA se invoca ante consultas y eventos relevantes, no por cada actualización rutinaria. El video 3D del pitch/landing es independiente de la aplicación.

## Compatibilidad verificada

- TanStack AI tiene núcleo `@tanstack/ai` y adaptador oficial `@tanstack/ai-openai`; documenta streaming, herramientas y salidas estructuradas. Su documentación soporta tanto TanStack Start como Next.js. **Elegir TanStack AI no obliga a elegir Start ni React.** [T1–T3]
- TanStack Start se declara estable y ofrece rutas, parámetros de búsqueda tipados, funciones/rutas de servidor y builds cliente/servidor. Es un candidato razonable para mantener dashboard y servicios de consulta en un proyecto, sin atribuirle una superioridad evaluada en Agrover. [T4]
- El runtime local consultado mediante `node --version` es **v24.14.1**. El subagente verificó Node 22 mínimo en el SDK OpenAI actual y `>=22.12.0` en el manifiesto actual de React Start. Son referencias de documentación/manifiestos, no una combinación de versiones instalada y probada. [T5–T6]

## Modelo candidato: gpt-5.4-mini

La página oficial de OpenAI identifica `gpt-5.4-mini`, con entrada de texto/imagen, salida de texto, streaming, function calling y salidas estructuradas. Esto lo hace candidato para las consultas y análisis acordados, sin demostrar precisión ni latencia en Agrover. [O1]

Precio publicado Standard de texto por millón de tokens: **USD 0,75 de entrada sin caché y USD 4,50 de salida**. [O1]

Ejemplo meramente aritmético de 100 consultas de 2.000 tokens de entrada y 500 tokens de salida cada una:

```text
Entrada: 100 × 2.000 / 1.000.000 × 0,75 = USD 0,15
Salida:  100 ×   500 / 1.000.000 × 4,50 = USD 0,225
Total: USD 0,375
```

No es consumo medido, presupuesto garantizado ni costo total del proyecto: historiales, rondas de herramientas, razonamiento, imágenes u otros tokens pueden superar el supuesto. No se ejecutaron llamadas pagas ni benchmarks del modelo. El modelo y los límites siguen sujetos a decisión y evaluación.

La misma página oficial compara `gpt-5.4-nano` con menor precio de texto, USD 0,20/1M de entrada y USD 1,25/1M de salida. Mini no es el modelo de menor precio del catálogo: su recomendación inicial prioriza margen de capacidad para análisis y herramientas con un costo absoluto acotado en el ejemplo. No se ha probado si nano resulta suficiente para Agrover. [O1]

## Alcance de la recomendación

Propuesta para discutir: TypeScript y React con TanStack Start en un proyecto full-stack, Node 24, persistencia relacional y TanStack AI/OpenAI. PostgreSQL, ORM, componentes de UI, mapa, mecanismo de actualizaciones y despliegue son elecciones todavía por confirmar; esta investigación no los impone por pertenecer a un ecosistema.

## Fuentes primarias

- **T1:** TanStack AI, overview: <https://tanstack.com/ai/latest/docs/getting-started/overview>.
- **T2:** Quick start y hosts: <https://tanstack.com/ai/latest/docs/getting-started/quick-start>.
- **T3:** Adaptador OpenAI: <https://tanstack.com/ai/latest/docs/adapters/openai>; metadatos del adaptador: <https://raw.githubusercontent.com/TanStack/ai/main/packages/ai-openai/src/model-meta.ts>.
- **T4:** TanStack Start: <https://tanstack.com/start/latest/docs/framework/react/overview>.
- **T5:** SDK OpenAI, requisitos: <https://github.com/openai/openai-node#requirements>.
- **T6:** Manifiesto React Start: <https://raw.githubusercontent.com/TanStack/router/main/packages/react-start/package.json>.
- **O1:** OpenAI, página del modelo y precio: <https://developers.openai.com/api/docs/models/gpt-5.4-mini>.

Las páginas de overview de AI y Start, y la página del modelo, fueron consultadas también por el agente principal. Las otras comprobaciones las realizó el subagente; las rutas `main` y los alias de modelo pueden cambiar y requieren fijar versiones al implementar.
