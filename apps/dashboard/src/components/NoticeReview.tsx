import type { EventAnalysis, MissionNotice, NoticeRecipient } from '@agrover/contracts';

import { evidenceContentUrl } from '../lib/api';
import {
  analysisDisplayCode,
  evidenceDisplayCode,
  noticeDisplayCode,
} from '../lib/display-codes';
import { FIELD_COPY } from '../lib/field-copy';
import { TechnicalIds } from './TechnicalIds';

function recipientLabel(recipient: NoticeRecipient): string {
  return recipient === 'agronomist' ? 'Agrónomo' : 'Responsable operativo';
}

function kindLabel(kind: MissionNotice['kind']): string {
  return kind === 'visible_damage_indication'
    ? 'Indicio de daño visible'
    : 'Contingencia técnica';
}

function validityLabel(validity: MissionNotice['associatedMeasurements'][number]['validity']) {
  if (validity === 'valid') {
    return 'válida';
  }
  if (validity === 'missing') {
    return 'faltante';
  }
  return 'inválida';
}

function analysisStatusLabel(status: EventAnalysis['status']): string {
  switch (status) {
    case 'pending':
      return 'Pendiente';
    case 'running':
      return 'En curso';
    case 'complete':
      return 'Completo';
    case 'failed':
      return 'No disponible';
    default:
      return status;
  }
}

export function NoticeReview({
  notice,
  analysis,
  openaiConfigured,
  onRetryAnalysis,
  retryPending,
}: {
  notice: MissionNotice;
  analysis?: EventAnalysis | null;
  openaiConfigured?: boolean;
  onRetryAnalysis?: () => void;
  retryPending?: boolean;
}) {
  const code = noticeDisplayCode(notice.noticeId, notice.recipient);

  return (
    <article className="notice-detail" aria-labelledby={`notice-${notice.noticeId}-title`}>
      <header className="notice-detail-header">
        <p className="meta" style={{ margin: 0 }}>
          <span className={`badge badge-recipient-${notice.recipient}`}>
            Destinatario: {recipientLabel(notice.recipient)}
          </span>{' '}
          <span className="badge">{kindLabel(notice.kind)}</span>{' '}
          <span className="badge">{code}</span>
        </p>
        <h3 id={`notice-${notice.noticeId}-title`} className="subheading">
          {notice.title}
        </h3>
      </header>

      <p className="lede" style={{ marginTop: '0.35rem' }}>
        {notice.alertReason}
      </p>
      <p className="meta">{notice.presentationNote}</p>

      <dl className="facts">
        <div>
          <dt>Origen</dt>
          <dd>{notice.roverLabel}</dd>
        </div>
        <div>
          <dt>Ubicación</dt>
          <dd className="tabular-nums">
            {notice.position.latitude.toFixed(5)}, {notice.position.longitude.toFixed(5)}
          </dd>
        </div>
        <div>
          <dt>Captura</dt>
          <dd>{new Date(notice.occurredAt).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Recepción</dt>
          <dd>
            {new Date(notice.createdAt).toLocaleString()}
            {notice.delayedDelivery ? (
              <>
                {' '}
                <span className="badge badge-delayed">entrega tardía</span>
              </>
            ) : null}
          </dd>
        </div>
      </dl>

      <TechnicalIds
        entries={[
          { label: 'noticeId', value: notice.noticeId },
          { label: 'roverId', value: notice.roverId },
          ...(notice.observationId
            ? [{ label: 'observationId', value: notice.observationId }]
            : []),
          ...(analysis ? [{ label: 'analysisId', value: analysis.analysisId }] : []),
          ...(notice.evidence
            ? [{ label: 'evidenceId', value: notice.evidence.evidenceId }]
            : []),
        ]}
      />

      {notice.evidence && (
        <section aria-labelledby={`notice-${notice.noticeId}-evidence`}>
          <h4 id={`notice-${notice.noticeId}-evidence`} className="subheading">
            Evidencia visual
          </h4>
          <p className="meta" style={{ marginTop: 0 }}>
            {FIELD_COPY.evidenceCaption}
          </p>
          <figure className="evidence-figure">
            <img
              src={evidenceContentUrl(notice.evidence.contentPath)}
              alt={FIELD_COPY.evidenceCaption}
              className="evidence-image"
            />
            <figcaption className="meta">
              {evidenceDisplayCode(notice.evidence.evidenceId)}
            </figcaption>
          </figure>
        </section>
      )}

      <section aria-labelledby={`notice-${notice.noticeId}-measurements`}>
        <h4 id={`notice-${notice.noticeId}-measurements`} className="subheading">
          Mediciones asociadas disponibles
        </h4>
        <p className="meta" style={{ marginTop: 0 }}>
          {notice.measurementsAssociationNote}
        </p>
        {notice.associatedMeasurements.length === 0 ? (
          <p className="meta">Sin mediciones asociadas en este aviso.</p>
        ) : (
          <ul className="list">
            {notice.associatedMeasurements.map((reading) => (
              <li key={`${reading.observationId}:${reading.measurementKey}`}>
                <strong>{reading.label}</strong>
                {reading.unit ? ` (${reading.unit})` : ''}:{' '}
                <span className="tabular-nums">
                  {reading.validity === 'valid' ? reading.value : '—'}
                </span>{' '}
                <span className={`badge badge-${reading.validity}`}>
                  {validityLabel(reading.validity)}
                </span>
                <span className="meta">
                  {' '}
                  · captura {new Date(reading.capturedAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {notice.serviceEffect && (
        <section aria-labelledby={`notice-${notice.noticeId}-effect`}>
          <h4 id={`notice-${notice.noticeId}-effect`} className="subheading">
            Efecto sobre el servicio
          </h4>
          <p style={{ marginTop: 0 }}>{notice.serviceEffect.summary}</p>
          {notice.serviceEffect.pendingSectorLabel && (
            <p className="meta">
              Sector pendiente: <strong>{notice.serviceEffect.pendingSectorLabel}</strong>
            </p>
          )}
        </section>
      )}

      <section aria-labelledby={`notice-${notice.noticeId}-analysis`}>
        <h4 id={`notice-${notice.noticeId}-analysis`} className="subheading">
          Análisis de RoVertito
        </h4>
        <p className="meta" style={{ marginTop: 0 }}>
          Interpretación asociada al aviso; no sustituye la evidencia ni crea mediciones nuevas.
        </p>
        {!analysis ? (
          <>
            <p className="meta">Todavía no hay análisis registrado para este aviso.</p>
            {onRetryAnalysis && (
              <p>
                <button type="button" className="button" onClick={onRetryAnalysis} disabled={retryPending}>
                  {retryPending ? 'Solicitando…' : 'Solicitar análisis'}
                </button>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="meta">
              <span className="badge">estado: {analysisStatusLabel(analysis.status)}</span>{' '}
              <span className="badge">{analysisDisplayCode(analysis.analysisId)}</span>
            </p>
            {analysis.status === 'complete' && analysis.content && (
              <p style={{ whiteSpace: 'pre-wrap' }}>{analysis.content}</p>
            )}
            {(analysis.status === 'pending' || analysis.status === 'running') && (
              <p className="meta">El análisis está en curso; la misión sigue avanzando.</p>
            )}
            {analysis.status === 'failed' && (
              <p className="error" role="alert">
                {FIELD_COPY.analysisUnavailable}
              </p>
            )}
            {openaiConfigured === false && analysis.status !== 'complete' && (
              <p className="meta">{FIELD_COPY.rovertitoUnavailable}</p>
            )}
            {onRetryAnalysis &&
              (analysis.status === 'failed' || analysis.status === 'pending') && (
                <p>
                  <button
                    type="button"
                    className="button"
                    onClick={onRetryAnalysis}
                    disabled={retryPending}
                  >
                    {retryPending ? 'Reintentando…' : FIELD_COPY.retryAnalysis}
                  </button>
                </p>
              )}
          </>
        )}
      </section>
    </article>
  );
}
