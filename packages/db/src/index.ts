import { drizzle } from 'drizzle-orm/d1';

import * as schema from './schema';

export * from './conversations';
export * from './event-analyses';
export * from './findings';
export * from './mission-runs';
export * from './observations';
export * from './power-contexts';
export * from './schema';

/** Crea el cliente Drizzle sobre el binding D1 del Worker. */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof createDb>;
