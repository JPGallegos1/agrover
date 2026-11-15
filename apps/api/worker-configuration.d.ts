declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    MISSION_RUN: DurableObjectNamespace;
    DASHBOARD_ORIGIN: string;
    /** Secret del Worker; nunca exponer al cliente. */
    OPENAI_API_KEY?: string;
  }

  interface GlobalProps {
    mainModule: typeof import('./src/index');
    durableNamespaces: 'MissionRunCoordinator';
  }
}

type Env = Cloudflare.Env;
