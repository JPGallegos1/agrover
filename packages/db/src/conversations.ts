import { and, asc, eq } from 'drizzle-orm';

import type { Db } from './index';
import { conversationMessages, conversations } from './schema';

export type ConversationRow = typeof conversations.$inferSelect;
export type NewConversationRow = typeof conversations.$inferInsert;
export type ConversationMessageRow = typeof conversationMessages.$inferSelect;
export type NewConversationMessageRow = typeof conversationMessages.$inferInsert;

export async function findConversationByRunAndChannel(
  db: Db,
  runId: string,
  channel: string,
): Promise<ConversationRow | undefined> {
  return db
    .select()
    .from(conversations)
    .where(and(eq(conversations.runId, runId), eq(conversations.channel, channel)))
    .get();
}

export async function findConversationById(
  db: Db,
  conversationId: string,
): Promise<ConversationRow | undefined> {
  return db.select().from(conversations).where(eq(conversations.id, conversationId)).get();
}

export async function insertConversation(
  db: Db,
  row: NewConversationRow,
): Promise<ConversationRow> {
  return db.insert(conversations).values(row).returning().get();
}

/**
 * Crea la conversación del canal si no existe (único por runId+channel).
 * Ante carrera, relee la fila ganadora en lugar de duplicar.
 */
export async function ensureConversationForRunChannel(
  db: Db,
  row: NewConversationRow,
): Promise<ConversationRow> {
  const inserted = await db
    .insert(conversations)
    .values(row)
    .onConflictDoNothing()
    .returning()
    .get();
  if (inserted) {
    return inserted;
  }
  const existing = await findConversationByRunAndChannel(db, row.runId, row.channel);
  if (!existing) {
    throw new Error(
      `No se pudo obtener la conversación para run=${row.runId} channel=${row.channel}`,
    );
  }
  return existing;
}

export async function touchConversation(
  db: Db,
  conversationId: string,
  updatedAt: Date,
): Promise<ConversationRow | undefined> {
  return db
    .update(conversations)
    .set({ updatedAt })
    .where(eq(conversations.id, conversationId))
    .returning()
    .get();
}

export async function listMessagesByConversation(
  db: Db,
  conversationId: string,
): Promise<ConversationMessageRow[]> {
  return db
    .select()
    .from(conversationMessages)
    .where(eq(conversationMessages.conversationId, conversationId))
    .orderBy(asc(conversationMessages.createdAt))
    .all();
}

export async function insertMessage(
  db: Db,
  row: NewConversationMessageRow,
): Promise<ConversationMessageRow> {
  return db.insert(conversationMessages).values(row).returning().get();
}

export async function updateMessage(
  db: Db,
  messageId: string,
  patch: {
    content?: string;
    status?: string;
    provenance?: string | null;
    model?: string | null;
    usageJson?: string | null;
    errorJson?: string | null;
    updatedAt: Date;
  },
): Promise<ConversationMessageRow | undefined> {
  return db
    .update(conversationMessages)
    .set(patch)
    .where(eq(conversationMessages.id, messageId))
    .returning()
    .get();
}

export async function findMessageById(
  db: Db,
  messageId: string,
): Promise<ConversationMessageRow | undefined> {
  return db.select().from(conversationMessages).where(eq(conversationMessages.id, messageId)).get();
}
