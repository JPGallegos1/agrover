import type { MissionRunStatus } from '@agrover/contracts';
import { mergeMissionStatus, missionStatusRank } from '@agrover/contracts';

export { mergeMissionStatus, missionStatusRank };

export function runStatusLabel(status: MissionRunStatus | null | undefined): string {
  switch (status) {
    case 'pending':
      return 'Pendiente';
    case 'running':
      return 'En curso';
    case 'paused':
      return 'Pausada';
    case 'completed':
      return 'Completada';
    case 'failed':
      return 'Fallida';
    default:
      return '—';
  }
}

export function roverStatusLabel(status: string): string {
  switch (status) {
    case 'active':
      return 'Operativo';
    case 'ready':
      return 'Listo';
    case 'idle':
      return 'In espera';
    case 'offline':
      return 'Sin enlace';
    default:
      return status;
  }
}
