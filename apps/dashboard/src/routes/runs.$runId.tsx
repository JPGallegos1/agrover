import type {
  EventAnalysis,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
  MissionRunStatus,
} from '@agrover/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import { MissionMap } from '../components/MissionMap';
import { NoticeReview } from '../components/NoticeReview';
import { PowerContextPanel } from '../components/PowerContextPanel';
import { RoveritoChat } from '../components/RoveritoChat';
import { WhatsAppSimulated } from '../components/WhatsAppSimulated';
import {
  ApiClientError,
  createMissionRun,
  fetchEventAnalyses,
  fetchMissionNotices,
  fetchMissionObservations,
  fetchMissionPowerContext,
  fetchMissionRun,
  retryEventAnalysis,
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

function formatAge(ageMs: number | null | undefined): string {
  if (ageMs == null) {
    return '—';
  }
  const seconds = Math.max(0, Math.round(ageMs / 1000));
  if (seconds < 60) {
    return `${seconds} s`;
  }
  const minutes = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${minutes} min ${rem} s`;
}

function isDelayedDelivery(observation: MissionObservation): boolean {
  // Flag explícito del coordinador; no comparar reloj simulado vs pared.
  return observation.delayedDelivery === true;
}

function MissionRunPage() {
  const { runId } = Route.useParams();
  return <MissionRun key={runId} runId={runId} />;
}

function MissionRun({ runId }: { runId: string }) {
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

  const analysesQuery = useQuery({
    queryKey: ['runs', runId, 'analyses'],
    queryFn: () => fetchEventAnalyses(runId),
    retry: false,
    enabled: Boolean(runQuery.data),
    refetchInterval: (query) => {
      const rows = query.state.data?.analyses ?? [];
      return rows.some((row) => row.status === 'pending' || row.status === 'running')
        ? 2_000
        : false;
    },
  });

  const powerQuery = useQuery({
    queryKey: ['runs', runId, 'power-context'],
    queryFn: () => fetchMissionPowerContext(runId),
    retry: false,
    enabled: Boolean(runQuery.data),
  });

  const [liveStatus, setLiveStatus] = useState<MissionRunStatus | null>(null);
  const [liveObservations, setLiveObservations] = useState<MissionObservation[]>([]);
  const [liveNotices, setLiveNotices] = useState<MissionNotice[]>([]);
  const [liveAnalyses, setLiveAnalyses] = useState<EventAnalysis[]>([]);
  const [liveLink, setLiveLink] = useState<MissionLinkState | null>(null);
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);
  const [depthCm, setDepthCm] = useState<number | null>(null);
  const [preferredDepthCm, setPreferredDepthCm] = useState<number | null>(null);
  const [mapFinding, setMapFinding] = useState<MissionNotice | null>(null);
  const mapHeading = useRef<HTMLHeadingElement>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    // Sesión activa: ignora callbacks de un socket ya cerrado al cambiar de runId.
    let active = true;
    setLiveStatus(null);
    setLiveObservations([]);
    setLiveNotices([]);
    setLiveAnalyses([]);
    setLiveLink(null);
    setSelectedNoticeId(null);
    setSocketConnected(false);

    const session = connectMissionSocket(runId, (state) => {
      if (!active) {
        return;
      }
      setSocketConnected(state.connected);
      if (state.status) {
        setLiveStatus(state.status);
      }
      // Aplicar también snapshots vacíos: aísla ejecuciones sin mezclar historiales.
      setLiveObservations(state.observations.filter((item) => item.runId === runId));
      setLiveNotices(state.notices.filter((item) => item.runId === runId));
      // Incluye snapshot (también vacío) para no conservar analyses de otra ejecución/reconexión.
      setLiveAnalyses(state.analyses.filter((item) => item.runId === runId));
      if (state.analyses.some((item) => item.runId === runId)) {
        void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'analyses'] });
      }
      if (state.link) {
        setLiveLink(state.link);
      }
      if (state.notices.length > 0) {
        void queryClient.invalidateQueries({ queryKey: ['runs', runId, 'notices'] });
      }
      if (
        state.status === 'running' ||
        state.status === 'completed' ||
        state.confirmedSequence > 0 ||
        state.link?.status === 'disconnected' ||
        (state.link?.pendingCaptureCount ?? 0) > 0
      ) {
        void queryClient.invalidateQueries({ queryKey: ['runs', runId] });
      }
    });
    return () => {
      active = false;
      session.close();
    };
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
    mutationFn: () => createMissionRun(),
    onSuccess: (run) => {
      void navigate({ to: '/runs/$runId', params: { runId: run.runId } });
    },
  });

  const retryAnalysis = useMutation({
    mutationFn: (noticeId: string) => retryEventAnalysis(runId, noticeId),
    onSuccess: (body) => {
      setLiveAnalyses((current) => {
        const byNotice = new Map(current.map((item) => [item.noticeId, item]));
        byNotice.set(body.analysis.noticeId, body.analysis);
        return [...byNotice.values()];
      });
      void queryClient.setQueryData(['runs', runId, 'analyses'], (previous) => {
        if (!previous || typeof previous !== 'object') {
          return {
            runId,
            openaiConfigured: body.openaiConfigured,
            analyses: [body.analysis],
          };
        }
        const prior = previous as {
          runId: string;
          openaiConfigured: boolean;
          analyses: EventAnalysis[];
        };
        const byNotice = new Map(prior.analyses.map((item) => [item.noticeId, item]));
        byNotice.set(body.analysis.noticeId, body.analysis);
        return {
          ...prior,
          openaiConfigured: body.openaiConfigured,
          analyses: [...byNotice.values()],
        };
      });
    },
  });

  const observations = useMemo(() => {
    const confirmed = new Map<string, MissionObservation>();
    for (const observation of [...(observationsQuery.data?.observations ?? []), ...liveObservations]) {
      confirmed.set(observation.observationId, observation);
    }
    return [...confirmed.values()].sort((a, b) => a.sequence - b.sequence);
  }, [liveObservations, observationsQuery.data]);

  const notices = useMemo(() => {
    if (liveNotices.length > 0) {
      return liveNotices;
    }
    return noticesQuery.data?.notices ?? [];
  }, [liveNotices, noticesQuery.data]);

  const analyses = useMemo(() => {
    // Fusionar REST + WS por noticeId y updatedAt: un pending vivo no debe ocultar
    // un complete recuperado por polling tras reconexión.
    const byNotice = new Map<string, EventAnalysis>();
    for (const item of [...(analysesQuery.data?.analyses ?? []), ...liveAnalyses]) {
      const previous = byNotice.get(item.noticeId);
      if (!previous || previous.updatedAt <= item.updatedAt) {
        byNotice.set(item.noticeId, item);
      }
    }
    return [...byNotice.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [liveAnalyses, analysesQuery.data]);

  const selectedNotice = useMemo(() => {
    if (selectedNoticeId) {
      const match = notices.find((notice) => notice.noticeId === selectedNoticeId);
      if (match) {
        return match;
      }
    }
    return notices[0] ?? null;
  }, [notices, selectedNoticeId]);

  const selectedAnalysis = useMemo(() => {
    if (!selectedNotice) {
      return null;
    }
    return analyses.find((item) => item.noticeId === selectedNotice.noticeId) ?? null;
  }, [analyses, selectedNotice]);

  const status = liveStatus ?? runQuery.data?.status ?? null;
  const link = liveLink ?? runQuery.data?.link ?? observationsQuery.data?.link ?? null;
  const linkDisconnected = link?.status === 'disconnected';
  const lastReceivedAgeMs =
    link?.lastReceivedAt != null
      ? Math.max(0, nowMs - new Date(link.lastReceivedAt).getTime())
      : link?.lastReceivedAgeMs ?? null;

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

  const moistureDepths = (runQuery.data?.scenario.parameters ?? []).flatMap((parameter) =>
    parameter.key === 'soil_moisture' && parameter.depthCm !== undefined
      ? [parameter.depthCm]
      : [],
  );

  function showFindingOnMap(notice: MissionNotice) {
    setMapFinding(notice);
    setDepthCm(preferredDepthCm ?? moistureDepths.find((depth) => depth === 10) ?? null);
    mapHeading.current?.focus({ preventScroll: true });
    mapHeading.current?.scrollIntoView?.({ block: 'start' });
  }

  return (
    <>
      <p className="crumb">
        <Link to="/">← Inicio</Link>
      </p>
      <h1>Ejecución de misión</h1>
      <p className="lede">
        Identidad <code>{runId}</code>. Recorrido y mediciones llegan desde la API/D1; el WebSocket
        sólo anuncia novedades ya recibidas por la plataforma.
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
          <nav className="run-jump-nav" aria-label="Secciones de la ejecución">
            <a href="#map-heading">Recorrido</a>
            <a href="#hallazgos-contingencias">Hallazgos</a>
            <a href="#whatsapp-simulado">WhatsApp simulado</a>
            <a href="#rovertito-heading">RoVertito</a>
          </nav>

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

          <section className="panel" aria-labelledby="map-heading">
            <h2 id="map-heading" ref={mapHeading} tabIndex={-1}>
              Recorrido
            </h2>
            <MissionMap
              observations={observations}
              zoneCenter={runQuery.data.scenario.zone}
              moistureDepths={moistureDepths}
              depthCm={depthCm}
              onDepthChange={(depth) => {
                setDepthCm(depth);
                if (depth !== null) {
                  setPreferredDepthCm(depth);
                }
              }}
              finding={mapFinding}
            />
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
                <dt>Enlace rover</dt>
                <dd>
                  <span
                    className={`badge${linkDisconnected ? ' badge-disconnected' : ' badge-connected'}`}
                  >
                    {linkDisconnected ? 'desconectado' : 'conectado'}
                  </span>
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

          <section className="panel" aria-labelledby="link-heading">
            <h2 id="link-heading">Comunicación con la fuente</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              El corte simulado es del T.A.T.U., no de la plataforma. La misión predefinida puede
              seguir capturando; el dashboard sólo muestra lo ya recibido.
            </p>
            <dl className="facts">
              <div>
                <dt>Estado del enlace</dt>
                <dd>
                  <span
                    className={`badge${linkDisconnected ? ' badge-disconnected' : ' badge-connected'}`}
                  >
                    {linkDisconnected ? 'desconectado' : 'conectado'}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Antigüedad de la última recepción</dt>
                <dd>{formatAge(lastReceivedAgeMs)}</dd>
              </div>
              <div>
                <dt>Capturas pendientes del rover</dt>
                <dd>{link?.pendingCaptureCount ?? 0}</dd>
              </div>
              <div>
                <dt>Secuencia en fuente</dt>
                <dd>{link?.sourceSequence ?? 0}</dd>
              </div>
            </dl>
            {linkDisconnected && (
              <div className="link-callout" role="status">
                <p className="meta" style={{ margin: 0 }}>
                  Sin datos recientes del rover. Lo que sigue es la{' '}
                  <strong>última ubicación conocida</strong>, no la posición actual.
                </p>
                {(link?.lastKnownByRover.length ?? 0) === 0 ? (
                  <p className="meta">Todavía no hubo ninguna recepción confirmada.</p>
                ) : (
                  <ul className="list">
                    {link?.lastKnownByRover.map((fix) => (
                      <li key={fix.roverId}>
                        <strong>{fix.roverLabel}</strong>: {fix.position.latitude.toFixed(5)},{' '}
                        {fix.position.longitude.toFixed(5)} · captura{' '}
                        {new Date(fix.capturedAt).toLocaleTimeString()} · recibida{' '}
                        {new Date(fix.receivedAt).toLocaleTimeString()} · antigüedad{' '}
                        {formatAge(Math.max(0, nowMs - new Date(fix.receivedAt).getTime()))}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section className="panel" aria-labelledby="scenario-heading">
            <h2 id="scenario-heading">Escenario</h2>
            <p className="meta" style={{ marginTop: 0 }}>
              <span className="badge badge-synthetic">procedencia sintética</span>{' '}
              {runQuery.data.scenario.name} (<code>{runQuery.data.scenario.key}</code>). Las
              mediciones locales del recorrido son sintéticas; los antecedentes POWER de abajo son
              regionales reales y no se presentan como lecturas del rover.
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

          {powerQuery.isPending && (
            <p className="meta">Consultando antecedentes regionales NASA POWER…</p>
          )}
          {powerQuery.isError && (
            <section className="panel" aria-labelledby="power-error-heading">
              <h2 id="power-error-heading">Antecedentes regionales (NASA POWER)</h2>
              <div className="link-callout" role="status">
                <p className="meta" style={{ margin: 0 }}>
                  No se pudo obtener el contexto externo
                  {powerQuery.error instanceof ApiClientError
                    ? `: ${powerQuery.error.message}`
                    : '.'}{' '}
                  La misión sintética sigue disponible; no se inventan valores meteorológicos.
                </p>
              </div>
            </section>
          )}
          {powerQuery.data && <PowerContextPanel power={powerQuery.data.power} />}

          <RoveritoChat key={runId} runId={runId} />

          <WhatsAppSimulated
            key={`wa-${runId}`}
            runId={runId}
            notices={notices}
            observations={observations}
            link={link}
          />

          <section
            id="hallazgos-contingencias"
            className="panel"
            aria-labelledby="notices-heading"
          >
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
                            · captura {new Date(notice.occurredAt).toLocaleTimeString()}
                            {notice.delayedDelivery
                              ? ` · recepción ${new Date(notice.createdAt).toLocaleTimeString()}`
                              : ''}{' '}
                            · {notice.roverLabel}
                          </span>
                          {notice.delayedDelivery ? (
                            <>
                              {' '}
                              <span className="badge badge-delayed">entrega tardía</span>
                            </>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {selectedNotice && (
                  <NoticeReview
                    notice={selectedNotice}
                    analysis={selectedAnalysis}
                    openaiConfigured={analysesQuery.data?.openaiConfigured}
                    onLocateFinding={
                      selectedNotice.kind === 'visible_damage_indication'
                        ? () => showFindingOnMap(selectedNotice)
                        : undefined
                    }
                    onRetryAnalysis={() => retryAnalysis.mutate(selectedNotice.noticeId)}
                    retryPending={retryAnalysis.isPending}
                  />
                )}
              </>
            )}
          </section>

          <section className="panel" aria-labelledby="telemetry-heading">
            <h2 id="telemetry-heading">
              {linkDisconnected
                ? 'Última información conocida por rover'
                : 'Estado y mediciones por rover'}
            </h2>
            {linkDisconnected && (
              <p className="meta" style={{ marginTop: 0 }}>
                Posiciones y lecturas con antigüedad {formatAge(lastReceivedAgeMs)}; no se
                presentan como telemetría actual.
              </p>
            )}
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
                        <dt>{linkDisconnected ? 'Última ubicación conocida' : 'Posición'}</dt>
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
                        <li key={`${reading.key}:${reading.depthCm ?? ''}`}>
                          <strong>
                            {reading.label}
                            {reading.depthCm !== undefined ? ` · ${reading.depthCm} cm` : ''}
                          </strong>
                          {reading.unit ? ` (${reading.unit})` : ''}:{' '}
                          {reading.validity === 'valid' ? reading.value : '—'}{' '}
                          <span className={`badge badge-${reading.validity}`}>
                            {validityLabel(reading.validity)}
                          </span>
                          <span className="meta">
                            {' '}
                            · captura {new Date(observation.capturedAt).toLocaleTimeString()}
                            {isDelayedDelivery(observation)
                              ? ` · recepción ${new Date(observation.receivedAt).toLocaleTimeString()}`
                              : ''}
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
              . Sólo incluye lo recibido por la plataforma.
            </p>
            <ol className="history-list">
              {observations.map((observation) => (
                <li key={observation.observationId}>
                  <code>#{observation.sequence}</code> {observation.payload.roverLabel} · batería{' '}
                  {observation.payload.batteryPercent}% · captura{' '}
                  {new Date(observation.capturedAt).toLocaleTimeString()}
                  {isDelayedDelivery(observation) ? (
                    <>
                      {' '}
                      · recepción {new Date(observation.receivedAt).toLocaleTimeString()}{' '}
                      <span className="badge badge-delayed">entrega tardía</span>
                    </>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </>
  );
}
