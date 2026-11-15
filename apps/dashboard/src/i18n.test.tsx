import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUiI18n, en, es, localeStorageKey } from '@agrover/ui-foundation';
import type { MissionRunDetail } from '@agrover/contracts';
import { routeTree } from './routeTree.gen';
import { demoCopy } from './lib/demo-copy';

const record: MissionRunDetail = {
  runId: 'run-123',
  status: 'pending',
  createdAt: '2026-11-15T12:00:00Z',
  updatedAt: '2026-11-15T12:00:00Z',
  scenario: {
    key: 'demo-default',
    name: 'Escenario de demostración',
    provenance: 'synthetic',
    crop: 'Soja',
    growthStage: 'Vegetativo',
    zone: {
      label: 'Lote demostrativo — Santa Fe (Argentina)',
      latitude: -32.9442,
      longitude: -60.6505,
    },
    period: { startDate: '2025-12-01', endDate: '2025-12-15' },
    parameters: [{ key: 'soil_moisture', label: 'Humedad del suelo', unit: '% vol' }],
  },
  rovers: [{ roverId: 'tatu-01', label: 'T.A.T.U.-01', status: 'ready' }],
};

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  document.head.innerHTML = '<meta name="description" content="">';
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => record }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function mount(path = '/') {
  const instance = createUiI18n(window, [initReactI18next]);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  render(
    <I18nextProvider i18n={instance}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return instance;
}

describe('dashboard localization', () => {
  it('switches with a keyboard-accessible select, persists and updates metadata', async () => {
    const user = userEvent.setup();
    await mount();
    expect(await screen.findByRole('button', { name: en.mission.create })).toBeTruthy();
    const control = screen.getByRole('combobox', { name: 'Language' });
    await user.tab();
    expect(document.activeElement).toBe(control);
    await user.selectOptions(control, 'es');
    expect(await screen.findByRole('button', { name: es.mission.create })).toBeTruthy();
    expect(document.documentElement.lang).toBe('es');
    expect(document.title).toBe(es.dashboard.title);
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      es.dashboard.description,
    );
    await waitFor(() => expect(localStorage.getItem(localeStorageKey)).toBe('es'));
    expect(createUiI18n(window).resolvedLanguage).toBe('es');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('localizes creation pending/error states without leaking provider diagnostics', async () => {
    let rejectRequest!: (reason: Error) => void;
    vi.mocked(fetch).mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectRequest = reject;
      }),
    );
    await mount();
    await userEvent.click(await screen.findByRole('button', { name: en.mission.create }));
    expect(await screen.findByRole('button', { name: en.mission.creating })).toHaveProperty(
      'disabled',
      true,
    );
    rejectRequest(new Error('Private diagnostic'));
    expect((await screen.findByRole('alert')).textContent).toBe(en.mission.createFailed);
    await userEvent.selectOptions(screen.getByRole('combobox'), 'es');
    expect(screen.getByRole('alert').textContent).toBe(es.mission.createFailed);
    expect(document.body.textContent).not.toContain('Private diagnostic');
  });

  it('creates/retrieves a run and localizes its projection without changing records or refetching', async () => {
    const original = JSON.stringify(record);
    await mount();
    await userEvent.click(await screen.findByRole('button', { name: en.mission.create }));
    expect(await screen.findByText(en.mission.demoCrop)).toBeTruthy();
    expect(screen.getByText(en.mission.soilMoisture)).toBeTruthy();
    expect(screen.getByText(en.mission.pending)).toBeTruthy();
    expect(document.title).toBe(en.mission.title);
    const calls = vi.mocked(fetch).mock.calls.length;
    expect(calls).toBe(2);
    await userEvent.selectOptions(screen.getByRole('combobox'), 'es');
    expect(await screen.findByText(es.mission.demoCrop)).toBeTruthy();
    expect(screen.getByText(es.mission.ready)).toBeTruthy();
    expect(document.title).toBe(es.mission.title);
    expect(vi.mocked(fetch).mock.calls.length).toBe(calls);
    expect(JSON.stringify(record)).toBe(original);
    expect(fetch).toHaveBeenCalledWith('http://127.0.0.1:8787/runs/run-123');
  });

  it('localizes mission loading and failed retrieval', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-AR']);
    let rejectRequest!: (reason: Error) => void;
    vi.mocked(fetch).mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectRequest = reject;
      }),
    );
    await mount('/runs/run-123');
    expect((await screen.findByRole('status')).textContent).toBe(es.mission.loading);
    rejectRequest(new Error('Offline'));
    expect((await screen.findByRole('alert')).textContent).toContain(es.mission.loadFailed);
  });

  it('presents a localized missing-run explanation for HTTP 404', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ code: 'run_not_found', error: 'Ejecución no encontrada' }),
    } as Response);
    await mount('/runs/missing');
    expect((await screen.findByRole('alert')).textContent).toContain(en.mission.notFound);
  });

  it('keeps edited/custom scenario text intact', () => {
    const instance = createUiI18n({});
    expect(demoCopy('User field notes', 'demo-default', instance.t.bind(instance))).toBe(
      'User field notes',
    );
    expect(demoCopy('Soja', 'custom-scenario', instance.t.bind(instance))).toBe('Soja');
  });

  it('switches when browser persistence is blocked', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('Blocked');
    });
    await mount();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Language' }), 'es');
    expect(await screen.findByRole('heading', { name: es.dashboard.heading })).toBeTruthy();
  });

  it('translates unknown routes, home links and metadata', async () => {
    await mount('/missing');
    expect(await screen.findByRole('heading', { name: en.common.notFound })).toBeTruthy();
    expect(document.title).toBe(en.notFound.title);
    await userEvent.selectOptions(screen.getByRole('combobox'), 'es');
    expect(await screen.findByRole('heading', { name: es.common.notFound })).toBeTruthy();
    expect(document.title).toBe(es.notFound.title);
    await userEvent.click(screen.getByRole('link', { name: es.common.returnHome }));
    expect(await screen.findByRole('heading', { name: es.dashboard.heading })).toBeTruthy();
    expect(document.title).toBe(es.dashboard.title);
  });
});
