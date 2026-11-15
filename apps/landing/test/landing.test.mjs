/**
 * Recorrido público de la landing (#12): visitante → comprensión del servicio → acceso a la demo.
 * Comprueba el HTML publicado tal como lo sirve Static Assets, sin depender de un navegador.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DEFAULT_DASHBOARD_URL, LOCAL_DASHBOARD_URL, resolveDashboardUrl } from '../public/app.js';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const html = readFileSync(join(publicDir, 'index.html'), 'utf8');

/** Texto visible aproximado: sin etiquetas, scripts ni espacios repetidos. */
const text = html
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ');

function attributesOf(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], m[2] ?? '']),
  );
}

function sectionText(id) {
  const match = html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`));
  assert.ok(match, `falta la sección #${id}`);
  return match[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

describe('landing estática', () => {
  it('es un documento en español legible en móvil', () => {
    assert.match(html, /<html lang="es">/);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1.0"/);
    assert.match(html, /<title>[^<]*Agrover[^<]*<\/title>/);
  });

  it('referencia sólo activos que existen en public/', () => {
    const refs = [...html.matchAll(/(?:href|src)="(\/[^"#]+)"/g)].map((m) => m[1]);
    assert.ok(refs.length > 0);
    for (const ref of refs) {
      assert.ok(existsSync(join(publicDir, ref)), `activo inexistente: ${ref}`);
    }
  });

  it('los enlaces internos apuntan a secciones existentes', () => {
    const anchors = [...html.matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]);
    for (const anchor of anchors) {
      assert.match(html, new RegExp(`id="${anchor}"`), `ancla rota: #${anchor}`);
    }
  });

  it('incluye una página 404 con regreso al inicio', () => {
    const notFound = readFileSync(join(publicDir, '404.html'), 'utf8');
    assert.match(notFound, /href="\/"/);
  });
});

describe('recorrido visitante → comprensión del servicio', () => {
  it('explica el problema y la propuesta', () => {
    const problema = sectionText('problema');
    assert.match(problema, /recorridas manuales/i);
    assert.match(problema, /decisión agronómica/i);
    assert.match(text, /evidencia visual georreferenciada/i);
  });

  it('presenta las funciones de T.A.T.U., RoVertito y el ingeniero agrónomo', () => {
    const roles = sectionText('como-funciona');
    assert.match(roles, /T\.A\.T\.U\..*Observa|Observa.*T\.A\.T\.U\./s);
    assert.match(roles, /Asiste\s+RoVertito/);
    assert.match(roles, /Decide\s+Ingeniero agrónomo/);
    assert.match(roles, /no un diagnóstico/);
    assert.match(roles, /operación técnica de la flota/);
  });

  it('mantiene la visión multicultivo sin fijar el producto a un cultivo', () => {
    const alcance = sectionText('multicultivo');
    for (const crop of ['maíz', 'soja', 'trigo']) {
      assert.match(alcance, new RegExp(crop));
    }
    assert.match(alcance, /escenario ilustrativo/);
    assert.match(alcance, /indicios de daño visible/);
  });

  it('distingue lo simulado de lo real', () => {
    const demo = sectionText('demo');
    assert.match(demo, /Simulado/);
    assert.match(demo, /IA real/);
    assert.match(demo, /NASA POWER/);
    assert.match(demo, /no es una medición del rover ni un pronóstico/);
    assert.match(demo, /Canal simulado/);
    assert.match(sectionText('limites'), /No hay un rover físico/);
  });

  it('no afirma resultados de campo, porcentajes ni ahorros medidos', () => {
    assert.doesNotMatch(text, /\d+\s?%/);
    assert.doesNotMatch(text, /garantiza|comprobad[oa] en campo|validad[oa] en campo/i);
    const ahorro = text.match(/[^.]*ahorr[^.]*\./gi) ?? [];
    for (const sentence of ahorro) {
      assert.match(sentence, /\bNo\b/, `mención de ahorro sin negar: "${sentence.trim()}"`);
    }
  });
});

describe('video demostrativo', () => {
  it('muestra su estado honestamente mientras falta el activo', () => {
    const video = sectionText('video');
    assert.match(video, /Video en preparación/);
    assert.match(video, /independiente del dashboard/);
    assert.match(video, /no está sincronizada con la simulación/);
    assert.doesNotMatch(html, /<video/);
    assert.match(html, /<meta name="agrover:video-src" content="\/media\/[\w-]+\.mp4"/);
  });
});

describe('acceso a la demo', () => {
  it('el llamado principal y los demás enlaces llevan al dashboard publicado', () => {
    const links = [...html.matchAll(/<a\b[^>]*data-dashboard-link[^>]*>/g)].map((m) =>
      attributesOf(m[0]),
    );
    assert.ok(links.length >= 2);
    for (const link of links) {
      assert.equal(link.href, DEFAULT_DASHBOARD_URL);
    }
    assert.ok(links.some((link) => link.id === 'cta-demo'));
    assert.match(html, /<meta name="agrover:dashboard-url" content="https:\/\/dash\.agrover\.ar"/);
  });

  it('en local apunta al dashboard de vite dev', () => {
    for (const hostname of ['localhost', '127.0.0.1']) {
      assert.equal(
        resolveDashboardUrl({ hostname, configured: DEFAULT_DASHBOARD_URL }),
        LOCAL_DASHBOARD_URL,
      );
    }
  });

  it('en cualquier otro host usa la URL configurada', () => {
    assert.equal(
      resolveDashboardUrl({ hostname: 'agrover.ar', configured: 'https://dash.agrover.ar' }),
      'https://dash.agrover.ar',
    );
    assert.equal(
      resolveDashboardUrl({
        hostname: 'agrover-landing.example.workers.dev',
        configured: undefined,
      }),
      DEFAULT_DASHBOARD_URL,
    );
  });
});
