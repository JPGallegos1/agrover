/**
 * Copy operativo en español del dashboard de campo.
 * Compatible con una futura adopción de catálogos i18n (#29): claves semánticas estables.
 */

export const FIELD_COPY = {
  homeTitle: 'Operaciones de campo',
  homeLede:
    'Supervisión de misiones de inspección con flota T.A.T.U. y asistencia de RoVertito.',
  newMission: 'Nueva misión',
  startMissionInspection: 'Iniciar misión de inspección',
  startingMission: 'Preparando…',
  startFailed: 'No se pudo iniciar la misión. Comprobá la conexión e intentá de nuevo.',
  startTraverse: 'Iniciar recorrido',
  startingTraverse: 'Iniciando…',
  newMissionAgain: 'Nueva misión',
  creatingMission: 'Creando…',
  live: 'En vivo',
  linkConnected: 'Enlace activo',
  linkDisconnected: 'Enlace cortado',
  reconnecting: 'Reconectando…',
  connected: 'conectado',
  teamAlertsTitle: 'Alertas del equipo · Agrover',
  teamAlertsSubtitle: 'Canal operativo del equipo',
  teamAlertsEmpty:
    'Todavía no hay avisos recibidos. Al avanzar la misión aparecerán hallazgos y contingencias.',
  rovertitoUnavailable:
    'RoVertito no está disponible en este momento. La misión y el tablero siguen operativos.',
  analysisUnavailable: 'Análisis de RoVertito no disponible por ahora',
  retryAnalysis: 'Reintentar análisis',
  evidenceCaption:
    'Imagen de referencia del hallazgo · indicio para revisión en campo (no es un diagnóstico)',
  climateTitle: 'Contexto climático regional (NASA POWER)',
  climateNote: 'Dato regional, no es una lectura del rover',
  aboutData: 'Acerca de estos datos',
  mapAttribution: 'Esri, Maxar, Earthstar Geographics',
  layerTrack: 'Recorrido',
  layerFindings: 'Hallazgos',
  layerClimate: 'Clima',
  lastKnown: 'Última ubicación conocida',
  confirmedOnly: 'Solo posiciones confirmadas',
} as const;
