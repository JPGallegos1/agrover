import type { MissionLinkState, MissionRunStatus } from '@agrover/contracts';

import type { MissionView } from './mission-views';

export function viewTitle(view: MissionView): string {
  switch (view) {
    case 'resumen':
      return 'Hola,';
    case 'mapa':
      return 'Mapa del lote';
    case 'flota':
      return 'Flota T.A.T.U.';
    case 'hallazgos':
      return 'Hallazgos';
    case 'alertas':
      return 'Alertas del equipo';
    case 'rovertito':
      return 'RoVertito';
    case 'clima':
      return 'Clima regional';
    case 'config':
      return 'Configuración';
    default:
      return 'Hola,';
  }
}

export function viewSubtitle(
  view: MissionView,
  status: MissionRunStatus | null,
  link: MissionLinkState | null,
): string {
  if (view === 'resumen') {
    if (link?.status === 'disconnected') {
      return 'Hay un corte de enlace. Revisá la última ubicación conocida.';
    }
    if (status === 'running') {
      return 'El recorrido del lote está en curso. Este es el resumen de hoy.';
    }
    if (status === 'completed') {
      return 'El rendimiento del lote es estable. Este es el resumen de hoy.';
    }
    if (status === 'paused') {
      return 'La misión está en pausa. Este es el resumen de hoy.';
    }
    return 'La misión está lista para iniciar. Este es el resumen de hoy.';
  }

  switch (view) {
    case 'mapa':
      return 'Recorridos confirmados, límite del lote y hallazgos sobre imagen satelital.';
    case 'flota':
      return 'Estado de cada rover, lecturas recientes y línea de tiempo de capturas.';
    case 'hallazgos':
      return 'Avisos agronómicos y contingencias técnicas para revisión del equipo.';
    case 'alertas':
      return 'Canal operativo del equipo: avisos recibidos y consultas al asistente.';
    case 'rovertito':
      return 'Asistente de la misión sobre registros ya recibidos del lote.';
    case 'clima':
      return 'Contexto NASA POWER de la zona: dato regional, no lectura del rover.';
    case 'config':
      return 'Identificadores técnicos y notas sobre la procedencia de los datos.';
    default:
      return '';
  }
}
