# Agrover: tres candidatos para el primer escenario de monitoreo

**Fecha local:** 2026-11-14 (fecha de referencia solicitada).  
**Propósito:** hechos para la próxima ronda de grilling; investigación documental, sin implementación.  
**Base terminológica:** `GLOSSARY.md`. Agrover es el servicio; T.A.T.U. es cada rover; RoVertito asiste al análisis; el ingeniero agrónomo valida los hallazgos y decide si corresponde intervenir.

## Conclusión breve

Hay sustento argentino para discutir tres candidatos: **raspado foliar compatible con cogollero en maíz vegetativo temprano; roído/defoliación compatible con medidora en soja vegetativa; y presencia de pulgones en el envés de trigo joven, con pulgón verde como especie candidata**. Ninguna fuente consultada demuestra que una cámara de rover detecte esos indicios con desempeño suficiente o que una pasada lateral cumpla un procedimiento agronómico.

**Recomendación condicional —inferencia, no elección de cultivo—:** evaluar primero la observabilidad del daño externo en maíz; después, la del daño foliar en soja; dejar trigo/pulgón verde en tercer lugar por el tamaño del insecto y su ubicación habitual en el envés. El orden se sostiene sólo si hay acceso transitable, imágenes útiles y contraste manual en las mismas plantas. Si el cogollo/las hojas de maíz quedan fuera de vista y los folíolos de soja sí son observables, corresponde invertir los dos primeros.

Se mantiene la visión **multicultivo**. El primer escenario sigue abierto. Cámaras laterales o 360°, geometría, autonomía y sensores de humedad/temperatura/conductividad siguen por validar; sus etiquetas y modelos no están confirmados. No se supone manipulación de plantas por T.A.T.U. ni aplicación de productos.

## 1. Comparación de los tres candidatos

En esta tabla, **hecho** remite a una fuente; **inferencia** expresa una hipótesis de observabilidad o una delimitación propuesta para Agrover. Los estadios del cultivo no deben confundirse con los estadios larvales del insecto.

| Cultivo y candidato único | Estadio / ventana con respaldo | Evidencia visual y lugar de inspección | Lo que la cámara a bordo no acredita |
|---|---|---|---|
| **Maíz — raspado foliar compatible con oruga cogollera, *Spodoptera frugiperda*.** | **Hecho:** INTA Marcos Juárez documentó daño y orugas en V2–V4 en siembras de la segunda quincena de diciembre de la campaña 2017/18; también un registro en V4 en maíz temprano. Son observaciones locales, no un calendario nacional [F2, pp. 40 y 42]. **Propuesta:** discutir V2–V4 como ventana inicial de observación, sujeta al lote. | **Hecho:** raspado de hojas, larvas vivas e inspección del cogollo; la alimentación ocurre en su interior [F1]. **Inferencia:** priorizar hojas desplegadas próximas al cogollo que realmente entren en el encuadre. Una larva sólo constituye evidencia directa de insecto si aparece con detalle suficiente; el raspado solo no identifica especie ni actividad actual. | **Hecho:** INTA recomienda **abrir cogollos** para verificar afectación/larvas [F1]. Un estudio inspeccionó tallo y ambas caras de las hojas y **cortó al ras del suelo** las plantas con daño para buscar larvas [F2, pp. 40–41]. Una pasada no acredita apertura, corte, visión del interior ni revisión de ambas caras. |
| **Soja — roído/defoliación compatible con oruga medidora, *Rachiplusia nu*.** | **Hecho:** INTA Balcarce registró larvas desde estados vegetativos en soja no Bt y refugios, con aumento de abundancia al desarrollarse el cultivo [F3, p. 22]. **Propuesta:** soja vegetativa con folíolos accesibles; las fuentes usadas no justifican inventar un intervalo V específico como ventana óptima para un rover. | **Hecho:** larvas pequeñas producen roído; las avanzadas consumen tejido dejando nervaduras [F3, p. 21]. SINAVIMO describe comienzo general en hojas inferiores y estadios posteriores hacia el ápice: es una ficha multihospedante que incluye soja, no una cuantificación vertical específica de un lote sojero [F4]. Revisar folíolos inferiores, medios y superiores tiene antecedente de campo en soja [F5, p. 3]. **Inferencia:** registrar daño de los folíolos expuestos, sin atribuirlo automáticamente a medidora. | **Hecho:** el muestreo con **paño vertical** incluye sacudir plantas y contar insectos desprendidos; el trabajo de UNRC también tomó folíolos de distintos estratos para estimar defoliación [F5, p. 3]. INTA utilizó paño y análisis del material colectado [F3, p. 22]. Una imagen lateral no realiza ese muestreo, no cuenta larvas ocultas ni estima por sí sola la defoliación de toda la planta/lote. |
| **Trigo — presencia de pulgones en envés, con *Schizaphis graminum* (pulgón verde de los cereales) como especie candidata.** | **Hecho:** INTA ubica la especie desde emergencia hasta encañazón, con mayores daños en plántula [F6, p. 2]. **Propuesta:** concentrar la discusión inicial en emergencia–macollaje, dentro de esa ventana y con acceso por validar. No se traslada a esta especie el período crítico de otros pulgones del trigo. | **Hecho:** suele ubicarse en el **envés de las hojas**; las hojas pueden tornarse cloróticas y aparecer manchones amarillos [F6, p. 2]. SINAVIMO describe un cuerpo de 1,7–2,0 mm y caracteres morfológicos de identificación [F7, “Descripción biológica”]. **Inferencia:** el blanco fuerte sería insecto/colonia efectivamente visible; amarillamiento solo es un indicio inespecífico. Ver un pulgón tampoco confirma la especie. | **Inferencia geométrica basada en su ubicación:** si el envés no queda naturalmente expuesto, hay que mover/girar la hoja para revisarlo; no se supone que T.A.T.U. pueda hacerlo. INTA recomienda recorrer y muestrear plantas para determinar pulgones por planta [F6, p. 13]; observar un solo costado no acredita ese recuento ni la revisión de la planta. |

### Maíz: separar daño externo de presencia confirmada

- **Hecho especialmente pertinente:** el seguimiento de INTA encontró plantas con perforaciones o raspado **sin hallar la oruga alimentándose dentro del cogollo** [F2, p. 41]. Por tanto, daño observado no equivale siquiera a larva presente en ese momento, menos aún a diagnóstico automático.
- **Alcance de la manipulación:** abrir cogollo está explícitamente recomendado en [F1]. El corte al ras pertenece al método de un estudio concreto [F2], no se convierte aquí en requisito universal de todo monitoreo. La extracción de plantas para observar la base del tallo también aparece en ese trabajo, pero para un comportamiento inusual de barrenado, **fuera del candidato de raspado foliar** [F2, pp. 42–44]. No se presupone extracción de plantas para este escenario.
- **Validación inmediata propuesta —inferencia—:** contrastar el registro externo de las mismas plantas con inspección agronómica del cogollo y verificación de larvas. Incluir plantas con raspado sin larva y plantas sin señal visible permite distinguir hallazgo útil, daño antiguo/otra causa y omisiones. No atribuir una especie a cada raspado por asociación.

### Soja: daño observable y muestreo de insectos son evidencias distintas

- **Hecho:** [F3] aporta evidencia de presencia desde vegetativo y describe el daño, pero sus resultados históricos en soja Bt/no Bt no prueban la situación de todas las tecnologías ni campañas actuales. No se usa la condición Bt para asumir ausencia de plaga.
- **Límite de acceso:** el daño de un folíolo expuesto puede documentarse sin manipularlo. Para buscar insectos en superficies ocultas podría ser necesario apartar o girar hojas; esto es una **inferencia de acceso**, no una operación acreditada del rover. El paño exige sacudida; no exige extraer la planta completa. El muestreo de folíolos de [F5] tampoco se acredita por fotografiar hojas desde el entresurco.
- **Validación inmediata propuesta —inferencia—:** comparar imágenes de folíolos identificables con observación manual del daño, y contrastar presencia/identidad de larvas mediante muestreo agronómico. Una pérdida de tejido no distingue por sí sola medidora de otros agentes ni demuestra población activa. Las larvas más grandes pueden ser más evidentes, pero su visibilidad no prueba detección temprana: los estadios avanzados causan la mayor parte del consumo descrito [F3, p. 21].

### Trigo: insecto pequeño y superficie habitualmente oculta

- **Hecho:** la guía INTA diferencia especie, localización y ventana [F6, p. 2]. Esos datos, junto con el tamaño informado por SENASA [F7], hacen que resolver detalle y envés sea central; el color amarillo del cultivo no sustituye la búsqueda del insecto.
- **Límite de manipulación:** revisar el envés puede requerir girar hojas; no surge de las fuentes citadas la necesidad de abrir un cogollo o extraer la planta para este candidato. Esto no demuestra que la inspección completa pueda hacerse sin tocar la planta.
- **Validación inmediata propuesta —inferencia—:** cotejar las imágenes con revisión manual del envés y determinación agronómica de presencia e identidad. Si sólo se registra clorosis, el hallazgo debe conservar esa descripción, sin convertirse en “pulgón verde confirmado” ni en diagnóstico de virosis. Que la especie sea vector [F7] no permite inferir infección a partir de verla.

## 2. Humedad, temperatura y conductividad del suelo

**Conclusión de alcance:** pueden acompañar un hallazgo como **contexto medido**, una vez verificados instrumento, magnitud, unidades, profundidad, calibración, contacto con el suelo y momento. El corpus consultado no valida que las lecturas del equipamiento aún no identificado de Agrover diagnostiquen o predigan los tres candidatos.

| Variable | Hecho respaldado | Interpretación admisible y límite para Agrover |
|---|---|---|
| **Humedad del suelo** | INTA describe usos para seguimiento del agua/riego y advierte, en un sensor capacitivo concreto, que la calibración por sitio es esencial por sensibilidad a salinidad y otras propiedades del suelo [F10]. Es un ejemplo metodológico externo, **no la identificación del sensor de T.A.T.U.** | **Inferencia:** contexto hídrico local, si la medición está validada. No demuestra presencia, especie, densidad ni causa de daño. No se identifica humedad de suelo con humedad relativa del aire o del follaje, ni se asignan prestaciones del ejemplo INTA al dispositivo desconocido. |
| **Temperatura del suelo** | INTA estudió el efecto de temperatura y alimento sobre *R. nu* usando cámaras de cría con condiciones controladas [F9, p. 29]; recomienda considerar ascensos térmicos para ajustar el monitoreo mediante paño [F9, resumen]. | **Inferencia:** una temperatura de suelo válida aporta contexto de ese punto y profundidad. El experimento no valida reemplazar la temperatura experimentada por insectos del follaje con una lectura de suelo; tampoco una lectura aislada produce una predicción de infestación. Se debe confirmar incluso qué medio mide el sensor disponible. |
| **Conductividad eléctrica (CE)** | INTA/UNLPam la define como información **indirecta e inespecífica**. Depende de la temperatura; distingue el método normalizado sobre extracto de pasta saturada de otras preparaciones [F8, pp. 17–18]. | **Inferencia:** registrar únicamente una medición con método conocido. No asumir que la salida del sensor sea CE de extracto, CE aparente u otra magnitud. No diagnosticar plagas, salinidad ni fertilidad con CE sola del dispositivo desconocido. La CE de una solución/extracto puede informar sobre sales bajo su método; esa relación no habilita trasladar sus referencias directamente a una sonda de campo sin caracterización. |

Las fichas de SENASA describen condiciones ambientales predisponentes para las especies [F4, F7], pero **asociación ambiental no equivale a un modelo predictivo validado**, ni acredita que humedad/temperatura/CE del suelo sean suficientes. La CE tampoco identifica qué nutrientes o sales producen la señal: no es un análisis de fertilidad completo [F8, definición de CE; inferencia sobre suficiencia diagnóstica].

## 3. Priorización condicional y decisiones listas para grilling

### Orden propuesto de evaluación de observabilidad

1. **Maíz / raspado compatible con cogollero / V2–V4.** Primera prioridad documental: hay una señal externa descrita, observaciones argentinas en esa ventana y un contraste manual explícito del interior. **Condición:** que el registro a bordo permita ver el raspado de las hojas pertinentes y asociarlo con la planta luego inspeccionada. No se promete ver la larva dentro del cogollo.
2. **Soja / roído-defoliación compatible con medidora / vegetativo.** Segunda prioridad: el daño externo puede ser registrable y existe antecedente de muestreo para contrastarlo. **Condición:** que se vean folíolos de interés pese a superposición/oclusiones y que la comparación manual separe daño e insecto. Puede pasar al primer lugar si ofrece mejor acceso real que maíz.
3. **Trigo / pulgón verde como candidato / emergencia–macollaje.** Tercera prioridad: requiere resolver insectos pequeños, habitualmente en envés. **Condición:** demostrar detalle y acceso a esa superficie sin adjudicar al rover una manipulación inexistente. Si sólo hay vistas generales de amarillamiento, no satisface la observación de pulgones planteada.

Todo este orden es **inferencia de observabilidad y posibilidad de validar**, no ranking de importancia económica, prevalencia nacional o conveniencia comercial. “Monitoreo temprano” conserva el sentido del glosario: indicios dentro de una ventana útil para el agrónomo; no detección garantizada antes del daño.

### Decisiones que ya tienen base para discutir

- **Qué observación se intenta:** los tres candidatos quedan formulados como cultivo + hallazgo buscado + ventana, con separación entre daño, insecto visible e identificación de especie.
- **Qué puede respaldar un hallazgo:** evidencia visual georreferenciada para revisión; las mediciones asociadas sólo cuando sean válidas y se conozca su relación temporal/espacial con la imagen. Ni RoVertito ni la cantidad de datos sustituyen la validación del ingeniero agrónomo.
- **Cómo contrastar utilidad en el primer escenario:** comparar observaciones de las mismas plantas o unidades de muestreo con inspección agronómica; distinguir presencia de daño, presencia de insecto e identidad. Una pasada lateral o 360° no se toma como equivalente al procedimiento de muestreo publicado.
- **Qué afirmación sensórica está sustentada:** contexto potencial; no diagnóstico/predicción de plagas ni salinidad/fertilidad a partir de CE sola del equipo sin identificar.

### Abiertos y bloqueos concretos

- **Sin bloqueo bibliográfico para proponer los tres candidatos:** hay fuentes primarias institucionales argentinas para daño/insecto, ventana y limitaciones de inspección. Los resultados locales no se generalizan a todos los lotes argentinos.
- **Bloqueo de selección definitiva:** no hay aquí datos propios de campo sobre observabilidad, contraste con inspección manual, oportunidad agronómica o capacidad de circulación de T.A.T.U. en estas ventanas. No se encontró en el corpus validación de una pasada rover para estos candidatos.
- **Geometría/cámara por validar:** separación y disposición real de hileras, altura del blanco y del montaje, distancia de trabajo, resolución efectiva sobre daño/insecto, enfoque, iluminación, movimiento y oclusiones. Ninguna de estas magnitudes se deduce de elegir un cultivo, ni se resuelve por llamar “360°” a una cámara.
- **Operación/autonomía por validar:** transitabilidad sin daño al cultivo, sectores observados frente a no observados, recorrido y duración posibles, y retorno al hallazgo para completar evidencia. Sin cifras de cobertura, velocidad, frecuencia o batería inventadas.
- **Sensores por identificar y verificar:** etiquetas/modelos, variable y medio realmente medidos, principio y método de CE, unidades, profundidad/volumen de medición, calibración, compensación térmica y contacto/inserción. No se presupone que una medición de suelo se obtenga sin detenerse o sin contacto.
- **Precisión de ventana pendiente:** el antecedente de soja respalda “vegetativo”, no una ventana V óptima para el rover. V2–V4 en maíz es una propuesta apoyada en observaciones locales, no un protocolo nacional. La frecuencia y el diseño de muestreo siguen siendo definición agronómica.

Estos pendientes delimitan la próxima conversación; no constituyen una ampliación a más cultivos, más plagas o un programa de estudio a largo plazo. No se reproducen umbrales de intervención porque no son necesarios para comparar observabilidad.

## 4. Fuentes primarias y localizadores

Los buscadores se utilizaron sólo para localizar documentos. Las afirmaciones anteriores se apoyan en los textos institucionales siguientes, no en resúmenes de buscadores ni republicaciones periodísticas. En PDF se indica la página impresa y, cuando difiere, la posición dentro del archivo.

**[F1] INTA Reconquista — “Alerta por ataques tempranos del gusano cogollero en maíz”, 2025-10-31.** Diego Szwarc. Localizadores: recomendación de observar raspado y larvas vivas; alimentación en interior del cogollo; párrafo que aconseja abrir cogollos. El contexto es norte de Santa Fe, no una alerta nacional vigente para el lote de Agrover.  
https://www.argentina.gob.ar/noticias/alerta-por-ataques-tempranos-del-gusano-cogollero-en-maiz

**[F2] Balbi, E.; Flores, F.; Maury, M. — INTA EEA Marcos Juárez, “Monitoreo de la oruga cogollera en cultivos de maíz. Campaña 2017/18”, julio 2018.** Información de Actualización Técnica en Línea n.º 11. Localizadores: p. 40 (V4 y método); p. 41 (haz/envés, corte y daño sin larva); p. 42 (V2–V4 y extracción para comportamiento inusual); p. 44 (carácter no frecuente de ese comportamiento). Posiciones PDF 1, 2, 3 y 5. No se utiliza el artículo siguiente incluido al final del archivo.  
Ficha: https://repositorio.inta.gob.ar/handle/20.500.12123/3054  
PDF: https://repositorio.inta.gob.ar/bitstream/handle/20.500.12123/3054/INTA_CRCordoba_EEAMarcosJuarez_Balbi_E_monitoreo_oruga_cogollera_cultuvos_maiz.pdf?sequence=1&isAllowed=y

**[F3] Martiarena, D.; Carmona, D.; López, R.; Tulli, M. C. — Unidad Integrada INTA Balcarce–FCA UNMdP, “Manejo de la Resistencia y Control Biológico Natural de Rachiplusia nu en soja RR2 (Bt)”, marzo–abril 2021.** Visión Rural n.º 136, pp. 20–24. Localizadores: p. 21 (morfología larval y daño por estadio); p. 22 (muestreo con paño, material analizado en laboratorio y larvas desde vegetativo en soja no Bt/refugios). Posiciones PDF 2 y 3.  
Ficha: https://repositorio.inta.gob.ar/handle/20.500.12123/9188  
PDF: https://repositorio.inta.gob.ar/bitstream/handle/20.500.12123/9188/INTA_CRBsAsSur_EEABalcarce_Matiarena_DA_Manejo_resistencia_control_biol%C3%B3gico.pdf?sequence=1&isAllowed=y

**[F4] SENASA, SINAVIMO — ficha “Rachiplusia nu”, sin fecha editorial visible.** Localizadores: “Cultivos / Órgano afectado” (incluye *Glycine max*: hojas); “Descripción biológica”; “Signos y síntomas / Daños” (distribución general en planta y alimentación); “Condiciones predisponentes”. Ficha técnica multihospedante, no ensayo de cámara ni de sensores.  
https://www.sinavimo.gob.ar/plaga/rachiplusia-nu

**[F5] Espamer, Bruno Emanuel — Universidad Nacional de Río Cuarto, “Monitoreo de plagas en soja”, 2016.** Trabajo de grado/práctica profesional; lotes próximos a Río Cuarto, campaña 2013/14. Localizador: “Descripción de las tareas realizadas”, p. 3, posición PDF 13: paño vertical, sacudida de plantas, recuento, muestreo de folíolos de tres estratos. Es antecedente metodológico local, no protocolo universal ni validación de imágenes de rover.  
Ficha: https://repodigital.unrc.edu.ar/items/04df504f-cdb0-44a8-8420-c43a14e307b0  
PDF: https://repodigital.unrc.edu.ar/bitstreams/079e2393-9486-487b-a80c-1c060ceecc74/download

**[F6] Vitti Scarel, D.; Almada, M. S.; Szwarc, D. E. — INTA EEA Reconquista, “Insectos en el cultivo de trigo. Guía ilustrada”, diciembre 2021.** Localizadores: p. 2, posición PDF 3, apartado específico “Pulgón verde de los cereales” (emergencia–encañazón, plántula, envés y clorosis); p. 13, posición PDF 14, “Manejo integrado de plagas en el trigo” (recorrido y muestreo de plantas). No confundir el párrafo general sobre pulgones con la ventana específica de *S. graminum*.  
Ficha: https://repositorio.inta.gob.ar/handle/20.500.12123/16928  
PDF: https://repositorio.inta.gob.ar/bitstream/handle/20.500.12123/16928/INTA_CRSantaFe_EEAReconquista_Vitti_D_Insectos_en_el_cultivo_de_trigo_guia_ilustrada_3.pdf?sequence=1&isAllowed=y

**[F7] SENASA, SINAVIMO — ficha “Schizaphis graminum”, sin fecha editorial visible.** Localizadores: “Cultivos / Órgano afectado” (incluye *Triticum aestivum*); “Descripción biológica” (tamaño y caracteres); “Signos y síntomas / Daños” (plántula–encañazón y vector de virus); “Condiciones predisponentes”.  
https://www.sinavimo.gob.ar/plaga/schizaphis-graminum

**[F8] Iturri, A.; Kloster, N.; Beroisa, C.; Álvarez, C.; Isasti, J.; Díaz-Zorita, M. — UNLPam / INTA Anguil y colaboradores, “¿Qué medimos cuando analizamos la conductividad eléctrica de aguas y suelos?”, septiembre 2022.** Notas Agrícolas Pampeanas n.º 6, pp. 17–22, editorial Facultad de Agronomía UNLPam. Localizadores: introducción y secciones 1–2, p. 17/posición PDF 1 (inespecificidad, definición y dependencia térmica); sección 4, p. 18/posición PDF 2 (extracto de pasta saturada y diferencias de preparación). El repositorio presenta variantes ortográficas del apellido Beroisa.  
Ficha: https://repositorio.inta.gob.ar/handle/20.500.12123/13256  
PDF: https://repositorio.inta.gob.ar/bitstream/handle/20.500.12123/13256/INTA_CR_LaPampa-SanLuis_EEAAnguil_Kloster_N._Qu%C3%A9%20medimos%20cuando%20analizamos%20la%20conductividad%20el%C3%A9ctrica%20de%20aguas.pdf?sequence=1&isAllowed=y

**[F9] Saluso, A.; Trumper, E. V.; Pereyra, P.; Cuatrin, A. — INTA EEA Paraná, “Incidencia de la temperatura y del alimento en el desarrollo de la ‘oruga medidora’ Rachiplusia nu”, 2023.** Serie Extensión INTA Paraná n.º 91. Localizadores: resumen institucional (temperatura/alimento y monitoreo con paño); p. 29/posición PDF 3 (larvas en recipientes, cámaras de cría y condiciones controladas). No es calibración de un predictor basado en temperatura de suelo.  
Ficha: https://repositorio.inta.gob.ar/handle/20.500.12123/16513  
PDF: https://repositorio.inta.gob.ar/bitstream/handle/20.500.12123/16513/INTA_CREntreRios_EEAParana_Saluso_A_Incidencia_temperatura_alimento_desarrollo_oruga_medidora.pdf?sequence=1&isAllowed=y

**[F10] INTA Catamarca — “Sensor de Humedad de Suelo B01”, sin fecha editorial visible.** Localizadores: “Problemas o necesidades que resuelve” (agua/riego) y “Propuesta” (calibración específica por sitio y sensibilidad a propiedades del suelo). Se cita exclusivamente como evidencia de cautelas de medición; **no confirma marca, modelo, etiqueta, principio de funcionamiento ni prestaciones de los sensores disponibles en Agrover**.  
https://www.argentina.gob.ar/inta/tecnologias/sensor-de-humedad-de-suelo-b01
