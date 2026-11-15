declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    MISSION_RUN: DurableObjectNamespace;
    DASHBOARD_ORIGIN: string;
    /**
     * Binding R2 opcional para evidencia (ADR-0010).
     * Placeholder: sin bucket real provisionado la API sirve el recurso curado.
     */
    EVIDENCE?: R2Bucket;
    /** Secret del Worker; nunca exponer al cliente. */
    OPENAI_API_KEY?: string;
    /** Modelo configurable de RoVertito (default gpt-6-luna). */
    ROVERTITO_MODEL?: string;
  }

  interface GlobalProps {
    mainModule: typeof import('./src/index');
    durableNamespaces: 'MissionRunCoordinator';
  }
}

type Env = Cloudflare.Env;
