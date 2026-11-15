/**
 * Recorrido público de la landing (#12): visitante → comprensión del servicio → acceso a la demo.
 * Comprueba el HTML publicado tal como lo sirve Static Assets, sin depender de un navegador.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_DASHBOARD_URL,
  LOCAL_DASHBOARD_URL,
  resolveDashboardUrl,
  shouldPlayHeroVideo,
} from '../public/app.js';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const html = readFileSync(join(publicDir, 'index.html'), 'utf8');
const css = readFileSync(join(publicDir, 'styles.css'), 'utf8');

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
    const refs = [...html.matchAll(/(?:href|src|poster)="(?!https?:|#|mailto:)([^"]+)"/g)].map(
      (m) => m[1].replace(/^\//, ''),
    );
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
  it('muestra su estado honestamente mientras falta el video del pitch', () => {
    const section = html.match(/<section[^>]*id="video"[\s\S]*?<\/section>/)[0];
    const video = sectionText('video');
    assert.match(video, /Video en preparación/);
    assert.match(video, /independiente del dashboard/);
    assert.match(video, /no está sincronizada con la simulación/);
    assert.doesNotMatch(section, /<video/);
    assert.match(html, /<meta name="agrover:video-src" content="\/media\/[\w-]+\.mp4"/);
  });
});

describe('hero con video de fondo', () => {
  const hero = html.match(/<section class="hero"[\s\S]*?<\/section>/)?.[0] ?? '';

  it('reproduce la animación en loop, silenciada y con poster', () => {
    const tag = hero.match(/<video\b[^>]*>/)?.[0] ?? '';
    for (const attr of ['autoplay', 'muted', 'loop', 'playsinline']) {
      assert.match(tag, new RegExp(`\\b${attr}\\b`), `falta ${attr}`);
    }
    assert.match(tag, /poster="assets\/hero-rover-campo-poster\.jpg"/);
    assert.match(hero, /<source src="assets\/hero-rover-campo\.mp4" type="video\/mp4"/);
    assert.match(css, /\.hero-video\s*{[^}]*object-fit:\s*cover/);
  });

  it('el video pesa menos de 4 MB y tiene poster', () => {
    const mp4 = join(publicDir, 'assets', 'hero-rover-campo.mp4');
    assert.ok(statSync(mp4).size < 4 * 1024 * 1024, 'el video supera 4 MB');
    assert.ok(statSync(join(publicDir, 'assets', 'hero-rover-campo-poster.jpg')).size > 0);
  });

  it('aclara que es una animación 3D y no una grabación de campo', () => {
    assert.match(hero, /Animación 3D ilustrativa/);
    assert.match(hero, /No es una grabación de campo/);
  });

  it('muestra el nombre Agrover en crema sobre el degradé verde profundo', () => {
    assert.match(hero, /<p class="hero-brand">Agrover<\/p>/);
    assert.match(css, /\.hero-brand\s*{[^}]*color:\s*var\(--crema\)/);
    assert.match(
      css,
      /\.hero-shade\s*{[^}]*linear-gradient\(\s*90deg,\s*var\(--verde-profundo\) 0%/,
    );
  });

  it('se pausa con prefers-reduced-motion', () => {
    assert.equal(shouldPlayHeroVideo(true), false);
    assert.equal(shouldPlayHeroVideo(false), true);
  });
});

describe('paleta y tipografía', () => {
  const palette = {
    'verde-profundo': '#19382b',
    salvia: '#c8d8aa',
    crema: '#f5f1e7',
    terracota: '#a84b30',
    'casi-negro': '#232b26',
  };
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it('define la paleta como variables CSS', () => {
    for (const [name, hex] of Object.entries(palette)) {
      assert.match(css, new RegExp(`--${name}:\\s*${hex};`, 'i'));
    }
  });

  it('no usa azul en ningún color', () => {
    const source = css + html;
    const hexes = [...source.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) =>
      [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)),
    );
    const rgbs = [...css.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)].map((m) =>
      m.slice(1, 4).map(Number),
    );
    const colors = [...hexes, ...rgbs];
    assert.ok(colors.length > 5);
    for (const [r, g, b] of colors) {
      assert.ok(!(b > r && b > g), `color azulado: rgb(${r}, ${g}, ${b})`);
    }
    assert.doesNotMatch(source, /\bblue\b/i);
  });

  it('cumple contraste WCAG AA en las combinaciones de texto', () => {
    const pairs = [
      ['crema', 'verde-profundo'],
      ['crema', 'terracota'],
      ['casi-negro', 'crema'],
      ['casi-negro', 'salvia'],
      ['terracota', 'crema'],
    ];
    for (const [fg, bg] of pairs) {
      const ratio = contrast(palette[fg], palette[bg]);
      assert.ok(ratio >= 4.5, `${fg} sobre ${bg}: ${ratio.toFixed(2)}`);
    }
  });

  it('usa Plus Jakarta Sans 400/600/800 con fallback system-ui', () => {
    assert.match(html, /fonts\.googleapis\.com\/css2\?family=Plus\+Jakarta\+Sans:wght@400;600;800/);
    assert.match(css, /--font:\s*'Plus Jakarta Sans',\s*system-ui/);
    assert.match(
      css,
      /h1,\s*h2,\s*h3\s*{[^}]*font-weight:\s*800;[^}]*letter-spacing:\s*-0\.0\d+em/,
    );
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
