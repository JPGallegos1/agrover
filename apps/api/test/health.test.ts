import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';

const origin = 'http://127.0.0.1:5173';

describe('API smoke', () => {
  it('responde /health con status ok', async () => {
    const response = await exports.default.fetch(
      new Request('https://example.com/health', {
        headers: { Origin: origin },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);

    const body = (await response.json()) as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('api');
  });
});
