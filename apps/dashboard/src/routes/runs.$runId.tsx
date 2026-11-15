import type {
  EventAnalysis,
  MissionLinkState,
  MissionNotice,
  MissionObservation,
  MissionRunStatus,
} from '@agrover/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';

import { AboutData } from '../components/AboutData';
import { EventTimeline } from '../components/EventTimeline';
import { KpiStrip } from '../components/KpiStrip';
import { MissionMap } from '../components/MissionMap';
import { MissionTopbar } from '../components/MissionTopbar';
import { NoticeReview } from '../components/NoticeReview';
import { PowerContextPanel } from '../components/PowerContextPanel';
import { RoveritoChat } from '../components/RoveritoChat';
import { TechnicalIds } from '../components/TechnicalIds';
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
import { missionDisplayCode, noticeDisplayCode } from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import { connectMissionSocket } from '../lib/mission-socket';
import { LOTE_DISPLAY_NAME } from '../lib/plot';
import { mergeMissionStatus, roverStatusLabel, runStatusLabel } from '../lib/status-labels';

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
  return observation.delayedDelivery === true;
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
  const [socketConnected, setSocketConnected] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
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
      // Merge monotónico: un emit con pending no debe pisar running del start HTTP.
      if (state.status) {
        setLiveStatus((previous) => mergeMissionStatus(previous, state.status));
      }
      setLiveObservations(state.observations.filter((item) => item.runId === runId));
      setLiveNotices(state.notices.filter((item) => item.runId === runId));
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
      setLiveStatus((previous) => mergeMissionStatus(previous, detail.status));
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

  const analyses = useMemo(() => {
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

  const status = mergeMissionStatus(liveStatus, runQuery.data?.status ?? null);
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

  const isLive = status === 'running' && !linkDisconnected;

  return (
    <div className="mission-layout">
      <p className="crumb">
        <Link to="/">← Operaciones</Link>
      </p>

      {runQuery.isPending && <p className="meta">Cargando misión…</p>}

      {runQuery.isError && (
        <div className="panel" role="alert">
          <p className="error" style={{ margin: 0 }}>
            {runQuery.error instanceof ApiClientError
              ? runQuery.error.message
              : 'No se pudo recuperar la misión.'}
          </p>
        </div>
      )}

      {runQuery.data && (
        <>
          <MissionTopbar
            runId={runId}
            status={status}
            link={link}
            socketConnected={socketConnected}
            live={isLive}
          />

          <nav className="run-jump-nav" aria-label="Secciones de la misión">
            <a href="#map-heading">Mapa</a>
            <a href="#hallazgos-contingencias">Hallazgos</a>
            <a href="#alertas-equipo">Alertas del equipo</a>
            <a href="#rovertito-heading">RoVertito</a>
          </nav>

          <section className="panel mission-controls" aria-labelledby="run-controls-heading">
            <div className="mission-controls-row">
              <div>
                <h2 id="run-controls-heading">{missionDisplayCode(runId)}</h2>
                <p className="meta" style={{ margin: 0 }}>
                  {LOTE_DISPLAY_NAME} · {runStatusLabel(status)}
                </p>
              </div>
              <div className="button-row">
                {(status === 'pending' || status === 'paused') && (
                  <button
                    type="button"
                    className="button"
                    disabled={startRun.isPending}
                    onClick={() => startRun.mutate()}
                  >
                    {startRun.isPending ? FIELD_COPY.startingTraverse : FIELD_COPY.startTraverse}
                  </button>
                )}
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={restartRun.isPending}
                  onClick={() => restartRun.mutate()}
                >
                  {restartRun.isPending ? FIELD_COPY.creatingMission : FIELD_COPY.newMissionAgain}
                </button>
              </div>
            </div>
            {startRun.isError && (
              <p className="error" role="alert">
                {startRun.error instanceof ApiClientError
                  ? startRun.error.message
                  : 'No se pudo iniciar el recorrido.'}
              </p>
            )}
            {restartRun.isError && (
              <p className="error" role="alert">
                {restartRun.error instanceof ApiClientError
                  ? restartRun.error.message
                  : 'No se pudo crear la nueva misión.'}
              </p>
            )}
            <TechnicalIds
              entries={[
                { label: 'runId', value: runQuery.data.runId },
                { label: 'scenarioKey', value: runQuery.data.scenario.key },
                {
                  label: 'confirmedSequence',
                  value: String(runQuery.data.confirmedSequence),
                },
              ]}
            />
          </section>

          <KpiStrip observations={observations} link={link} noticeCount={notices.length} />

          <section className="panel map-panel" aria-labelledby="map-heading">
            <h2 id="map-heading">Mapa satelital del lote</h2>
            <MissionMap
              observations={observations}
              notices={notices}
              link={link}
              zoneCenter={{
                latitude: runQuery.data.scenario.zone.latitude,
                longitude: runQuery.data.scenario.zone.longitude,
              }}
            />
          </section>

          {linkDisconnected && (
            <section className="panel link-callout-panel" aria-labelledby="link-heading">
              <h2 id="link-heading">Corte de enlace</h2>
              <div className="link-callout" role="status">
                <p className="meta" style={{ margin: 0 }}>
                  Sin datos recientes del rover. Lo que sigue es la{' '}
                  <strong>última ubicación conocida</strong>, no la posición actual. Antigüedad:{' '}
                  <span className="tabular-nums">{formatAge(lastReceivedAgeMs)}</span>.
                </p>
                {(link?.lastKnownByRover.length ?? 0) === 0 ? (
                  <p className="meta">Todavía no hubo ninguna recepción confirmada.</p>
                ) : (
                  <ul className="list">
                    {link?.lastKnownByRover.map((known) => (
                      <li key={known.roverId}>
                        <strong>{known.roverLabel}</strong>:{' '}
                        <span className="tabular-nums">
                          {known.position.latitude.toFixed(5)},{' '}
                          {known.position.longitude.toFixed(5)}
                        </span>{' '}
                        · captura {new Date(known.capturedAt).toLocaleTimeString()} · recibida{' '}
                        {new Date(known.receivedAt).toLocaleTimeString()}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          <div className="mission-grid">
            <EventTimeline observations={observations} notices={notices} />

            <section className="panel" aria-labelledby="rovers-heading">
              <h2 id="rovers-heading">
                {linkDisconnected ? 'Última información conocida' : 'Ficha de cada rover'}
              </h2>
              {latestByRover.length === 0 ? (
                <p className="meta" style={{ marginTop: 0 }}>
                  Todavía no hay muestras confirmadas. Iniciá el recorrido para ver el avance.
                </p>
              ) : (
                <ul className="rover-cards">
                  {latestByRover.map((observation) => (
                    <li key={observation.roverId}>
                      <h3 className="subheading">{observation.payload.roverLabel}</h3>
                      <dl className="facts">
                        <div>
                          <dt>Batería</dt>
                          <dd className="tabular-nums">
                            {observation.payload.batteryPercent}%
                          </dd>
                        </div>
                        <div>
                          <dt>Estado</dt>
                          <dd>
                            <span className="badge">
                              {roverStatusLabel(observation.payload.roverStatus)}
                            </span>
                          </dd>
                        </div>
                        <div>
                          <dt>
                            {linkDisconnected ? FIELD_COPY.lastKnown : 'Posición'}
                          </dt>
                          <dd className="tabular-nums">
                            {observation.payload.position.latitude.toFixed(5)},{' '}
                            {observation.payload.position.longitude.toFixed(5)}
                          </dd>
                        </div>
                        <div>
                          <dt>Captura</dt>
                          <dd>{new Date(observation.capturedAt).toLocaleString()}</dd>
                        </div>
                      </dl>
                      <h4 className="subheading">Lecturas</h4>
                      <ul className="list">
                        {observation.payload.measurements.map((reading) => (
                          <li key={reading.key}>
                            <strong>{reading.label}</strong>
                            {reading.unit ? ` (${reading.unit})` : ''}:{' '}
                            <span className="tabular-nums">
                              {reading.validity === 'valid' ? reading.value : '—'}
                            </span>{' '}
                            <span className={`badge badge-${reading.validity}`}>
                              {validityLabel(reading.validity)}
                            </span>
                            {isDelayedDelivery(observation) ? (
                              <>
                                {' '}
                                <span className="badge badge-delayed">entrega tardía</span>
                              </>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {powerQuery.isPending && (
            <p className="meta">Consultando contexto climático regional…</p>
          )}
          {powerQuery.isError && (
            <section className="panel" aria-labelledby="power-error-heading">
              <h2 id="power-error-heading">{FIELD_COPY.climateTitle}</h2>
              <div className="link-callout" role="status">
                <p className="meta" style={{ margin: 0 }}>
                  No se pudo obtener el contexto externo
                  {powerQuery.error instanceof ApiClientError
                    ? `: ${powerQuery.error.message}`
                    : '.'}{' '}
                  La misión sigue disponible; no se inventan valores meteorológicos.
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
              Supervisión por excepciones: avisos agronómicos al agrónomo y técnicos al
              responsable operativo.
            </p>
            {notices.length === 0 ? (
              <p className="meta">
                Todavía no hay avisos confirmados. Al avanzar el recorrido aparecerán un
                indicio de daño visible y una contingencia técnica.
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
                          <span className="badge">
                            {noticeDisplayCode(notice.noticeId, notice.recipient)}
                          </span>{' '}
                          <strong>{notice.title}</strong>
                          <span className="meta">
                            {' '}
                            · {new Date(notice.occurredAt).toLocaleTimeString()} ·{' '}
                            {notice.roverLabel}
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
                    onRetryAnalysis={() => retryAnalysis.mutate(selectedNotice.noticeId)}
                    retryPending={retryAnalysis.isPending}
                  />
                )}
              </>
            )}
          </section>

          <AboutData />
        </>
      )}
    </div>
  );
}
