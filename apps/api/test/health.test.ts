import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import '../src/index';

describe('API smoke', () => {
  it('responde /health con status ok', async () => {
    const response = await exports.default.fetch(
      new Request('https://example.com/health', {
        headers: { Origin: 'http://127.0.0.1:5173' },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://127.0.0.1:5173');

    const body = (await response.json()) as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('api');
  });
});
