import type { MissionNotice, MissionObservation, MissionRunStatus } from '@agrover/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import { MissionMap } from '../components/MissionMap';
import { NoticeReview } from '../components/NoticeReview';
import {
  ApiClientError,
  createMissionRun,
  fetchMissionNotices,
  fetchMissionObservations,
  fetchMissionRun,
  startMissionRun,
} from '../lib/api';
import { connectMissionSocket } from '../lib/mission-socket';

export const Route = createFileRoute('/runs/$runId')({
  component: MissionRunPage,
});

function validityLabel(validity: MissionObservation['payload']['measurements'][number]['validity']) {
  if (validity === 'valid') {
    return 'válida';
  }
  if (validity === 'missing') {
    return 'faltante';
  }
  return 'inválida';
}

function MissionRunPage() {
  const { runId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const runQuery = useQuery({
    queryKey: ['runs', runId],
    queryFn: () => fetchMissionRun(runId),
    retry: false,
  });

  const observationsQuery = useQuery({
    queryKey: ['runs', runId, 'observations'],
    queryFn: () => fetchMissionObservations(runId),
    retry: false,
    enabled: Boolean(runQuery.data),
  });

  const noticesQuery = useQuery({
    queryKey: ['runs', runId, 'notices'],
    queryFn: () => fetchMissionNotices(runId),
    retry: false,
    enabled: Boolean(runQuery.data),
  });

  const [liveStatus, setLiveStatus] = useState<MissionRunStatus | null>(null);
  const [liveObservations, setLiveObservations] = useState<MissionObservation[]>([]);
  const [liveNotices, setLiveNotices] = useState<MissionNotice[]>([]);
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  // Reiniciar aísla el estado vivo al cambiar de ejecución (p. ej. «Reiniciar» sin remount).
  useEffect(() => {
    setLiveStatus(null);
    setLiveObservations([]);
    setLiveNotices([]);
    setSelectedNoticeId(null);
    setSocketConnected(false);
  }, [runId]);

  useEffect(() => {
    // Al cambiar de ejecución (p. ej. Reiniciar), no conservar telemetría de la anterior.
    setLiveStatus(null);
    setLiveObservations([]);
    setSocketConnected(false);

    const session = connectMissionSocket(runId, (state) => {
      setSocketConnected(state.connected);
      if (state.status) {
        setLiveStatus(state.status);
      }
      // Aplicar también snapshots vacíos: aísla ejecuciones sin mezclar historiales.
      setLiveObservations(state.observations.filter((item) => item.runId === runId));
      setLiveNotices(state.notices.filter((item) => item.runId === runId));
      if (state.notices.length > 0) {
        void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'notices'] });
      }
      if (state.confirmedSequence > 0 || state.status === 'completed') {
        void queryClient.invalidateQueries({ queryKey: ['runs', runId] });
      }
    });
    return () => session.close();
  }, [runId, queryClient]);

  const startRun = useMutation({
    mutationFn: () => startMissionRun(runId),
    onSuccess: (detail) => {
      setLiveStatus(detail.status);
      void queryClient.setQueryData(['runs', runId], detail);
      void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'observations'] });
    },
  });

  const restartRun = useMutation({
    mutationFn: () => createMissionRun({ scenarioKey: 'demo-default' }),
    onSuccess: (run) => {
      void navigate({ to: '/runs/$runId', params: { runId: run.runId } });
    },
  });

  const observations = useMemo(() => {
    if (liveObservations.length > 0) {
      return liveObservations;
    }
    return observationsQuery.data?.observations ?? [];
  }, [liveObservations, observationsQuery.data]);

  const notices = useMemo(() => {
    if (liveNotices.length > 0) {
      return liveNotices;
    }
    return noticesQuery.data?.notices ?? [];
  }, [liveNotices, noticesQuery.data]);

  const selectedNotice = useMemo(() => {
    if (selectedNoticeId) {
      const match = notices.find((notice) => notice.noticeId === selectedNoticeId);
      if (match) {
        return match;
      }
    }
    return notices[0] ?? null;
  }, [notices, selectedNoticeId]);

  const status = liveStatus ?? runQuery.data?.status ?? null;

  const latestByRover = useMemo(() => {
    const map = new Map<string, MissionObservation>();
    for (const observation of observations) {
      const previous = map.get(observation.roverId);
      if (!previous || observation.sequence > previous.sequence) {
        map.set(observation.roverId, observation);
      }
    }
    return [...map.values()];
  }, [observations]);

  return (
    <>
      <p className="crumb">
        <Link to="/">← Inicio</Link>
      </p>
      <h1>Ejecución de misión</h1>
      <p className="lede">
        Identidad <code>{runId}</code>. Recorrido y mediciones llegan desde la API/D1; el WebSocket
        sólo anuncia novedades ya persistidas.
      </p>

      {runQuery.isPending && <p className="meta">Cargando ejecución…</p>}

      {runQuery.isError && (
        <div className="panel" role="alert">
          <p className="error" style={{ margin: 0 }}>
            {runQuery.error instanceof ApiClientError
              ? runQuery.error.message
              : 'No se pudo recuperar la ejecución.'}
          </p>
        </div>
      )}

      {runQuery.data && (
        <>
          <section className="panel" aria-labelledby="run-controls-heading">
            <h2 id="run-controls-heading">Controles</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              Canal en vivo:{' '}
              <span className="badge">{socketConnected ? 'conectado' : 'reconectando…'}</span>
            </p>
            <div className="button-row">
              {(status === 'pending' || status === 'paused') && (
                <button
                  type="button"
                  className="button"
                  disabled={startRun.isPending}
                  onClick={() => startRun.mutate()}
                >
                  {startRun.isPending ? 'Iniciando…' : 'Iniciar simulación'}
                </button>
              )}
              <button
                type="button"
                className="button button-secondary"
                disabled={restartRun.isPending}
                onClick={() => restartRun.mutate()}
              >
                {restartRun.isPending ? 'Reiniciando…' : 'Reiniciar (nueva ejecución)'}
              </button>
            </div>
            {startRun.isError && (
              <p className="error" role="alert">
                {startRun.error instanceof ApiClientError
                  ? startRun.error.message
                  : 'No se pudo iniciar la simulación.'}
              </p>
            )}
            {restartRun.isError && (
              <p className="error" role="alert">
                {restartRun.error instanceof ApiClientError
                  ? restartRun.error.message
                  : 'No se pudo crear la nueva ejecución.'}
              </p>
            )}
            <p className="meta">
              Reiniciar crea un <code>runId</code> distinto y conserva el historial de esta ejecución.
            </p>
          </section>

          <section className="panel" aria-labelledby="run-identity-heading">
            <h2 id="run-identity-heading">Identidad y estado</h2>
            <dl className="facts">
              <div>
                <dt>runId</dt>
                <dd>
                  <code>{runQuery.data.runId}</code>
                </dd>
              </div>
              <div>
                <dt>Estado</dt>
                <dd>
                  <span className="badge">{status}</span>
                </dd>
              </div>
              <div>
                <dt>Secuencia confirmada</dt>
                <dd>
                  {runQuery.data.confirmedSequence}
                  {runQuery.data.totalSequences != null
                    ? ` / ${runQuery.data.totalSequences}`
                    : ''}
                </dd>
              </div>
              <div>
                <dt>Actualizada</dt>
                <dd>{new Date(runQuery.data.updatedAt).toLocaleString()}</dd>
              </div>
            </dl>
          </section>

          <section className="panel" aria-labelledby="scenario-heading">
            <h2 id="scenario-heading">Escenario</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              <span className="badge badge-synthetic">procedencia sintética</span>{' '}
              {runQuery.data.scenario.name} (<code>{runQuery.data.scenario.key}</code>)
            </p>
            <dl className="facts">
              <div>
                <dt>Cultivo</dt>
                <dd>{runQuery.data.scenario.crop}</dd>
              </div>
              <div>
                <dt>Estadio</dt>
                <dd>{runQuery.data.scenario.growthStage}</dd>
              </div>
              <div>
                <dt>Zona</dt>
                <dd>
                  {runQuery.data.scenario.zone.label} (
                  {runQuery.data.scenario.zone.latitude.toFixed(4)},{' '}
                  {runQuery.data.scenario.zone.longitude.toFixed(4)})
                </dd>
              </div>
              <div>
                <dt>Período</dt>
                <dd>
                  {runQuery.data.scenario.period.startDate} → {runQuery.data.scenario.period.endDate}
                </dd>
              </div>
            </dl>
          </section>

          <section className="panel" aria-labelledby="map-heading">
            <h2 id="map-heading">Recorrido</h2>
            <MissionMap
              observations={observations}
              zoneCenter={{
                latitude: runQuery.data.scenario.zone.latitude,
                longitude: runQuery.data.scenario.zone.longitude,
              }}
            />
          </section>

          <section className="panel" aria-labelledby="notices-heading">
            <h2 id="notices-heading">Hallazgos y contingencias</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              Supervisión por excepciones: los avisos agronómicos se dirigen al agrónomo y los
              técnicos al responsable operativo. La misma persona puede revisar ambos sin un
              sistema comercial de usuarios.
            </p>
            {notices.length === 0 ? (
              <p className="meta">
                Todavía no hay avisos confirmados. Al avanzar la simulación aparecerán un indicio
                de daño visible y una contingencia técnica.
              </p>
            ) : (
              <>
                <ul className="notice-list">
                  {notices.map((notice) => {
                    const active =
                      (selectedNoticeId ?? notices[0]?.noticeId) === notice.noticeId;
                    return (
                      <li key={notice.noticeId}>
                        <button
                          type="button"
                          className={`notice-list-item${active ? ' is-active' : ''}`}
                          onClick={() => setSelectedNoticeId(notice.noticeId)}
                        >
                          <span className={`badge badge-recipient-${notice.recipient}`}>
                            {notice.recipient === 'agronomist'
                              ? 'Agrónomo'
                              : 'Responsable operativo'}
                          </span>{' '}
                          <strong>{notice.title}</strong>
                          <span className="meta">
                            {' '}
                            · {new Date(notice.occurredAt).toLocaleTimeString()} ·{' '}
                            {notice.roverLabel}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {selectedNotice && <NoticeReview notice={selectedNotice} />}
              </>
            )}
          </section>

          <section className="panel" aria-labelledby="telemetry-heading">
            <h2 id="telemetry-heading">Estado y mediciones por rover</h2>
            {latestByRover.length === 0 ? (
              <p className="meta">
                Todavía no hay muestras confirmadas. Iniciá la simulación para ver el avance.
              </p>
            ) : (
              <ul className="rover-cards">
                {latestByRover.map((observation) => (
                  <li key={observation.roverId}>
                    <h3 className="subheading">
                      {observation.payload.roverLabel}{' '}
                      <code>{observation.payload.roverId}</code>
                    </h3>
                    <dl className="facts">
                      <div>
                        <dt>Batería</dt>
                        <dd>{observation.payload.batteryPercent}%</dd>
                      </div>
                      <div>
                        <dt>Estado</dt>
                        <dd>
                          <span className="badge">{observation.payload.roverStatus}</span>
                        </dd>
                      </div>
                      <div>
                        <dt>Posición</dt>
                        <dd>
                          {observation.payload.position.latitude.toFixed(5)},{' '}
                          {observation.payload.position.longitude.toFixed(5)}
                        </dd>
                      </div>
                      <div>
                        <dt>Momento simulado</dt>
                        <dd>{new Date(observation.payload.simulatedAt).toLocaleString()}</dd>
                      </div>
                    </dl>
                    <h4 className="subheading">Lecturas</h4>
                    <ul className="list">
                      {observation.payload.measurements.map((reading) => (
                        <li key={reading.key}>
                          <strong>{reading.label}</strong>
                          {reading.unit ? ` (${reading.unit})` : ''}:{' '}
                          {reading.validity === 'valid' ? reading.value : '—'}{' '}
                          <span className={`badge badge-${reading.validity}`}>
                            {validityLabel(reading.validity)}
                          </span>
                          <span className="meta">
                            {' '}
                            · captura {new Date(observation.capturedAt).toLocaleTimeString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel" aria-labelledby="history-heading">
            <h2 id="history-heading">Historial confirmado</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              {observations.length} observación(es) · secuencia hasta{' '}
              {observationsQuery.data?.confirmedSequence ??
                runQuery.data.confirmedSequence}
            </p>
            <ol className="history-list">
              {observations.map((observation) => (
                <li key={observation.observationId}>
                  <code>#{observation.sequence}</code> {observation.payload.roverLabel} · batería{' '}
                  {observation.payload.batteryPercent}% ·{' '}
                  {new Date(observation.payload.simulatedAt).toLocaleTimeString()}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </>
  );
}
