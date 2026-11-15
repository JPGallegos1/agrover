import { describe, expect, it } from 'vitest';

import { createStreamSession, sameStreamIdentity } from './stream-session';

describe('sameStreamIdentity', () => {
  it('distingue run y canal', () => {
    expect(
      sameStreamIdentity(
        { runId: 'a', channel: 'dashboard' },
        { runId: 'a', channel: 'dashboard' },
      ),
    ).toBe(true);
    expect(
      sameStreamIdentity(
        { runId: 'a', channel: 'dashboard' },
        { runId: 'b', channel: 'dashboard' },
      ),
    ).toBe(false);
    expect(
      sameStreamIdentity(
        { runId: 'a', channel: 'dashboard' },
        { runId: 'a', channel: 'whatsapp_simulated' },
      ),
    ).toBe(false);
  });
});

describe('createStreamSession', () => {
  it('aborta el stream previo al cambiar de ejecución', () => {
    const session = createStreamSession({ runId: 'run-a', channel: 'whatsapp_simulated' });
    const first = session.begin({ runId: 'run-a', channel: 'whatsapp_simulated' });
    expect(first).not.toBeNull();
    expect(first!.signal.aborted).toBe(false);

    session.setIdentity({ runId: 'run-b', channel: 'whatsapp_simulated' });
    expect(first!.signal.aborted).toBe(true);
    expect(session.isStale({ runId: 'run-a', channel: 'whatsapp_simulated' })).toBe(true);
    expect(session.isStale({ runId: 'run-b', channel: 'whatsapp_simulated' })).toBe(false);
  });

  it('no mezcla streams entre canales de la misma ejecución', () => {
    const session = createStreamSession({ runId: 'run-a', channel: 'dashboard' });
    const dash = session.begin({ runId: 'run-a', channel: 'dashboard' });
    expect(dash).not.toBeNull();

    session.setIdentity({ runId: 'run-a', channel: 'whatsapp_simulated' });
    expect(dash!.signal.aborted).toBe(true);

    const wa = session.begin({ runId: 'run-a', channel: 'whatsapp_simulated' });
    expect(wa).not.toBeNull();
    expect(wa!.signal.aborted).toBe(false);
    expect(session.isStale({ runId: 'run-a', channel: 'dashboard' }, dash!.signal)).toBe(true);
  });

  it('begin rechaza identidad obsoleta sin abrir controller', () => {
    const session = createStreamSession({ runId: 'run-a', channel: 'dashboard' });
    expect(session.begin({ runId: 'run-other', channel: 'dashboard' })).toBeNull();
  });

  it('abort explícito marca stale vía signal', () => {
    const session = createStreamSession({ runId: 'run-a', channel: 'whatsapp_simulated' });
    const bound = { runId: 'run-a' as const, channel: 'whatsapp_simulated' as const };
    const controller = session.begin(bound);
    expect(controller).not.toBeNull();
    session.abort();
    expect(controller!.signal.aborted).toBe(true);
    expect(session.isStale(bound, controller!.signal)).toBe(true);
  });
});
