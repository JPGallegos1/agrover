import { beforeEach } from 'vitest';

import { createPowerFixtureFetch } from '../src/power/fixtures';
import { installPowerHttpFetch } from '../src/power/http-fetch';

/**
 * Sustituye POWER en la frontera HTTP para todas las pruebas repetibles.
 * La comprobación de integración real reinstala el fetch nativo explícitamente.
 */
beforeEach(() => {
  installPowerHttpFetch(createPowerFixtureFetch());
});
