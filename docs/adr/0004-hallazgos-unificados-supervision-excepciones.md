# Reunir la evidencia del hallazgo y supervisar por excepciones

Estado: aceptado por el usuario en Q1 y Q2 de la ronda 5; alcance de Q3 corregido según su aclaración posterior.

Cada hallazgo reúne imagen, ubicación, fecha y hora, rover de origen, motivo de alerta y mediciones asociadas disponibles, indicando cuándo y dónde se obtuvieron y haciendo explícitas las faltantes o inválidas. La supervisión agronómica es por excepciones, con avisos de hallazgos que requieren revisión y estado de misión consultable, para ampliar la capacidad del agrónomo sin obligarlo a observar continuamente toda la flota.

## Consecuencias

- El puntaje del análisis visual, si se utiliza, acompaña la evidencia y no equivale a un diagnóstico confirmado.
- La presentación conjunta de imágenes y lecturas no debe atribuirles simultaneidad ni validez que no tengan.
- Las solicitudes de repetir tomas o ampliar sectores se posponen por la complejidad de su operatoria: [backlog #2](https://github.com/JPGallegos1/agrover/issues/2).
- La referencia del usuario al ID de un rover y a una acción X fue ilustrativa de esa complejidad; no establece selección por ID, comandos, teleoperación ni otros controles del MVP.
- La evidencia visual prevista son imágenes capturadas en el momento. El usuario aclaró que no se planteó grabación ni transmisión de video como requisito.
- La continuidad de una misión predefinida, la conservación y el envío posterior de observaciones durante cortes de conexión se acordaron como objetivo en ADR-0005. La frecuencia de actualización, los controles de misión y las condiciones locales de detención del rover siguen abiertos.
