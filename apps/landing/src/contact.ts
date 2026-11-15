/** Campos del lead enviados por el formulario de contacto. */
export interface ContactLead {
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  localidad: string;
  hectareas: string;
  /** Token de Turnstile (si el secret está configurado). */
  turnstileToken: string;
  /** Honeypot: si viene con valor, se trata como spam silencioso. */
  honeypot: string;
}

export type ContactParseResult =
  | { ok: true; lead: ContactLead }
  | { ok: false; error: string };

const MAX_LEN = {
  nombre: 120,
  empresa: 160,
  email: 254,
  telefono: 40,
  localidad: 120,
  hectareas: 32,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s()-]{6,}$/;

const FROM_ADDRESS = 'Agrover <contacto@agrover.lat>';

function trimField(value: unknown, max: number): string {
  return String(value ?? '')
    .trim()
    .slice(0, max);
}

function pick(
  data: Record<string, unknown>,
  ...keys: string[]
): unknown {
  for (const key of keys) {
    if (key in data && data[key] != null && String(data[key]).length > 0) {
      return data[key];
    }
  }
  return data[keys[0]!] ?? '';
}

/** Parsea JSON o form-urlencoded/multipart a un mapa plano de campos. */
export async function readBodyFields(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const raw = (await request.json()) as unknown;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as Record<string, unknown>;
    }
    return {};
  }
  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    const form = await request.formData();
    const out: Record<string, unknown> = {};
    form.forEach((value, key) => {
      if (typeof value === 'string') {
        out[key] = value;
      }
    });
    return out;
  }
  // Intento JSON por defecto si el body no está vacío.
  try {
    const raw = (await request.json()) as unknown;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as Record<string, unknown>;
    }
  } catch {
    // ignore
  }
  return {};
}

/** Valida y normaliza el lead. No incluye lógica de spam/Turnstile. */
export function parseAndValidateLead(data: Record<string, unknown>): ContactParseResult {
  const lead: ContactLead = {
    nombre: trimField(pick(data, 'nombre'), MAX_LEN.nombre),
    empresa: trimField(pick(data, 'empresa'), MAX_LEN.empresa),
    email: trimField(pick(data, 'email'), MAX_LEN.email),
    telefono: trimField(pick(data, 'telefono'), MAX_LEN.telefono),
    localidad: trimField(pick(data, 'localidad'), MAX_LEN.localidad),
    hectareas: trimField(pick(data, 'hectareas'), MAX_LEN.hectareas),
    turnstileToken: trimField(
      pick(data, 'cf-turnstile-response', 'turnstileToken', 'turnstile'),
      2048,
    ),
    honeypot: trimField(pick(data, 'website', 'honeypot'), 200),
  };

  if (!lead.nombre) {
    return { ok: false, error: 'Falta el nombre.' };
  }
  if (!lead.empresa) {
    return { ok: false, error: 'Falta el campo o empresa.' };
  }
  if (!lead.email || !EMAIL_RE.test(lead.email)) {
    return { ok: false, error: 'Ingresá un email válido.' };
  }
  if (lead.telefono && !PHONE_RE.test(lead.telefono)) {
    return { ok: false, error: 'Ingresá un teléfono válido.' };
  }
  if (lead.hectareas) {
    const n = Number(lead.hectareas.replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) {
      return { ok: false, error: 'Ingresá una cantidad de hectáreas válida.' };
    }
  }

  return { ok: true, lead };
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fieldRows(lead: ContactLead): Array<[string, string]> {
  return [
    ['Nombre', lead.nombre],
    ['Campo o empresa', lead.empresa],
    ['Email', lead.email],
    ['Teléfono', lead.telefono || '—'],
    ['Localidad', lead.localidad || '—'],
    ['Hectáreas aproximadas', lead.hectareas || '—'],
  ];
}

export function buildLeadEmail(lead: ContactLead, meta: { origin: string; at: string }) {
  const rows = fieldRows(lead);
  const subject = `Nuevo contacto Agrover: ${lead.nombre} — ${lead.empresa}`;
  const text = [
    'Nuevo contacto desde la landing de Agrover',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    `Origen: ${meta.origin}`,
    `Fecha: ${meta.at}`,
  ].join('\n');

  const htmlRows = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#4a524c;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;color:#232b26"><strong>${escapeHtml(value)}</strong></td></tr>`,
    )
    .join('');

  const html = `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;color:#232b26;line-height:1.5">
<p>Nuevo contacto desde la landing de Agrover.</p>
<table style="border-collapse:collapse">${htmlRows}</table>
<p style="margin-top:16px;color:#4a524c;font-size:14px">Origen: ${escapeHtml(meta.origin)}<br/>Fecha: ${escapeHtml(meta.at)}</p>
</body></html>`;

  return { subject, text, html };
}

export function buildConfirmationEmail(lead: ContactLead) {
  const subject = 'Recibimos tu consulta — Agrover';
  const text = [
    `Hola ${lead.nombre},`,
    '',
    'Gracias por escribirnos. Recibimos tus datos y te vamos a contactar pronto para coordinar la demo de Agrover.',
    '',
    'Si preferís, también podés escribirnos a contacto@agrover.lat.',
    '',
    '— Equipo Agrover',
  ].join('\n');

  const html = `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;color:#232b26;line-height:1.5">
<p>Hola ${escapeHtml(lead.nombre)},</p>
<p>Gracias por escribirnos. Recibimos tus datos y te vamos a contactar pronto para coordinar la demo de Agrover.</p>
<p>Si preferís, también podés escribirnos a <a href="mailto:contacto@agrover.lat">contacto@agrover.lat</a>.</p>
<p>— Equipo Agrover</p>
</body></html>`;

  return { subject, text, html };
}

export async function verifyTurnstile(opts: {
  secret: string;
  token: string;
  remoteip?: string;
  fetchImpl?: typeof fetch;
}): Promise<boolean> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const body = new URLSearchParams();
  body.set('secret', opts.secret);
  body.set('response', opts.token);
  if (opts.remoteip) {
    body.set('remoteip', opts.remoteip);
  }
  const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    return false;
  }
  const data = (await res.json()) as { success?: boolean };
  return data.success === true;
}

export async function sendResendEmail(opts: {
  apiKey: string;
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM_ADDRESS,
      to: Array.isArray(opts.to) ? opts.to : [opts.to],
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return {
      ok: false,
      error: `Resend respondió ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    };
  }
  const data = (await res.json().catch(() => ({}))) as { id?: string };
  return { ok: true, id: data.id };
}

export { FROM_ADDRESS };
