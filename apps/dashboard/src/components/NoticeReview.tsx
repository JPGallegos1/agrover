import type { MissionNotice, NoticeRecipient } from '@agrover/contracts';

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

export function NoticeReview({ notice }: { notice: MissionNotice }) {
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
              <li key={`${reading.observationId}:${reading.measurementKey}`}>
                <strong>{reading.label}</strong>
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
    </article>
  );
}
