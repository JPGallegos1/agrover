import type {
  MissionAvailableContext,
  MissionNotice,
  MissionObservation,
  PowerRegionalContext,
} from '@agrover/contracts';
import type { MissionDataAccess } from '@agrover/rovertito';

import {
  getMissionAvailableContext,
  getMissionNotice,
  getMissionPowerContext,
  listMissionObservations,
  RunServiceError,
} from '../runs/service';

/**
 * Adaptador de herramientas RoVertito → servicios canónicos del dashboard.
 */
export function createMissionDataAccess(env: Env, runId: string): MissionDataAccess {
  let cachedContext: MissionAvailableContext | null = null;

  async function availableContext(): Promise<MissionAvailableContext> {
    if (!cachedContext) {
      cachedContext = await getMissionAvailableContext(env, runId);
    }
    return cachedContext;
  }

  return {
    async getAvailableContext() {
      return availableContext();
    },

    async getObservation(observationId: string): Promise<MissionObservation | null> {
      const context = await availableContext();
      if (!context.observationIds.includes(observationId)) {
        return null;
      }
      const listed = await listMissionObservations(env, runId, 0);
      return listed.observations.find((item) => item.observationId === observationId) ?? null;
    },

    async getNotice(noticeId: string): Promise<MissionNotice | null> {
      const context = await availableContext();
      if (!context.noticeIds.includes(noticeId)) {
        return null;
      }
      try {
        return await getMissionNotice(env, runId, noticeId);
      } catch (error) {
        if (error instanceof RunServiceError && error.status === 404) {
          return null;
        }
        throw error;
      }
    },

    async getPowerContext(): Promise<PowerRegionalContext | null> {
      const context = await availableContext();
      if (context.power) {
        return context.power;
      }
      try {
        const response = await getMissionPowerContext(env, runId);
        return response.power;
      } catch {
        return null;
      }
    },
  };
}
