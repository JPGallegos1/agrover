import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Esquema D1 alineado con ADR-0010 / issue #3:
 * registros canónicos de ejecuciones, observaciones, eventos, hallazgos y conversaciones.
 *
 * T1 (#4): mission_runs conserva el snapshot de escenario y de rovers iniciales.
 * T2 (#5): cursor canónico (confirmed_sequence / total_sequences) y observaciones idempotentes.
 * T3 (#6): findings almacena hallazgos agronómicos y contingencias técnicas (payload JSON).
 * T4 (#7): enlace rover↔plataforma (link_status / last_received_at / source_sequence).
 * T5 (#8): power_contexts reutiliza antecedentes POWER por zona/período; mission_run_power_contexts los asocia a la ejecución.
 * T6 (#9): conversation_messages conserva consultas/respuestas y estado de generación por conversación.
 * T7 (#10): event_analyses asocia interpretaciones de RoVertito a avisos relevantes (no a telemetría rutinaria).
 * T8 (#11): conversations distingue canal `dashboard` vs `whatsapp_simulated` por ejecución (índice único).
 */

export const missionRuns = sqliteTable('mission_runs', {
  id: text('id').primaryKey(),
  scenarioKey: text('scenario_key').notNull(),
  status: text('status').notNull().default('pending'),
  seed: text('seed'),
  /** Snapshot JSON del ScenarioContext al crear la ejecución. */
  scenarioJson: text('scenario_json').notNull(),
  /** Snapshot JSON de RepresentedRover[] al crear la ejecución. */
  roversJson: text('rovers_json').notNull(),
  /** Última secuencia confirmada en D1 (0 = sin observaciones). */
  confirmedSequence: integer('confirmed_sequence').notNull().default(0),
  /** Total de secuencias planificadas al iniciar; null mientras pending. */
  totalSequences: integer('total_sequences'),
  /** Enlace de la fuente rover: connected | disconnected. */
  linkStatus: text('link_status').notNull().default('connected'),
  /** Momento de la última recepción confirmada por la plataforma. */
  lastReceivedAt: integer('last_received_at', { mode: 'timestamp_ms' }),
  /** Última secuencia capturada en la fuente (puede adelantar a confirmed durante un corte). */
  sourceSequence: integer('source_sequence').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const observations = sqliteTable(
  'observations',
  {
    id: text('id').primaryKey(),
    runId: text('run_id')
      .notNull()
      .references(() => missionRuns.id),
    sequence: integer('sequence').notNull(),
    capturedAt: integer('captured_at', { mode: 'timestamp_ms' }).notNull(),
    receivedAt: integer('received_at', { mode: 'timestamp_ms' }),
    payloadJson: text('payload_json').notNull(),
  },
  (table) => [uniqueIndex('observations_run_sequence_uidx').on(table.runId, table.sequence)],
);

export const missionEvents = sqliteTable('mission_events', {
  id: text('id').primaryKey(),
  runId: text('run_id')
    .notNull()
    .references(() => missionRuns.id),
  sequence: integer('sequence').notNull(),
  kind: text('kind').notNull(),
  occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull(),
  payloadJson: text('payload_json').notNull(),
});

export const findings = sqliteTable('findings', {
  id: text('id').primaryKey(),
  runId: text('run_id')
    .notNull()
    .references(() => missionRuns.id),
  observationId: text('observation_id').references(() => observations.id),
  kind: text('kind').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  payloadJson: text('payload_json').notNull(),
});

export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    runId: text('run_id')
      .notNull()
      .references(() => missionRuns.id),
    channel: text('channel').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [uniqueIndex('conversations_run_channel_uidx').on(table.runId, table.channel)],
);

/**
 * Mensajes de una conversación (T6 / #9).
 * Conservan estado de generación y consumo; no sustituyen registros canónicos de misión.
 */
export const conversationMessages = sqliteTable('conversation_messages', {
  id: text('id').primaryKey(),
  conversationId: text('conversation_id')
    .notNull()
    .references(() => conversations.id),
  role: text('role').notNull(),
  content: text('content').notNull().default(''),
  /** complete | streaming | failed | interrupted */
  status: text('status').notNull().default('complete'),
  /** ai_interpretation para asistente; null para user/system. */
  provenance: text('provenance'),
  model: text('model'),
  usageJson: text('usage_json'),
  errorJson: text('error_json'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

/**
 * Análisis de RoVertito ligado a un aviso relevante (hallazgo/contingencia).
 * Una fila por notice_id: reentregas/reintentos no crean análisis terminales duplicados.
 * Distinto de la evidencia original (findings) y del chat conversacional.
 */
export const eventAnalyses = sqliteTable(
  'event_analyses',
  {
    id: text('id').primaryKey(),
    runId: text('run_id')
      .notNull()
      .references(() => missionRuns.id),
    noticeId: text('notice_id')
      .notNull()
      .references(() => findings.id),
    /** pending | running | complete | failed */
    status: text('status').notNull().default('pending'),
    content: text('content').notNull().default(''),
    /** ai_interpretation cuando hay resultado del modelo. */
    provenance: text('provenance'),
    model: text('model'),
    usageJson: text('usage_json'),
    errorJson: text('error_json'),
    /**
     * Identidad del intento que posee el claim `running`.
     * Los writes terminales deben coincidir con este attempt_id.
     */
    attemptId: text('attempt_id'),
    /** Referencia al contexto POWER de la ejecución al encolar, si existía. */
    powerContextId: text('power_context_id'),
    /** Observación asociada al aviso (si la había al encolar). */
    observationId: text('observation_id'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    uniqueIndex('event_analyses_notice_uidx').on(table.noticeId),
    index('event_analyses_run_created_idx').on(table.runId, table.createdAt),
  ],
);

/**
 * Snapshots inmutables de contexto NASA POWER por zona/período/parámetros.
 * Varias filas pueden compartir cache_key (reintentos / carreras); sólo los `ready`
 * se reutilizan. Una vez asociado a una ejecución, el snapshot no se reescribe.
 */
export const powerContexts = sqliteTable(
  'power_contexts',
  {
    id: text('id').primaryKey(),
    /** Clave de reutilización: comunidad + estándar temporal + coords + período + parámetros. */
    cacheKey: text('cache_key').notNull(),
    status: text('status').notNull(),
    provider: text('provider').notNull(),
    queriedAt: integer('queried_at', { mode: 'timestamp_ms' }).notNull(),
    requestJson: text('request_json').notNull(),
    /** Snapshot normalizado (serie + metadatos) o detalle de error; suficiente para explicar respuestas. */
    payloadJson: text('payload_json').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('power_contexts_cache_key_idx').on(table.cacheKey)],
);

/** Asociación ejecución → contexto POWER utilizado (procedencia conservada por run). */
export const missionRunPowerContexts = sqliteTable('mission_run_power_contexts', {
  runId: text('run_id')
    .primaryKey()
    .references(() => missionRuns.id),
  powerContextId: text('power_context_id')
    .notNull()
    .references(() => powerContexts.id),
  attachedAt: integer('attached_at', { mode: 'timestamp_ms' }).notNull(),
});
