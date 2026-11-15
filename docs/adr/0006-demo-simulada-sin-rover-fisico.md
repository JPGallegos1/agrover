# Demostrar Agrover con 3D, video y datos simulados

Estado: definido por el usuario en su respuesta a Q2 de la ronda 8; video independiente y simulación temporal confirmados en Q1 y Q3 de la ronda 9.

La demo de hackathon se construirá con un modelo 3D y un video que represente cómo actuaría el T.A.T.U. en el campo, y podrá simular los datos con los que interactúa el equipo. Se descartan para este alcance el rover físico, una flota real y las pruebas en campo, concentrando la demostración en comunicar y explorar el funcionamiento propuesto.

## Consecuencias

- El video 3D es una pieza demostrativa para el pitch y posiblemente la landing page, independiente del dashboard; no requiere sincronización con los datos de la aplicación. No es una grabación o transmisión desde un rover operativo; la evidencia visual prevista del servicio sigue siendo imágenes capturadas en el momento.
- La demo no acredita navegación autónoma real, mediciones de sensores físicos, precisión de detección, cobertura de campo ni ahorro operativo medido.
- Los registros simulados y su procedencia deben distinguirse de observaciones de campo y de cualquier fuente externa real que se incorpore.
- El almacenamiento local, la desconexión y la posterior recuperación del envío acordados en ADR-0005 son comportamientos a representar en la simulación, no prestaciones de hardware verificadas.
- La aplicación reproduce una misión simulada en el tiempo, con ubicaciones, lecturas, batería y hallazgos que evolucionan según una secuencia coherente y reiniciable. Debe permitir representar recorrido normal, hallazgo agronómico y corte de conexión con posterior recepción de registros pendientes.
- En su aclaración de la ronda 10, el usuario confirmó el análisis y la consulta mediante una integración real de TanStack AI con la API de OpenAI, sobre datos emitidos por la misión simulada, y la representación demostrativa del agente de WhatsApp. La distinción entre fuente simulada, análisis real y canal simulado se registra en ADR-0007.
- Las decisiones posteriores fijan el estado canónico compartido y la invocación de IA ante consultas/eventos relevantes en ADR-0008, y la coordinación de la simulación mediante DO en ADR-0010. Los contratos concretos de consulta, la cadencia del escenario y los límites de contexto quedan como detalles que debe precisar la spec; no se sustituye implícitamente el análisis real por respuestas guionadas.
- Esto delimita la demo actual; no modifica la visión comercial de monitoreo mediante una flota ni convierte la simulación en validación del producto en campo.
