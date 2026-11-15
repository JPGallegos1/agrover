import type {
  MissionAvailableContext,
  MissionNotice,
  MissionObservation,
  PowerRegionalContext,
} from '@agrover/contracts';

/**
 * Acceso a la fuente canónica de la plataforma (misma que el dashboard).
 * Lo implementa la API; RoVertito no habla con D1 directamente.
 */
export interface MissionDataAccess {
  getAvailableContext(): Promise<MissionAvailableContext>;
  getObservation(observationId: string): Promise<MissionObservation | null>;
  getNotice(noticeId: string): Promise<MissionNotice | null>;
  getPowerContext(): Promise<PowerRegionalContext | null>;
}
