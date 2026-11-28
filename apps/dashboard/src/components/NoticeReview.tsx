import type { EventAnalysis, MissionNotice, NoticeRecipient } from '@agrover/contracts';

import { evidenceContentUrl } from '../lib/api';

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
      return 'pendiente';
    case 'running':
      return 'en curso';
    case 'complete':
      return 'completo';
    case 'failed':
      return 'fallido';
    default:
      return status;
  }
}

export function NoticeReview({
  notice,
  analysis,
  openaiConfigured,
  onLocateFinding,
  onRetryAnalysis,
  retryPending,
}: {
  notice: MissionNotice;
  analysis?: EventAnalysis | null;
  openaiConfigured?: boolean;
  onLocateFinding?: () => void;
  onRetryAnalysis?: () => void;
  retryPending?: boolean;
}) {
  return (
    <article className="notice-detail" aria-labelledby={`notice-${notice.noticeId}-title`}>
      <header className="notice-detail-header">
        <p className="meta" style={{ margin: 0 }}>
          <span className={`badge badge-recipient-${notice.recipient}`}>
            Destinatario: {recipientLabel(notice.recipient)}
          </span>{' '}
          <span className="badge">{kindLabel(notice.kind)}</span>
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
          <dd>
            {notice.roverLabel} (<code>{notice.roverId}</code>)
          </dd>
        </div>
        <div>
          <dt>Ubicación</dt>
          <dd>
            {notice.position.latitude.toFixed(5)}, {notice.position.longitude.toFixed(5)}
          </dd>
        </div>
        <div>
          <dt>Captura (momento simulado)</dt>
          <dd>{new Date(notice.occurredAt).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Recepción en plataforma</dt>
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
        <div>
          <dt>Registro</dt>
          <dd>
            <code>{notice.noticeId}</code>
          </dd>
        </div>
      </dl>

      {onLocateFinding && (
        <button type="button" className="button button-secondary" onClick={onLocateFinding}>
          Ver en el mapa
        </button>
      )}

      {notice.evidence && (
        <section aria-labelledby={`notice-${notice.noticeId}-evidence`}>
          <h4 id={`notice-${notice.noticeId}-evidence`} className="subheading">
            Evidencia visual
          </h4>
          <p className="meta" style={{ marginTop: 0 }}>
            <span className="badge badge-synthetic">procedencia sintética</span> {notice.evidence.caption}
          </p>
          <p className="meta">{notice.evidence.sourceNote}</p>
          <figure className="evidence-figure">
            <img
              src={evidenceContentUrl(notice.evidence.contentPath)}
              alt={notice.evidence.caption}
              className="evidence-image"
            />
            <figcaption className="meta">
              Referencia canónica <code>{notice.evidence.evidenceId}</code> · objeto{' '}
              <code>{notice.evidence.objectKey}</code>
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
              <li key={`${reading.observationId}:${reading.measurementKey}:${reading.depthCm ?? ''}`}>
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
                  · captura {new Date(reading.capturedAt).toLocaleString()} · punto{' '}
                  {reading.position.latitude.toFixed(5)}, {reading.position.longitude.toFixed(5)}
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
              Sector pendiente:{' '}
              <strong>{notice.serviceEffect.pendingSectorLabel}</strong>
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
                <button type="button" onClick={onRetryAnalysis} disabled={retryPending}>
                  {retryPending ? 'Solicitando…' : 'Solicitar análisis'}
                </button>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="meta">
              <span className="badge">estado: {analysisStatusLabel(analysis.status)}</span>{' '}
              {analysis.provenance === 'ai_interpretation' && (
                <span className="badge">procedencia ai_interpretation</span>
              )}{' '}
              <code>{analysis.analysisId}</code>
            </p>
            {analysis.status === 'complete' && analysis.content && (
              <p style={{ whiteSpace: 'pre-wrap' }}>{analysis.content}</p>
            )}
            {(analysis.status === 'pending' || analysis.status === 'running') && (
              <p className="meta">El análisis está en curso; la misión sigue avanzando.</p>
            )}
            {analysis.status === 'failed' && (
              <p className="error" role="alert">
                {analysis.error?.message ?? 'El análisis falló.'}
                {analysis.error?.code ? ` (${analysis.error.code})` : ''}
              </p>
            )}
            {openaiConfigured === false && analysis.status !== 'complete' && (
              <p className="meta">
                OPENAI_API_KEY no está configurada en el Worker; podés reintentar cuando esté
                disponible.
              </p>
            )}
            {onRetryAnalysis &&
              (analysis.status === 'failed' || analysis.status === 'pending') && (
                <p>
                  <button type="button" onClick={onRetryAnalysis} disabled={retryPending}>
                    {retryPending ? 'Reintentando…' : 'Reintentar análisis'}
                  </button>
                </p>
              )}
          </>
        )}
      </section>
    </article>
  );
}
