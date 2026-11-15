/**
 * Frontera HTTP sustituible para OpenAI (Testing Decisions de la spec #3).
 * Las pruebas repetibles instalan un fetch controlado; la integración real usa el global.
 */

export type OpenAiHttpFetch = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

let installedFetch: OpenAiHttpFetch | null = null;

export function installOpenAiHttpFetch(fetchImpl: OpenAiHttpFetch | null): void {
  installedFetch = fetchImpl;
}

export function getOpenAiHttpFetch(): OpenAiHttpFetch {
  return installedFetch ?? fetch;
}
