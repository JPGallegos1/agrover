import type { OpenAiHttpFetch } from './openai-http-fetch';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sseBody(
  events: Array<{ event?: string; data: unknown }>,
): string {
  return (
    events
      .map((item) => {
        const lines: string[] = [];
        if (item.event) {
          lines.push(`event: ${item.event}`);
        }
        lines.push(`data: ${JSON.stringify(item.data)}`);
        return `${lines.join('\n')}\n\n`;
      })
      .join('') + 'data: [DONE]\n\n'
  );
}

function toolNames(body: JsonRecord): string[] {
  const tools = body.tools;
  if (!Array.isArray(tools)) {
    return [];
  }
  return tools
    .map((tool) => (isRecord(tool) && typeof tool.name === 'string' ? tool.name : null))
    .filter((name): name is string => Boolean(name));
}

/** Extrae NOTICE_ID=... del prompt de análisis de eventos (T7). */
function extractNoticeIdFromInput(body: JsonRecord): string | null {
  const input = body.input;
  if (!Array.isArray(input)) {
    return null;
  }
  for (const item of input) {
    if (!isRecord(item)) {
      continue;
    }
    const content = item.content;
    const texts: string[] = [];
    if (typeof content === 'string') {
      texts.push(content);
    } else if (Array.isArray(content)) {
      for (const part of content) {
        if (isRecord(part) && typeof part.text === 'string') {
          texts.push(part.text);
        }
      }
    }
    for (const text of texts) {
      const match = text.match(/NOTICE_ID=([^\s]+)/);
      if (match?.[1]) {
        return match[1];
      }
    }
  }
  return null;
}

function inputHasFunctionOutput(body: JsonRecord): boolean {
  const input = body.input;
  if (!Array.isArray(input)) {
    return false;
  }
  return input.some((item) => isRecord(item) && item.type === 'function_call_output');
}

function extractFunctionOutputs(body: JsonRecord): Array<{ callId: string; output: string }> {
  const input = body.input;
  if (!Array.isArray(input)) {
    return [];
  }
  const results: Array<{ callId: string; output: string }> = [];
  for (const item of input) {
    if (!isRecord(item) || item.type !== 'function_call_output') {
      continue;
    }
    const callId = typeof item.call_id === 'string' ? item.call_id : 'call_unknown';
    const output = typeof item.output === 'string' ? item.output : JSON.stringify(item.output ?? {});
    results.push({ callId, output });
  }
  return results;
}

function buildFactualReply(outputs: Array<{ output: string }>): string {
  const snippets: string[] = [];
  for (const item of outputs) {
    try {
      const parsed: unknown = JSON.parse(item.output);
      if (!isRecord(parsed)) {
        continue;
      }
      if (typeof parsed.runId === 'string') {
        snippets.push(`Ejecución ${parsed.runId}`);
      }
      if (typeof parsed.runStatus === 'string') {
        snippets.push(`estado canónico ${parsed.runStatus}`);
      }
      if (typeof parsed.linkStatus === 'string') {
        snippets.push(
          `enlace ${parsed.linkStatus}` +
            (typeof parsed.pendingCaptureCount === 'number'
              ? ` (pendientes no recibidas: ${parsed.pendingCaptureCount})`
              : ''),
        );
      }
      if (Array.isArray(parsed.observationIds)) {
        const ids = parsed.observationIds.filter((id): id is string => typeof id === 'string');
        snippets.push(
          ids.length > 0
            ? `observaciones recibidas: ${ids.join(', ')}`
            : 'sin observaciones recibidas todavía',
        );
      }
      if (Array.isArray(parsed.noticeIds)) {
        const ids = parsed.noticeIds.filter((id): id is string => typeof id === 'string');
        if (ids.length > 0) {
          snippets.push(`avisos: ${ids.join(', ')}`);
        }
      }
      if (parsed.powerStatus != null) {
        snippets.push(
          `POWER ${String(parsed.powerStatus)}` +
            (parsed.powerProvenance ? ` (${String(parsed.powerProvenance)})` : ''),
        );
      }
      if (parsed.found === true && isRecord(parsed.observation)) {
        const observationId =
          typeof parsed.observation.observationId === 'string'
            ? parsed.observation.observationId
            : 'desconocido';
        snippets.push(`detalle de observación ${observationId} (sintético)`);
      }
      if (parsed.found === true && isRecord(parsed.notice)) {
        const noticeId =
          typeof parsed.notice.noticeId === 'string' ? parsed.notice.noticeId : 'desconocido';
        snippets.push(`detalle de aviso ${noticeId}`);
      }
      if (parsed.available === true && isRecord(parsed.power)) {
        snippets.push(
          `contexto POWER regional disponible (procedencia ${String(parsed.power.provenance ?? 'external_power')})`,
        );
      }
      if (typeof parsed.note === 'string' && parsed.note.length > 0 && snippets.length < 2) {
        snippets.push(parsed.note);
      }
    } catch {
      // Ignorar salidas no JSON.
    }
  }

  if (snippets.length === 0) {
    return (
      'Respuesta controlada del proveedor de prueba: no hubo salidas de herramientas interpretables. ' +
      'No invento mediciones ni contexto externo.'
    );
  }

  return (
    `Interpretación (proveedor controlado, ai_interpretation) basada en registros consultados: ${snippets.join('; ')}. ` +
    'Los datos medidos/simulados no se sustituyen por esta lectura; contrastalos en el dashboard.'
  );
}

function functionCallSse(toolName: string, callId: string, argsJson: string): Response {
  const item = {
    type: 'function_call',
    id: `fc_${callId}`,
    call_id: callId,
    name: toolName,
    arguments: argsJson,
    status: 'completed',
  };
  return new Response(
    sseBody([
      {
        event: 'response.created',
        data: {
          type: 'response.created',
          response: { id: 'resp_ctrl_1', status: 'in_progress', model: 'gpt-6-luna' },
        },
      },
      {
        event: 'response.output_item.added',
        data: { type: 'response.output_item.added', output_index: 0, item: { ...item, status: 'in_progress' } },
      },
      {
        event: 'response.function_call_arguments.delta',
        data: {
          type: 'response.function_call_arguments.delta',
          output_index: 0,
          delta: argsJson,
        },
      },
      {
        event: 'response.function_call_arguments.done',
        data: {
          type: 'response.function_call_arguments.done',
          output_index: 0,
          arguments: argsJson,
        },
      },
      {
        event: 'response.output_item.done',
        data: { type: 'response.output_item.done', output_index: 0, item },
      },
      {
        event: 'response.completed',
        data: {
          type: 'response.completed',
          response: {
            id: 'resp_ctrl_1',
            status: 'completed',
            model: 'gpt-6-luna',
            output: [item],
            usage: { input_tokens: 12, output_tokens: 8, total_tokens: 20 },
          },
        },
      },
    ]),
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  );
}

function textSse(text: string): Response {
  const message = {
    type: 'message',
    id: 'msg_ctrl_1',
    role: 'assistant',
    status: 'completed',
    content: [{ type: 'output_text', text }],
  };
  return new Response(
    sseBody([
      {
        event: 'response.created',
        data: {
          type: 'response.created',
          response: { id: 'resp_ctrl_2', status: 'in_progress', model: 'gpt-6-luna' },
        },
      },
      {
        event: 'response.output_item.added',
        data: {
          type: 'response.output_item.added',
          output_index: 0,
          item: { ...message, status: 'in_progress', content: [] },
        },
      },
      {
        event: 'response.content_part.added',
        data: {
          type: 'response.content_part.added',
          output_index: 0,
          content_index: 0,
          part: { type: 'output_text', text: '' },
        },
      },
      {
        event: 'response.output_text.delta',
        data: {
          type: 'response.output_text.delta',
          output_index: 0,
          content_index: 0,
          delta: text,
        },
      },
      {
        event: 'response.output_text.done',
        data: {
          type: 'response.output_text.done',
          output_index: 0,
          content_index: 0,
          text,
        },
      },
      {
        event: 'response.content_part.done',
        data: {
          type: 'response.content_part.done',
          output_index: 0,
          content_index: 0,
          part: { type: 'output_text', text },
        },
      },
      {
        event: 'response.output_item.done',
        data: { type: 'response.output_item.done', output_index: 0, item: message },
      },
      {
        event: 'response.completed',
        data: {
          type: 'response.completed',
          response: {
            id: 'resp_ctrl_2',
            status: 'completed',
            model: 'gpt-6-luna',
            output: [message],
            usage: { input_tokens: 40, output_tokens: 30, total_tokens: 70 },
          },
        },
      },
    ]),
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  );
}

export type ControlledOpenAiFetchMode = 'ok' | 'http_error';

export interface ControlledOpenAiFetchOptions {
  /** `http_error` simula un fallo HTTP del proveedor (p. ej. 429) sin llamar a OpenAI real. */
  mode?: ControlledOpenAiFetchMode;
  /** Código HTTP del fallo cuando `mode === 'http_error'` (por defecto 429). */
  errorStatus?: number;
  /** Mensaje de error expuesto al cliente. */
  errorMessage?: string;
}

/**
 * Sustituto controlado de la frontera HTTP de OpenAI Responses.
 * Primera vuelta: solicita get_available_context; luego responde citando salidas de herramientas.
 */
export function createControlledOpenAiFetch(
  options: ControlledOpenAiFetchOptions = {},
): OpenAiHttpFetch {
  const mode = options.mode ?? 'ok';
  return async (input, init) => {
    const url = String(input);
    if (!url.includes('/v1/responses')) {
      return new Response(JSON.stringify({ error: 'not_found' }), { status: 404 });
    }

    if (mode === 'http_error') {
      const status = options.errorStatus ?? 429;
      const message = options.errorMessage ?? 'Cuota del proveedor agotada (fixture controlado)';
      return new Response(
        JSON.stringify({
          error: {
            message,
            type: 'insufficient_quota',
            code: 'insufficient_quota',
          },
        }),
        { status, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const rawBody = init?.body ? String(init.body) : '{}';
    let body: JsonRecord;
    try {
      const parsed: unknown = JSON.parse(rawBody);
      body = isRecord(parsed) ? parsed : {};
    } catch {
      body = {};
    }

    if (!inputHasFunctionOutput(body)) {
      const names = toolNames(body);
      const noticeId = extractNoticeIdFromInput(body);
      if (noticeId && names.includes('get_notice')) {
        return functionCallSse(
          'get_notice',
          'call_ctrl_1',
          JSON.stringify({ noticeId }),
        );
      }
      const preferred = names.includes('get_available_context')
        ? 'get_available_context'
        : (names[0] ?? 'get_available_context');
      return functionCallSse(preferred, 'call_ctrl_1', '{}');
    }

    return textSse(buildFactualReply(extractFunctionOutputs(body)));
  };
}
