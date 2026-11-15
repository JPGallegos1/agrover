declare namespace Cloudflare {
  interface Env {
    /** Test-only binding: D1 migrations read in Node and applied in workerd. */
    TEST_MIGRATIONS: {
      name: string;
      queries: string[];
    }[];
  }
}

declare module 'cloudflare:workers' {
  // Une Cloudflare.Env al entorno de prueba.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- merge tipado de tests
  interface ProvidedEnv extends Cloudflare.Env {}
}
