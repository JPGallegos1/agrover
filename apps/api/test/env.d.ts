declare namespace Cloudflare {
  interface Env {
    /** Binding sólo de tests: migraciones D1 leídas en Node y aplicadas en workerd. */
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
