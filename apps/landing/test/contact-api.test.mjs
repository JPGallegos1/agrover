import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildConfirmationEmail,
  buildLeadEmail,
  escapeHtml,
  parseAndValidateLead,
  sendResendEmail,
  verifyTurnstile,
} from '../src/contact.ts';

describe('parseAndValidateLead', () => {
  it('acepta un lead válido y recorta espacios', () => {
    const result = parseAndValidateLead({
      nombre: '  Ana  ',
      empresa: ' La Esperanza ',
      email: ' ana@campo.ar ',
      telefono: '',
      localidad: 'Rosario',
      hectareas: '120',
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.lead, {
      nombre: 'Ana',
      empresa: 'La Esperanza',
      email: 'ana@campo.ar',
      telefono: '',
      localidad: 'Rosario',
      hectareas: '120',
      turnstileToken: '',
      honeypot: '',
    });
  });

  it('rechaza campos faltantes o inválidos', () => {
    assert.equal(parseAndValidateLead({}).ok, false);
    assert.equal(parseAndValidateLead({ nombre: 'A', empresa: 'B', email: 'malo' }).ok, false);
    assert.equal(
      parseAndValidateLead({
        nombre: 'A',
        empresa: 'B',
        email: 'a@b.ar',
        telefono: 'abc',
      }).ok,
      false,
    );
    assert.equal(
      parseAndValidateLead({
        nombre: 'A',
        empresa: 'B',
        email: 'a@b.ar',
        hectareas: '-1',
      }).ok,
      false,
    );
  });

  it('lee honeypot y token de turnstile', () => {
    const result = parseAndValidateLead({
      nombre: 'A',
      empresa: 'B',
      email: 'a@b.ar',
      website: 'http://spam.example',
      'cf-turnstile-response': 'tok-123',
    });
    assert.equal(result.ok, true);
    assert.equal(result.lead.honeypot, 'http://spam.example');
    assert.equal(result.lead.turnstileToken, 'tok-123');
  });
});

describe('escapeHtml / emails', () => {
  it('escapa HTML en el cuerpo del lead', () => {
    assert.equal(escapeHtml('<script>'), '&lt;script&gt;');
    const mail = buildLeadEmail(
      {
        nombre: '<b>Ana</b>',
        empresa: 'Campo & Co',
        email: 'ana@campo.ar',
        telefono: '',
        localidad: '',
        hectareas: '',
        turnstileToken: '',
        honeypot: '',
      },
      { origin: 'https://agrover.lat', at: '2026-11-15T12:00:00.000Z' },
    );
    assert.match(mail.subject, /Ana/);
    assert.doesNotMatch(mail.html, /<b>Ana<\/b>/);
    assert.match(mail.html, /&lt;b&gt;Ana&lt;\/b&gt;/);
    assert.match(mail.html, /Campo &amp; Co/);
    assert.match(mail.text, /Origen: https:\/\/agrover\.lat/);
  });

  it('arma la confirmación en español', () => {
    const mail = buildConfirmationEmail({
      nombre: 'Ana',
      empresa: 'X',
      email: 'ana@campo.ar',
      telefono: '',
      localidad: '',
      hectareas: '',
      turnstileToken: '',
      honeypot: '',
    });
    assert.match(mail.subject, /Recibimos tu consulta/);
    assert.match(mail.text, /Hola Ana/);
    assert.match(mail.html, /contacto@agrover\.lat/);
  });
});

describe('verifyTurnstile', () => {
  it('envía secret, token y remoteip a siteverify', async () => {
    /** @type {URLSearchParams | null} */
    let body = null;
    const ok = await verifyTurnstile({
      secret: 'sec',
      token: 'tok',
      remoteip: '1.2.3.4',
      fetchImpl: async (_url, init) => {
        body = new URLSearchParams(String(init.body));
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      },
    });
    assert.equal(ok, true);
    assert.equal(body.get('secret'), 'sec');
    assert.equal(body.get('response'), 'tok');
    assert.equal(body.get('remoteip'), '1.2.3.4');
  });
});

describe('sendResendEmail', () => {
  it('POSTea a Resend con Bearer y reply_to', async () => {
    /** @type {RequestInit | null} */
    let init = null;
    const result = await sendResendEmail({
      apiKey: 're_test',
      to: 'jpgallegos20@gmail.com',
      subject: 'Hola',
      html: '<p>x</p>',
      text: 'x',
      replyTo: 'ana@campo.ar',
      fetchImpl: async (url, options) => {
        assert.equal(url, 'https://api.resend.com/emails');
        init = options;
        return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 });
      },
    });
    assert.equal(result.ok, true);
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer re_test');
    const payload = JSON.parse(String(init.body));
    assert.equal(payload.from, 'Agrover <contacto@agrover.lat>');
    assert.deepEqual(payload.to, ['jpgallegos20@gmail.com']);
    assert.equal(payload.reply_to, 'ana@campo.ar');
  });
});
