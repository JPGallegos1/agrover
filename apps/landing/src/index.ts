import {
  buildConfirmationEmail,
  buildLeadEmail,
  parseAndValidateLead,
  readBodyFields,
  sendResendEmail,
  verifyTurnstile,
} from './contact';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
} as const;

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function handleConfig(env: Env): Response {
  const siteKey = env.TURNSTILE_SITE_KEY?.trim() || null;
  return json(200, { turnstileSiteKey: siteKey || null });
}

async function sendConfirmationBestEffort(
  lead: Parameters<typeof buildConfirmationEmail>[0],
  apiKey: string,
): Promise<void> {
  try {
    const confirm = buildConfirmationEmail(lead);
    const confirmResult = await sendResendEmail({
      apiKey,
      to: lead.email,
      subject: confirm.subject,
      html: confirm.html,
      text: confirm.text,
    });
    if (!confirmResult.ok) {
      console.error('contact confirmation email failed', confirmResult.error);
    }
  } catch (err) {
    console.error('contact confirmation email threw', err);
  }
}

async function handleContact(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  if (request.method !== 'POST') {
    return json(405, { ok: false, error: 'Método no permitido.' });
  }

  let data: Record<string, unknown>;
  try {
    data = await readBodyFields(request);
  } catch {
    return json(400, { ok: false, error: 'No pudimos leer el cuerpo del pedido.' });
  }

  const parsed = parseAndValidateLead(data);
  if (!parsed.ok) {
    return json(400, { ok: false, error: parsed.error });
  }
  const { lead } = parsed;

  // Honeypot: silenciosamente OK para no enseñar a los bots.
  if (lead.honeypot) {
    return json(200, { ok: true });
  }

  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim();
  if (turnstileSecret) {
    if (!lead.turnstileToken) {
      return json(400, { ok: false, error: 'Falta la verificación anti-spam.' });
    }
    const remoteip = request.headers.get('CF-Connecting-IP') ?? undefined;
    const valid = await verifyTurnstile({
      secret: turnstileSecret,
      token: lead.turnstileToken,
      remoteip,
    });
    if (!valid) {
      return json(400, { ok: false, error: 'La verificación anti-spam falló. Probá de nuevo.' });
    }
  }

  const apiKey = env.RESEND_API_KEY?.trim();
  const contactTo = env.CONTACT_TO?.trim();
  if (!apiKey || !contactTo) {
    return json(500, {
      ok: false,
      error: 'El envío de correo no está configurado todavía.',
    });
  }

  const origin = request.headers.get('Origin') || new URL(request.url).origin;
  const at = new Date().toISOString();
  const leadMail = buildLeadEmail(lead, { origin, at });

  const sent = await sendResendEmail({
    apiKey,
    to: contactTo,
    subject: leadMail.subject,
    html: leadMail.html,
    text: leadMail.text,
    replyTo: lead.email,
  });

  if (!sent.ok) {
    console.error('contact lead email failed', sent.error);
    return json(502, {
      ok: false,
      error:
        'No pudimos enviar tu mensaje. Probá de nuevo o escribinos a contacto@agrover.lat.',
    });
  }

  // Confirmación al lead sólo con Turnstile configurado (evita email-bombing a terceros).
  // Fuera del camino crítico: waitUntil no bloquea el {ok:true} al cliente.
  if (turnstileSecret) {
    ctx.waitUntil(sendConfirmationBestEffort(lead, apiKey));
  }

  return json(200, { ok: true });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/config' && request.method === 'GET') {
      return handleConfig(env);
    }

    if (url.pathname === '/api/contact') {
      return handleContact(request, env, ctx);
    }

    // Con run_worker_first: ["/api/*"] el resto no debería llegar acá;
    // por si acaso, reenviamos a Static Assets.
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
