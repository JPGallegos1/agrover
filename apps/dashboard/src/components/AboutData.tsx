import { FIELD_COPY } from '../lib/field-copy';

export function AboutData() {
  return (
    <details className="about-data">
      <summary>{FIELD_COPY.aboutData}</summary>
      <div className="about-data-body">
        <p>
          El tablero muestra el estado de una misión de inspección con flota T.A.T.U. Las
          posiciones y mediciones del recorrido son datos de la misión; el mapa satelital usa
          teselas de {FIELD_COPY.mapAttribution}.
        </p>
        <p>
          El contexto climático NASA POWER es regional (celda de reanálisis), no una estación
          del lote ni una lectura del rover. Los avisos de hallazgos son indicios para revisión
          agronómica, no un diagnóstico.
        </p>
        <p>
          RoVertito asiste con interpretación sobre registros ya recibidos; no sustituye la
          validación del ingeniero agrónomo.
        </p>
      </div>
    </details>
  );
}
