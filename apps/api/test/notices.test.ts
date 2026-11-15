import type {
  ListNoticesResponse,
  MissionNotice,
  MissionRunDetail,
} from '@agrover/contracts';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';
import { DEMO_EVIDENCE_VISIBLE_DAMAGE_ID } from '../src/evidence/catalog';
import {
  DEMO_CONTINGENCY_STEP_INDEX,
  DEMO_DAMAGE_STEP_INDEX,
} from '../src/simulation/demo-notices';

const origin = 'http://127.0.0.1:5173';

type CoordinatorStorage = {
  get: <T>(key: string) => Promise<T | undefined>;
  put: (key: string, value: unknown) => Promise<void>;
  getAlarm: () => Promise<number | null>;
  setAlarm: (due: number) => Promise<void>;
};

async function createRun(): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request('https://example.com/runs', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ scenarioKey: 'demo-default' }),
    }),
  );
  expect(response.status).toBe(201);
  return (await response.json()) as MissionRunDetail;
}

async function startRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/start`, {
      method: 'POST',
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

async function getRun(runId: string): Promise<MissionRunDetail> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionRunDetail;
}

async function listNotices(runId: string): Promise<ListNoticesResponse> {
  const response = await exports.default.fetch(
    new Request(`https://example.com/runs/${encodeURIComponent(runId)}/notices`, {
      headers: { Origin: origin },
    }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as ListNoticesResponse;
}

async function getNotice(runId: string, noticeId: string): Promise<MissionNotice> {
  const response = await exports.default.fetch(
    new Request(
      `https://example.com/runs/${encodeURIComponent(runId)}/notices/${encodeURIComponent(noticeId)}`,
      { headers: { Origin: origin } },
    ),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as MissionNotice;
}

function stubFor(runId: string) {
  return env.MISSION_RUN.get(env.MISSION_RUN.idFromName(runId));
}

async function withCoordinatorStorage(
  runId: string,
  fn: (storage: CoordinatorStorage) => Promise<void>,
): Promise<void> {
  const stub = stubFor(runId);
  await runInDurableObject(stub as never, async (_instance, state) => {
    await fn(state.storage as unknown as CoordinatorStorage);
  });
}

async function drainAlarms(runId: string, max = 40): Promise<number> {
  const stub = stubFor(runId);
  let ran = 0;
  for (let i = 0; i < max; i += 1) {
    await withCoordinatorStorage(runId, async (storage) => {
      const checkpoint = await storage.get<{
        startedAtWallMs: number;
        stepWallMs: number;
        roverCount: number;
        localConfirmedSequence: number;
        sourceSequence?: number;
        totalSequences: number;
      }>('checkpoint');
      if (!checkpoint) {
        return;
      }
      const source = checkpoint.sourceSequence ?? checkpoint.localConfirmedSequence;
      const stepsDone = Math.floor(source / checkpoint.roverCount);
      checkpoint.startedAtWallMs = Date.now() - stepsDone * checkpoint.stepWallMs;
      await storage.put('checkpoint', checkpoint);
      if ((await storage.getAlarm()) == null) {
        await storage.setAlarm(Date.now() + 25);
      }
    });

    const didRun = await runDurableObjectAlarm(stub as never);
    if (!didRun) {
      break;
    }
    ran += 1;

    const detail = await getRun(runId);
    if (detail.status === 'completed') {
      break;
    }
  }
  return ran;
}

describe('Hallazgos y contingencias (comportamiento público T3)', () => {
  it('el escenario produce un indicio de daño visible y una contingencia técnica', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const listed = await listNotices(created.runId);
    expect(listed.runId).toBe(created.runId);

    const kinds = new Set(listed.notices.map((notice) => notice.kind));
    expect(kinds.has('visible_damage_indication')).toBe(true);
    expect(kinds.has('technical_contingency')).toBe(true);

    for (const notice of listed.notices) {
      expect(notice.presentationNote.length).toBeGreaterThan(0);
      // No se presentan como diagnósticos de campo / especies identificadas.
      expect(notice.presentationNote.toLowerCase()).not.toContain('especie identificada');
      expect(notice.alertReason.length).toBeGreaterThan(0);
      expect(notice.roverId.length).toBeGreaterThan(0);
      expect(notice.position.latitude).toBeTypeOf('number');
      expect(notice.occurredAt.length).toBeGreaterThan(0);
    }

    // El guion fija los pasos; comprobar que alcanzamos ambos eventos del escenario.
    expect(DEMO_DAMAGE_STEP_INDEX).toBeLessThan(DEMO_CONTINGENCY_STEP_INDEX);
  });

  it('asocia evidencia, mediciones y destinatarios sin atribuir simultaneidad inexistente', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const listed = await listNotices(created.runId);
    const damage = listed.notices.find((notice) => notice.kind === 'visible_damage_indication');
    const contingency = listed.notices.find((notice) => notice.kind === 'technical_contingency');
    expect(damage).toBeTruthy();
    expect(contingency).toBeTruthy();
    if (!damage || !contingency) {
      return;
    }

    expect(damage.recipient).toBe('agronomist');
    expect(contingency.recipient).toBe('operations');

    expect(damage.evidence).toBeTruthy();
    expect(damage.evidence?.evidenceId).toBe(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID);
    expect(damage.evidence?.provenance).toBe('synthetic');
    expect(damage.evidence?.sourceNote.length).toBeGreaterThan(0);
    expect(damage.evidence?.contentPath).toContain('/evidence/');

    expect(damage.associatedMeasurements.length).toBeGreaterThan(0);
    expect(damage.measurementsAssociationNote.length).toBeGreaterThan(0);
    expect(damage.measurementsAssociationNote.toLowerCase()).toContain('simult');

    for (const reading of damage.associatedMeasurements) {
      expect(reading.observationId.length).toBeGreaterThan(0);
      expect(reading.capturedAt.length).toBeGreaterThan(0);
      expect(reading.position.latitude).toBeTypeOf('number');
      expect(['valid', 'missing', 'invalid']).toContain(reading.validity);
      if (reading.validity === 'valid') {
        expect(reading.value).toBeTypeOf('number');
      } else {
        expect(reading.value).toBeNull();
      }
      if (reading.unit) {
        expect(reading.unit.length).toBeGreaterThan(0);
      }
    }

    // Detalle por id canónico.
    const detail = await getNotice(created.runId, damage.noticeId);
    expect(detail.noticeId).toBe(damage.noticeId);
    expect(detail.evidence?.objectKey).toBe(damage.evidence?.objectKey);
  });

  it('expone el efecto de la contingencia (sector pendiente) sin exigir observación continua', async () => {
    const created = await createRun();
    await startRun(created.runId);
    await drainAlarms(created.runId);

    const listed = await listNotices(created.runId);
    const contingency = listed.notices.find((notice) => notice.kind === 'technical_contingency');
    expect(contingency).toBeTruthy();
    if (!contingency) {
      return;
    }

    expect(contingency.serviceEffect).toBeTruthy();
    expect(contingency.serviceEffect?.kind).toBe('pending_sector');
    expect(contingency.serviceEffect?.pendingSectorLabel?.length).toBeGreaterThan(0);
    expect(contingency.serviceEffect?.summary.toLowerCase()).toContain('pendiente');
  });

  it('sirve la evidencia por su referencia canónica (sin portal de uploads)', async () => {
    const response = await exports.default.fetch(
      new Request(`https://example.com/evidence/${encodeURIComponent(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID)}`, {
        headers: { Origin: origin },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/svg+xml');
    const body = await response.text();
    expect(body).toContain('Indicio de daño visible');
    expect(body).toContain(DEMO_EVIDENCE_VISIBLE_DAMAGE_ID);
  });

  it('no duplica avisos ante alarmas repetidas', async () => {
    const created = await createRun();
    await startRun(created.runId);

    // Avanzar hasta que exista al menos el indicio de daño.
    for (let i = 0; i < 40; i += 1) {
      await drainAlarms(created.runId, 1);
      const partial = await listNotices(created.runId);
      if (partial.notices.some((notice) => notice.kind === 'visible_damage_indication')) {
        break;
      }
    }

    const first = await listNotices(created.runId);
    expect(first.notices.some((notice) => notice.kind === 'visible_damage_indication')).toBe(true);
    const firstIds = first.notices.map((notice) => notice.noticeId).sort();
    const firstCount = first.notices.length;

    const stub = stubFor(created.runId);
    await withCoordinatorStorage(created.runId, async (storage) => {
      const checkpoint = await storage.get<{
        startedAtWallMs: number;
        localConfirmedSequence: number;
      }>('checkpoint');
      expect(checkpoint).toBeTruthy();
      if (!checkpoint) {
        return;
      }
      // Misma ventana temporal: una alarma repetida no inventa avisos nuevos.
      checkpoint.startedAtWallMs = Date.now();
      checkpoint.localConfirmedSequence = 0;
      await storage.put('checkpoint', checkpoint);
      await storage.setAlarm(Date.now() + 1_000);
    });
    expect(await runDurableObjectAlarm(stub as never)).toBe(true);

    const second = await listNotices(created.runId);
    expect(second.notices.length).toBe(firstCount);
    expect(second.notices.map((notice) => notice.noticeId).sort()).toEqual(firstIds);
  });
});
