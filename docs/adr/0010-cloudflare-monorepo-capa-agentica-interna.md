---
status: accepted
---

# Cloudflare con monorepo y RoVertito interno a la API

Elegimos Cloudflare, Turborepo, Vite y el stack TanStack, en lugar de la propuesta inicial de PostgreSQL y una aplicación Node desplegada. La arquitectura utiliza Workers, D1, un Durable Object por ejecución y R2 para archivos, conservando RoVertito como módulo de servidor dentro de la API, sin un subdominio ni servicio propio inicial.

**Aceptación:** confirmada por el usuario en Q1 del cierre ajustado de la ronda 12. Este ADR registra la decisión; la infraestructura todavía no fue provisionada ni desplegada.

## Superficies acordadas

| Hostname | Función | Publicación acordada |
|---|---|---|
| `agrover.ar` | Landing y video demostrativo | Worker + Static Assets, contenido estático/prerenderizado |
| `dash.agrover.ar` | Dashboard y canal WhatsApp simulado | Vite + React + TanStack Router/Query sobre Worker + Static Assets |
| `api.agrover.ar` | Datos, simulación, conversaciones, IA y POWER | Worker de API que exporta el coordinador Durable Object |

El dashboard será una SPA porque la API ya tiene una separación explícita y no hay una necesidad actual identificada de SSR para esa interfaz. TanStack Start sigue siendo compatible con Cloudflare y TanStack AI, pero no se adopta inicialmente. El proveedor de la inferencia es OpenAI, con `gpt-6-luna` como modelo inicial configurable según ADR-0007.

## Responsabilidades acordadas

- **D1:** registros canónicos de ejecuciones, observaciones, eventos, hallazgos y conversaciones, con esquemas SQLite y Drizzle mediante su adaptador D1. Es la persistencia compartida que respalda la fuente de verdad de la plataforma del dashboard.
- **Durable Object por ejecución:** coordina el avance del simulador y la difusión de novedades por WebSocket. Su estado operativo no crea otro historial editable independiente de D1; las novedades persistidas se publican después de confirmar su registro y pueden recuperarse desde el historial.
- **R2:** archivos de evidencia y, cuando corresponda, el video del pitch, con referencias/metadatos en D1. Los recursos pequeños del build pueden seguir en Static Assets.
- **WebSockets de Workers/DO:** novedades de misión. HTTP/SSE sirve para respuestas de IA en streaming. No se requiere RealtimeKit, SFU ni una integración audiovisual para este alcance.
- **RoVertito:** paquete privado de servidor, compuesto por la API con TanStack AI, el adaptador OpenAI y herramientas que consulten los mismos datos canónicos. La interfaz del chat está en el frontend; credenciales, acceso a datos y llamadas al proveedor permanecen en servidor.
- **NASA POWER:** integración real de contexto conforme a ADR-0009.

Cloudflare Workers no es un servidor Node.js 24 completo; Node 24 se mantiene como herramienta local/CI cuando sea compatible con las versiones fijadas. La combinación concreta debe verificarse en `workerd` al implementar.

## Capa agéntica y dominios

Un paquete independiente de código no exige un Worker ni un dominio propio. Inicialmente, la API puede importar RoVertito y exponer una ruta de consulta, por ejemplo `/ai/chat`, sin una llamada HTTP a otro servicio.

Si aparecen requisitos de despliegue, ciclo de vida o responsabilidad operativa independientes, se puede extraer RoVertito a otro Worker y consumirlo mediante un Service Binding privado; eso tampoco obliga a publicar `agent.agrover.ar`. Un dominio público sólo tendría sentido si la capa se ofrece como superficie accesible por sí misma.

El canal WhatsApp simulado vive en la aplicación de demo y no requiere un dominio, webhook real o proveedor de WhatsApp.

## Organización del repositorio

```text
apps/
  landing/
  dashboard/
  api/
packages/
  contracts/     contratos públicos de API/eventos
  db/            esquema y consultas D1, sólo servidor
  rovertito/     composición IA y herramientas, sólo servidor
```

Esta es la organización mínima derivada de la separación aceptada; todavía no es un scaffold creado. Turborepo coordina los paquetes y sus tareas; no transforma cada paquete en un microservicio. El monorepo conserva un único glosario de negocio mientras las aplicaciones compartan el dominio de Agrover; los detalles reversibles de organización pueden ajustarse al implementar.

## Límites relevantes para implementar

Las alarmas DO no garantizan un tick exacto y pueden repetirse o retrasarse. El progreso simulado debe poder reconstruirse y recuperarse; tampoco hay una transacción única que abarque D1, storage del DO y un envío WebSocket. Estas restricciones se desarrollan en la investigación técnica, sin imponer ahora una plataforma adicional de colas o jobs.

## Nota posterior: dominio registrable

Los hostnames de este ADR se redactaron como `*.agrover.ar`. El dominio registrable vigente para la publicación es **`agrover.lat`** (`agrover.lat` / `www.agrover.lat`, `dash.agrover.lat`, `api.agrover.lat`). Se conserva el texto histórico de la tabla; la configuración operativa y los enlaces públicos usan `.lat`.

## Evidencia

- [Arquitectura Cloudflare, subdominios y fuentes primarias](../research/arquitectura-cloudflare-y-subdominios.md).
- [Verificación de gpt-6-luna y compatibilidad documental con TanStack AI](../research/verificacion-gpt-6-luna.md).
