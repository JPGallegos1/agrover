import { beforeEach } from 'vitest';

import { createControlledOpenAiFetch, installOpenAiHttpFetch } from '@agrover/rovertito';

/**
 * Sustituye OpenAI en la frontera HTTP para todas las pruebas repetibles.
 * La comprobación de integración real reinstala el fetch nativo explícitamente.
 */
beforeEach(() => {
  installOpenAiHttpFetch(createControlledOpenAiFetch());
});
