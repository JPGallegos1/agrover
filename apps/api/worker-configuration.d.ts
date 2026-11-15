declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    MISSION_RUN: DurableObjectNamespace;
    DASHBOARD_ORIGIN: string;
    /** Worker secret; never expose to the client. */
    OPENAI_API_KEY?: string;
  }

  interface GlobalProps {
    mainModule: typeof import('./src/index');
    durableNamespaces: 'MissionRunCoordinator';
  }
}

type Env = Cloudflare.Env;
