declare namespace Cloudflare {
  // Bindings exclusivos del entorno de prueba (ver vitest.config.ts).
  interface Env {
    TEST_MIGRATIONS: import('cloudflare:test').D1Migration[];
  }
}
