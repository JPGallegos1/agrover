import type {
  MeasurementReading,
  MissionLinkState,
  MissionObservation,
  MissionRunDetail,
  MissionWsServerMessage,
} from '@agrover/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routeTree } from '../routeTree.gen';

const capturedAt = '2025-12-01T09:00:00.000Z';
const receivedAt = '2026-11-28T10:00:00.000Z';
const position = { latitude: -32.9, longitude: -60.7 };
const rover = { roverId: 'tatu-01', label: 'T.A.T.U.-01', status: 'ready' } as const;
const connected: MissionLinkState = {
  status: 'connected',
  lastReceivedAt: null,
  lastReceivedAgeMs: null,
  lastKnownByRover: [],
  pendingCaptureCount: 0,
  sourceSequence: 0,
};

function moisture(value: number | null, depthCm?: number): MeasurementReading {
  return {
    key: 'soil_moisture',
    label: 'Humedad del suelo',
    unit: '% vol',
    depthCm,
    value,
    validity: value === null ? 'missing' : 'valid',
  };
}

function sample(
  runId: string,
  sequence: number,
  measurements: MeasurementReading[],
): MissionObservation {
  return {
    runId,
    observationId: `obs:${runId}:${sequence}`,
    sequence,
    roverId: rover.roverId,
    capturedAt,
    receivedAt,
    delayedDelivery: sequence > 1,
    payload: {
      kind: 'rover_sample',
      provenance: 'synthetic',
      roverId: rover.roverId,
      roverLabel: rover.label,
      position: { ...position, latitude: position.latitude + sequence * 0.0001 },
      batteryPercent: 90,
      roverStatus: 'active',
      measurements,
      simulatedAt: capturedAt,
      stepIndex: sequence - 1,
    },
  };
}

class MissionSocketFixture extends EventTarget {
  static current: MissionSocketFixture;

  constructor() {
    super();
    MissionSocketFixture.current = this;
  }

  close() {}

  publish(message: MissionWsServerMessage) {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(message) }));
  }
}

function serveMission(
  runId: string,
  options: { legacy?: boolean; observations: MissionObservation[] },
) {
  const disconnected: MissionLinkState = {
    ...connected,
    status: 'disconnected',
    pendingCaptureCount: 1,
    sourceSequence: 2,
  };
  const scenario: MissionRunDetail['scenario'] = {
    key: 'demo-default',
    name: 'Escenario de demostración',
    crop: 'Soja',
    growthStage: 'Vegetativo',
    provenance: 'synthetic',
    zone: { ...position, label: 'Lote demostrativo' },
    period: { startDate: '2025-12-01', endDate: '2025-12-15' },
    parameters: (options.legacy ? [moisture(25)] : [moisture(25, 10), moisture(30, 20)]).map(
      ({ key, label, unit, depthCm }) => ({ key, label, unit, depthCm }),
    ),
  };
  const detail = (id: string): MissionRunDetail => ({
    runId: id,
    status: id === runId ? 'running' : 'pending',
    scenario,
    rovers: [rover],
    confirmedSequence: id === runId ? options.observations.length : 0,
    totalSequences: id === runId ? 12 : null,
    link: id === runId && options.observations.length === 1 ? disconnected : connected,
    createdAt: receivedAt,
    updatedAt: receivedAt,
  });

  vi.stubGlobal('WebSocket', MissionSocketFixture);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL) => {
      const [, , id, endpoint] = new URL(input).pathname.split('/');
      if (!id) return Response.json(detail('new-run'), { status: 201 });
      const { link, confirmedSequence, totalSequences } = detail(id);
      switch (endpoint) {
        case undefined:
          return Response.json(detail(id));
        case 'observations':
          return Response.json({
            runId: id,
            confirmedSequence,
            totalSequences,
            link,
            observations: id === runId ? options.observations : [],
          });
        case 'notices':
          return Response.json({ runId: id, link, notices: [] });
        case 'analyses':
          return Response.json({ runId: id, openaiConfigured: false, analyses: [] });
        default:
          return new Response(null, { status: 503 });
      }
    }),
  );
}

function openRun(runId: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`/runs/${runId}`] }),
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Humedad por profundidad en una ejecución de misión', () => {
  it('mantiene la escala al alternar capas y solo muestra puntos confirmados de la ejecución', async () => {
    const runId = 'live-run';
    const observations = [sample(runId, 1, [moisture(18, 10), moisture(32, 20)])];
    serveMission(runId, { observations });
    const original = openRun(runId);
    const recorrido = within(await screen.findByRole('region', { name: 'Recorrido' }));
    expect(recorrido.getByRole('button', { name: 'Recorrido' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(recorrido.queryByRole('list', { name: /Escala de humedad/ })).not.toBeInTheDocument();

    fireEvent.click(recorrido.getByRole('button', { name: '10 cm' }));
    const legend = recorrido.getByRole('list', { name: 'Escala de humedad (% vol)' });
    const ranges = legend.textContent;
    expect(ranges).toContain('0–<20');
    expect(ranges).toContain('40–100');
    expect(await recorrido.findByText('Lecturas válidas: 1')).toBeInTheDocument();
    expect(recorrido.getByText('Sin lectura válida: 0')).toBeInTheDocument();

    fireEvent.click(recorrido.getByRole('button', { name: '20 cm' }));
    expect(recorrido.getByRole('list', { name: 'Escala de humedad (% vol)' }).textContent).toBe(ranges);
    expect(recorrido.getByText('Zonas sin observaciones: sin marcas')).toBeInTheDocument();

    const late = sample(runId, 2, [moisture(23, 10), moisture(null, 20)]);
    observations.push(late);
    act(() => {
      MissionSocketFixture.current.publish({ type: 'observation', observation: late });
    });
    expect(await recorrido.findByText('Sin lectura válida: 1')).toBeInTheDocument();
    expect(recorrido.getByText('Lecturas válidas: 1')).toBeInTheDocument();
    expect(recorrido.getByText('Observaciones con entrega tardía: 1')).toBeInTheDocument();
    expect(recorrido.getByRole('list', { name: 'Escala de humedad (% vol)' }).textContent).toBe(ranges);

    original.unmount();
    openRun(runId);
    const reloaded = within(await screen.findByRole('region', { name: 'Recorrido' }));
    fireEvent.click(reloaded.getByRole('button', { name: '20 cm' }));
    expect(await reloaded.findByText('Sin lectura válida: 1')).toBeInTheDocument();
    const telemetry = within(screen.getByRole('region', { name: 'Estado y mediciones por rover' }));
    expect(telemetry.getByText('Humedad del suelo · 10 cm')).toBeInTheDocument();
    expect(telemetry.getByText('Humedad del suelo · 20 cm')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar (nueva ejecución)' }));
    expect(await screen.findByRole('button', { name: 'Iniciar simulación' })).toBeInTheDocument();
    const restarted = within(screen.getByRole('region', { name: 'Recorrido' }));
    expect(restarted.getByRole('button', { name: 'Recorrido' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(restarted.getByRole('button', { name: '20 cm' }));
    expect(restarted.getByText('Lecturas válidas: 0')).toBeInTheDocument();
    expect(restarted.getByText('Sin lectura válida: 0')).toBeInTheDocument();
  });

  it('conserva el recorrido y las lecturas históricas mientras la misión sigue en curso', async () => {
    const runId = 'legacy-run';
    serveMission(runId, { legacy: true, observations: [sample(runId, 1, [moisture(25)])] });
    openRun(runId);
    const recorrido = within(await screen.findByRole('region', { name: 'Recorrido' }));
    expect(
      recorrido.getByText('Esta ejecución no tiene capas de humedad por profundidad.'),
    ).toBeInTheDocument();
    expect(recorrido.queryByRole('button', { name: '10 cm' })).not.toBeInTheDocument();
    expect(
      recorrido.getByRole('img', { name: 'Recorrido confirmado de T.A.T.U.' }),
    ).toBeInTheDocument();
    const reading = await screen.findByText('Humedad del suelo');
    expect(reading.closest('li')).toHaveTextContent('Humedad del suelo (% vol): 25');
  });
});
