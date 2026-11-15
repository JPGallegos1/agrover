/**
 * Frontera HTTP sustituible en pruebas (Testing Decisions de la spec #3).
 * Las pruebas repetibles instalan un fetch controlado; la integración real usa el global.
 */

export type PowerHttpFetch = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

let installedFetch: PowerHttpFetch | null = null;

export function installPowerHttpFetch(fetchImpl: PowerHttpFetch | null): void {
  installedFetch = fetchImpl;
}

export function getPowerHttpFetch(): PowerHttpFetch {
  return installedFetch ?? fetch;
}
