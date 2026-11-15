import type { PowerRegionalContext } from '@agrover/contracts';

function statusLabel(status: PowerRegionalContext['status']): string {
  switch (status) {
    case 'ready':
      return 'disponible';
    case 'absent':
      return 'sin contexto';
    case 'rate_limited':
      return 'límite de solicitudes (429)';
    case 'unavailable':
      return 'proveedor no disponible';
    case 'provider_error':
      return 'error del proveedor';
    default:
      return status;
  }
}

function readingDisplay(
  value: number | null,
  validity: 'valid' | 'missing' | 'invalid',
): string {
  if (validity === 'missing' || value === null) {
    return 'faltante';
  }
  if (validity === 'invalid') {
    return 'inválido';
  }
  return String(value);
}

export function PowerContextPanel({ power }: { power: PowerRegionalContext }) {
  return (
    <section className="panel" aria-labelledby="power-heading">
      <h2 id="power-heading">Antecedentes regionales (NASA POWER)</h2>
      <p className="meta" style={{ marginTop: 0 }}>
        <span className="badge badge-power">procedencia externa · POWER</span>{' '}
        {power.presentationNote}
      </p>

      <dl className="facts">
        <div>
          <dt>Estado</dt>
          <dd>
            <span
              className={`badge${power.status === 'ready' ? ' badge-connected' : ' badge-disconnected'}`}
            >
              {statusLabel(power.status)}
            </span>
          </dd>
        </div>
        <div>
          <dt>Fuente</dt>
          <dd>
            {power.provider}
            {power.apiVersion ? ` ${power.apiVersion}` : ''}
            {power.sources.length > 0 ? ` · ${power.sources.join(', ')}` : ''}
          </dd>
        </div>
        <div>
          <dt>Estándar temporal</dt>
          <dd>{power.timeStandard}</dd>
        </div>
        <div>
          <dt>Escala espacial</dt>
          <dd>{power.spatialScale}</dd>
        </div>
        <div>
          <dt>Zona consultada</dt>
          <dd>
            {power.zone.label} ({power.zone.latitude.toFixed(4)}, {power.zone.longitude.toFixed(4)})
          </dd>
        </div>
        <div>
          <dt>Período</dt>
          <dd>
            {power.period.startDate} → {power.period.endDate}
          </dd>
        </div>
        <div>
          <dt>Consultado</dt>
          <dd>{new Date(power.queriedAt).toLocaleString()}</dd>
        </div>
      </dl>

      <h3 className="subheading">Parámetros</h3>
      <ul className="list">
        {power.parameters.map((parameter) => (
          <li key={parameter.key}>
            <code>{parameter.key}</code> — {parameter.label} ({parameter.unit})
          </li>
        ))}
      </ul>

      {power.error && (
        <div className="link-callout" role="status">
          <p className="meta" style={{ margin: 0 }}>
            <strong>Contexto no disponible:</strong> {power.error.message} No se sustituye por ceros
            ni por valores sintéticos presentados como reales.
          </p>
        </div>
      )}

      {power.status === 'ready' && power.series.length > 0 && (
        <div className="power-series">
          <h3 className="subheading">Serie diaria</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Fecha ({power.timeStandard})</th>
                  {power.parameters.map((parameter) => (
                    <th key={parameter.key} scope="col">
                      {parameter.key}
                      <span className="meta"> ({parameter.unit})</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {power.series.map((day) => (
                  <tr key={day.dateKey}>
                    <td>{day.date}</td>
                    {power.parameters.map((parameter) => {
                      const reading = day.readings.find((item) => item.key === parameter.key);
                      return (
                        <td key={parameter.key}>
                          {reading
                            ? readingDisplay(reading.value, reading.validity)
                            : 'faltante'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
