import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Minimal scaffold aligned with ADR-0010 / issue #3:
 * D1 stores canonical mission runs, observations, events, findings and
 * conversations. Detailed columns will be added during domain implementation;
 * this scaffold establishes only identities and basic relationships.
 */

export const missionRuns = sqliteTable('mission_runs', {
  id: text('id').primaryKey(),
  scenarioKey: text('scenario_key').notNull(),
  status: text('status').notNull().default('pending'),
  seed: text('seed'),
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
