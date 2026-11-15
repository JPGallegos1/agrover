import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Esquema D1 alineado con ADR-0010 / issue #3:
 * registros canónicos de ejecuciones, observaciones, eventos, hallazgos y conversaciones.
 *
 * T1 (#4): mission_runs conserva el snapshot de escenario y de rovers iniciales.
 * Tablas posteriores se amplían en entregas siguientes sin mezclar historiales.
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
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const observations = sqliteTable('observations', {
  id: text('id').primaryKey(),
  runId: text('run_id')
    .notNull()
    .references(() => missionRuns.id),
  sequence: integer('sequence').notNull(),
  capturedAt: integer('captured_at', { mode: 'timestamp_ms' }).notNull(),
  receivedAt: integer('received_at', { mode: 'timestamp_ms' }),
  payloadJson: text('payload_json').notNull(),
});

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

export const conversations = sqliteTable('conversations', {
  id: text('id').primaryKey(),
  runId: text('run_id')
    .notNull()
    .references(() => missionRuns.id),
  channel: text('channel').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});
