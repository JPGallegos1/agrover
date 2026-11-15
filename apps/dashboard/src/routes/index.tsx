import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import type { HealthResponse } from '@agrover/contracts';

export const Route = createFileRoute('/')({
  component: DashboardHome,
});

const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8787';

function DashboardHome() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async (): Promise<HealthResponse> => {
      const response = await fetch(`${apiBase}/health`);
      if (!response.ok) {
        throw new Error(`Health falló con ${response.status}`);
      }
      return (await response.json()) as HealthResponse;
    },
    retry: false,
  });

  return (
    <>
      <h1>Dashboard</h1>
      <p className="lede">
        SPA Vite + React + TanStack Router/Query. Destino previsto:{' '}
        <code>dash.agrover.ar</code>
      </p>
      <div className="panel">
        <p className="meta" style={{ margin: 0 }}>
          Estado de la API ({apiBase}/health):{' '}
          {health.isPending && 'consultando…'}
          {health.isError && 'no disponible (esperado si la API no está en marcha)'}
          {health.isSuccess && <strong>{health.data.status}</strong>}
        </p>
      </div>
    </>
  );
}
