export const siteEn = {
  skip: 'Skip to content',
  home: 'Agrover, home',
  sections: 'Sections',
  problemNav: 'Problem',
  howNav: 'How it works',
  demoNav: 'The demo',
  videoNav: 'Video',
  openDemo: 'Open the demo',
  openInteractive: 'Open the interactive demo',
  howAction: 'See how it works',
  service: 'Multi-crop monitoring service',
  heading: 'More fields observed, with the decision in the agronomist’s hands.',
  introBefore: 'Agrover combines a fleet of ground rovers',
  introBetween: ', georeferenced visual evidence and assistance from',
  introAfter:
    'so agronomists can recognize signs of pests or damage in time and decide what needs their attention.',
  simulationBefore: 'The demo is a',
  simulationWord: 'simulation',
  simulationAfter: ': it uses neither a physical rover nor field data.',
  realityLink: 'What is simulated and what is real',
  caption: 'Illustrative 3D animation of a T.A.T.U. in a soybean field. This is not field footage.',
  problemTag: 'The problem',
  problemHeading: 'Reaching every field in time does not scale',
  problemOne:
    'Manual inspections take time and limit how many fields can be observed and how often. A sign of pests or damage detected late may arrive when an agronomic decision is no longer useful.',
  problemTwo:
    'More data alone does not solve the problem: agronomists need to connect it to a specific observation, interpret it and decide what needs their review.',
  proposal: 'The proposal',
  rolesHeading: 'Who observes, who assists and who decides',
  observes: 'Observes',
  assists: 'Assists',
  decides: 'Decides',
  agronomist: 'Agronomist',
  roverRole:
    'Each ground rover in the fleet travels through accessible crop areas and collects georeferenced images with available measurements, identifying when and where they were obtained.',
  aiRole:
    'Agrover’s AI helps analyze observations, prioritize notifications and answer mission queries. Its response is an interpretation, not a diagnosis.',
  agronomistRole:
    'Defines what to observe, receives findings requiring review, validates evidence and decides whether follow-up or field intervention is warranted.',
  supervision: 'Supervision by exception',
  supervisionText:
    'Agronomists do not need to watch the entire route. They receive findings with an image, location, time, source rover and alert reason, and can check mission status when needed. Agrover handles technical fleet operations: deployment, maintenance, recovery and rover incidents, which are reported to the operations lead.',
  scope: 'Scope',
  cropsHeading: 'Designed for different crops',
  cropsOne:
    'Agrover has a multi-crop vision: it considers crops relevant to Argentina, such as maize, soybean and wheat, at stages compatible with rover movement and each inspection’s objective.',
  cropsTwo:
    'The demo uses an illustrative scenario. That scenario neither limits the product to one crop nor demonstrates its performance in others: each new scenario requires its own evaluation.',
  cropsThree:
    'The first intended result is to flag signs of visible damage for agronomic review, without identifying a causative species from those signs alone.',
  demoTag: 'The demo',
  demoHeading: 'What you will see in the dashboard',
  demoIntro:
    'A simulated mission that advances over time: T.A.T.U. routes, battery and readings, a sign of visible damage, a technical incident and a communication outage followed by receipt of pending observations.',
  provenance: 'Provenance of each part of the demo',
  part: 'Part',
  origin: 'Provenance',
  meaning: 'What it means',
  missionPart: 'Mission, positions, battery, measurements and findings',
  simulated: 'Simulated',
  missionMeaning: 'Coherent, restartable synthetic data; not from sensors or field operations.',
  aiPart: 'RoVertito queries and analysis',
  realAi: 'Real AI',
  aiMeaning: 'Real calls to an OpenAI model over the mission run’s simulated records.',
  weatherPart: 'Regional weather history',
  realPower: 'Real data · NASA POWER',
  weatherMeaning:
    'Temperature, humidity, wind and precipitation for the scenario’s area and period. Regional context: neither a rover measurement nor a forecast.',
  whatsappPart: 'WhatsApp notifications',
  simulatedChannel: 'Simulated channel',
  whatsappMeaning: 'A representation of the experience; no phone number or real message delivery.',
  videoTag: 'Demonstration video',
  videoHeading: 'How a T.A.T.U. would operate in the field',
  videoIntro:
    'A 3D animation illustrating the proposed rover operation. Independent of the dashboard: neither synchronized with the simulation nor footage of an operational rover. The cover background is an illustrative excerpt made with the T.A.T.U. 3D model.',
  videoPending: 'Video in preparation',
  videoPendingText:
    'The team is producing the full pitch video. Meanwhile, the interactive demo shows the complete workflow with simulated data.',
  videoLabel: '3D animation of the proposed T.A.T.U. operation',
  honesty: 'With transparency',
  limitsHeading: 'What this demo does not demonstrate',
  limitOne: 'There is no physical rover, real fleet or field testing.',
  limitTwo:
    'It does not demonstrate autonomous navigation, sensor calibration or detection accuracy.',
  limitThree: 'It does not identify pest species or confirm infestations.',
  limitFour: 'It does not measure input savings or commercial results.',
  limitFive:
    'It is functional validation of the proposed workflow, distinct from agronomic field validation.',
  closing: 'Try the complete workflow',
  closingText:
    'Create a run, follow the mission, review a finding and its evidence, and ask RoVertito what happened.',
  footer: 'Crop monitoring with ground rovers',
  footerMeta: 'Hackathon demo. Simulated mission data; NASA POWER weather context.',
};

export const siteEs: { [K in keyof typeof siteEn]: string } = {
  skip: 'Saltar al contenido',
  home: 'Agrover, inicio',
  sections: 'Secciones',
  problemNav: 'Problema',
  howNav: 'Cómo funciona',
  demoNav: 'La demo',
  videoNav: 'Video',
  openDemo: 'Abrir la demo',
  openInteractive: 'Abrir la demo interactiva',
  howAction: 'Ver cómo funciona',
  service: 'Servicio de monitoreo multicultivo',
  heading: 'Más lotes observados, con la decisión en manos del agrónomo.',
  introBefore: 'Agrover combina una flota de rovers terrestres',
  introBetween: ', evidencia visual georreferenciada y la asistencia de',
  introAfter:
    'para que el ingeniero agrónomo reconozca a tiempo indicios de plagas o daños y decida qué merece su atención.',
  simulationBefore: 'La demo es una',
  simulationWord: 'simulación',
  simulationAfter: ': no usa un rover físico ni datos de campo.',
  realityLink: 'Qué es simulado y qué es real',
  caption:
    'Animación 3D ilustrativa de un T.A.T.U. en un lote de soja. No es una grabación de campo.',
  problemTag: 'El problema',
  problemHeading: 'Recorrer cada lote a tiempo no escala',
  problemOne:
    'Las recorridas manuales consumen tiempo y limitan cuántos lotes se pueden observar y con qué frecuencia. Un indicio de plaga o daño detectado tarde puede llegar cuando la decisión agronómica ya no resulta útil.',
  problemTwo:
    'Recibir más datos no resuelve el problema por sí solo: el agrónomo necesita relacionarlos con una observación concreta, interpretarlos y decidir qué requiere su revisión.',
  proposal: 'La propuesta',
  rolesHeading: 'Quién observa, quién asiste y quién decide',
  observes: 'Observa',
  assists: 'Asiste',
  decides: 'Decide',
  agronomist: 'Ingeniero agrónomo',
  roverRole:
    'Cada rover terrestre de la flota recorre sectores transitables del cultivo y recoge imágenes georreferenciadas con las mediciones disponibles, indicando cuándo y dónde se obtuvieron.',
  aiRole:
    'La IA de Agrover ayuda a analizar las observaciones, priorizar avisos y responder consultas sobre la misión. Su respuesta es una interpretación, no un diagnóstico.',
  agronomistRole:
    'Define qué observar, recibe los hallazgos que requieren revisión, valida la evidencia y decide si corresponde hacer un seguimiento o intervenir en el campo.',
  supervision: 'Supervisión por excepciones',
  supervisionText:
    'El agrónomo no necesita mirar todo el recorrido. Recibe hallazgos con imagen, ubicación, momento, rover de origen y motivo de alerta, y puede consultar el estado de la misión cuando lo necesite. Agrover se ocupa de la operación técnica de la flota: despliegue, mantenimiento, recuperación y contingencias de los rovers, que se avisan al responsable operativo.',
  scope: 'Alcance',
  cropsHeading: 'Pensado para distintos cultivos',
  cropsOne:
    'La visión de Agrover es multicultivo: contempla cultivos relevantes en Argentina, como maíz, soja y trigo, en etapas compatibles con la circulación del rover y el objetivo de cada inspección.',
  cropsTwo:
    'La demo usa un escenario ilustrativo. Ese escenario no limita el producto a un cultivo ni acredita su desempeño en los demás: cada nuevo escenario requiere su propia evaluación.',
  cropsThree:
    'El primer resultado que se busca es señalar indicios de daño visible para que el agrónomo los revise, sin atribuirles por sí solos una especie causante.',
  demoTag: 'La demo',
  demoHeading: 'Qué vas a ver en el dashboard',
  demoIntro:
    'Una misión simulada que avanza en el tiempo: recorrido de los T.A.T.U., batería y lecturas, un indicio de daño visible, una contingencia técnica y un corte de comunicación con la posterior recepción de las observaciones pendientes.',
  provenance: 'Procedencia de cada parte de la demo',
  part: 'Parte',
  origin: 'Procedencia',
  meaning: 'Qué significa',
  missionPart: 'Misión, posiciones, batería, mediciones y hallazgos',
  simulated: 'Simulado',
  missionMeaning:
    'Datos sintéticos coherentes y reiniciables; no provienen de sensores ni de campo.',
  aiPart: 'Consultas y análisis de RoVertito',
  realAi: 'IA real',
  aiMeaning: 'Llamadas reales a un modelo de OpenAI sobre los registros simulados de la ejecución.',
  weatherPart: 'Antecedentes meteorológicos regionales',
  realPower: 'Dato real · NASA POWER',
  weatherMeaning:
    'Temperatura, humedad, viento y precipitación de la zona y el período del escenario. Es contexto regional: no es una medición del rover ni un pronóstico.',
  whatsappPart: 'Avisos por WhatsApp',
  simulatedChannel: 'Canal simulado',
  whatsappMeaning: 'Representación de la experiencia; no usa un número ni entrega mensajes reales.',
  videoTag: 'Video demostrativo',
  videoHeading: 'Cómo actuaría un T.A.T.U. en el campo',
  videoIntro:
    'Una animación 3D que ilustra la actuación propuesta del rover. Es una pieza independiente del dashboard: no está sincronizada con la simulación ni es una grabación de un rover operativo. El fondo de la portada es un fragmento ilustrativo hecho con el modelo 3D del T.A.T.U.',
  videoPending: 'Video en preparación',
  videoPendingText:
    'El equipo está produciendo el video completo del pitch. Mientras tanto, la demo interactiva muestra el flujo completo con datos simulados.',
  videoLabel: 'Animación 3D de la actuación propuesta de un T.A.T.U.',
  honesty: 'Con honestidad',
  limitsHeading: 'Qué no demuestra esta demo',
  limitOne: 'No hay un rover físico, una flota real ni pruebas de campo.',
  limitTwo: 'No acredita navegación autónoma, calibración de sensores ni precisión de detección.',
  limitThree: 'No identifica especies de plagas ni confirma infestaciones.',
  limitFour: 'No mide ahorros de insumos ni resultados comerciales.',
  limitFive:
    'Es una validación funcional del flujo propuesto, distinta de una validación agronómica en el campo.',
  closing: 'Probá el flujo completo',
  closingText:
    'Creá una ejecución, seguí la misión, revisá el hallazgo con su evidencia y consultale a RoVertito qué pasó.',
  footer: 'Monitoreo de cultivos con rovers terrestres',
  footerMeta: 'Demo de hackathon. Datos de misión simulados; contexto meteorológico de NASA POWER.',
};
