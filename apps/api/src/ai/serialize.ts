import type {
  AiTokenUsage,
  ConversationChannel,
  ConversationMessage,
  ConversationMessageRole,
  ConversationMessageStatus,
  MissionConversation,
} from '@agrover/contracts';
import type { ConversationMessageRow, ConversationRow } from '@agrover/db';

function isChannel(value: string): value is ConversationChannel {
  return value === 'dashboard' || value === 'whatsapp_simulated';
}

function isRole(value: string): value is ConversationMessageRole {
  return value === 'user' || value === 'assistant' || value === 'system';
}

function isStatus(value: string): value is ConversationMessageStatus {
  return (
    value === 'complete' ||
    value === 'streaming' ||
    value === 'failed' ||
    value === 'interrupted'
  );
}

function parseUsage(raw: string | null): AiTokenUsage | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    return {
      inputTokens: typeof record.inputTokens === 'number' ? record.inputTokens : null,
      outputTokens: typeof record.outputTokens === 'number' ? record.outputTokens : null,
      totalTokens: typeof record.totalTokens === 'number' ? record.totalTokens : null,
    };
  } catch {
    return null;
  }
}

function parseError(raw: string | null): { code: string; message: string } | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (typeof record.code !== 'string' || typeof record.message !== 'string') {
      return null;
    }
    return { code: record.code, message: record.message };
  } catch {
    return null;
  }
}

export function rowToConversationMessage(row: ConversationMessageRow): ConversationMessage {
  return {
    messageId: row.id,
    conversationId: row.conversationId,
    role: isRole(row.role) ? row.role : 'assistant',
    content: row.content,
    status: isStatus(row.status) ? row.status : 'complete',
    provenance: row.provenance === 'ai_interpretation' ? 'ai_interpretation' : null,
    model: row.model,
    usage: parseUsage(row.usageJson),
    error: parseError(row.errorJson),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function rowToMissionConversation(
  conversation: ConversationRow,
  messages: ConversationMessageRow[],
): MissionConversation {
  return {
    conversationId: conversation.id,
    runId: conversation.runId,
    channel: isChannel(conversation.channel) ? conversation.channel : 'dashboard',
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
    messages: messages.map(rowToConversationMessage),
  };
}
