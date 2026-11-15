/**
 * Public landing journey (#12): visitor → understand the service → open the demo.
 * Check static HTML and progressive enhancements without a browser.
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
const theme = readFileSync(
  join(publicDir, '../../../packages/ui-foundation/src/theme.css'),
  'utf8',
);

/** Approximate visible text without tags, scripts or repeated spaces. */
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
  assert.ok(match, `Missing section #${id}`);
  return match[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

describe('static landing', () => {
  it('ships an English document with a mobile viewport', () => {
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1.0"/);
    assert.match(html, /<title>[^<]*Agrover[^<]*<\/title>/);
  });

  it('references existing public assets or the generated locale bundle', () => {
    const refs = [...html.matchAll(/(?:href|src|poster)="(?!https?:|#|mailto:)([^"]+)"/g)].map(
      (m) => m[1].replace(/^\//, ''),
    );
    assert.ok(refs.length > 0);
    for (const ref of refs) {
      if (ref === 'locale.js') continue; // Bundled during the build and verified by test:built-ui.
      assert.ok(existsSync(join(publicDir, ref)), `Missing asset: ${ref}`);
    }
  });

  it('links to existing internal sections', () => {
    const anchors = [...html.matchAll(/href="#([\w-]+)"/g)].map((m) => m[1]);
    for (const anchor of anchors) {
      assert.match(html, new RegExp(`id="${anchor}"`), `Broken anchor: #${anchor}`);
    }
  });

  it('includes a 404 page with home navigation', () => {
    const notFound = readFileSync(join(publicDir, '404.html'), 'utf8');
    assert.match(notFound, /href="\/"/);
  });
});

describe('visitor → service understanding', () => {
  it('explains the problem and proposal', () => {
    const problema = sectionText('problema');
    assert.match(problema, /manual inspections/i);
    assert.match(problema, /agronomic decision/i);
    assert.match(text, /georeferenced visual evidence/i);
  });

  it('explains the roles of T.A.T.U., RoVertito and the agronomist', () => {
    const roles = sectionText('como-funciona');
    assert.match(roles, /T\.A\.T\.U\..*Observes|Observes.*T\.A\.T\.U\./s);
    assert.match(roles, /Assists\s+RoVertito/);
    assert.match(roles, /Decides\s+Agronomist/);
    assert.match(roles, /not a diagnosis/);
    assert.match(roles, /technical fleet operations/);
  });

  it('retains the multi-crop vision', () => {
    const alcance = sectionText('multicultivo');
    for (const crop of ['maize', 'soybean', 'wheat']) {
      assert.match(alcance, new RegExp(crop));
    }
    assert.match(alcance, /illustrative scenario/);
    assert.match(alcance, /signs of visible damage/);
  });

  it('distinguishes simulated from real data', () => {
    const demo = sectionText('demo');
    assert.match(demo, /Simulated/);
    assert.match(demo, /Real AI/);
    assert.match(demo, /NASA POWER/);
    assert.match(demo, /neither a rover measurement nor a forecast/);
    assert.match(demo, /Simulated channel/);
    assert.match(sectionText('limites'), /no physical rover/);
  });

  it('avoids unsupported field results or savings claims', () => {
    assert.doesNotMatch(text, /\d+\s?%/);
    assert.doesNotMatch(text, /guarantees|proven in the field/i);
    const ahorro = text.match(/[^.]*savings[^.]*\./gi) ?? [];
    for (const sentence of ahorro) {
      assert.match(sentence, /does not/, `Unsupported savings claim: "${sentence.trim()}"`);
    }
  });
});

describe('demonstration video', () => {
  it('shows its pending state until the pitch video is available', () => {
    const section = html.match(/<section[^>]*id="video"[\s\S]*?<\/section>/)[0];
    const video = sectionText('video');
    assert.match(video, /Video in preparation/);
    assert.match(video, /Independent of the dashboard/);
    assert.match(video, /neither synchronized with the simulation/);
    assert.doesNotMatch(section, /<video/);
    assert.match(html, /<meta name="agrover:video-src" content="\/media\/[\w-]+\.mp4"/);
  });
});

describe('hero background video', () => {
  const hero = html.match(/<section class="hero"[\s\S]*?<\/section>/)?.[0] ?? '';

  it('loops the muted animation with a poster', () => {
    const tag = hero.match(/<video\b[^>]*>/)?.[0] ?? '';
    for (const attr of ['autoplay', 'muted', 'loop', 'playsinline']) {
      assert.match(tag, new RegExp(`\\b${attr}\\b`), `Missing ${attr}`);
    }
    assert.match(tag, /poster="assets\/hero-rover-campo-poster\.jpg"/);
    assert.match(hero, /<source src="assets\/hero-rover-campo\.mp4" type="video\/mp4"/);
    assert.match(css, /\.hero-video\s*{[^}]*object-fit:\s*cover/);
  });

  it('keeps the video under 4 MB with a poster', () => {
    const mp4 = join(publicDir, 'assets', 'hero-rover-campo.mp4');
    assert.ok(statSync(mp4).size < 4 * 1024 * 1024, 'Video exceeds 4 MB');
    assert.ok(statSync(join(publicDir, 'assets', 'hero-rover-campo-poster.jpg')).size > 0);
  });

  it('identifies the 3D animation as illustrative', () => {
    assert.match(hero, /Illustrative 3D animation/);
    assert.match(hero, /not field footage/);
  });

  it('keeps the cream Agrover wordmark on the forest gradient', () => {
    assert.match(hero, /<p class="hero-brand">Agrover<\/p>/);
    assert.match(css, /\.hero-brand\s*{[^}]*color:\s*var\(--crema\)/);
    assert.match(
      css,
      /\.hero-shade\s*{[^}]*linear-gradient\(\s*90deg,\s*var\(--verde-profundo\) 0%/,
    );
  });

  it('pauses for reduced motion', () => {
    assert.equal(shouldPlayHeroVideo(true), false);
    assert.equal(shouldPlayHeroVideo(false), true);
  });
});

describe('palette and typography', () => {
  const palette = {
    primary: '#19382b',
    secondary: '#c8d8aa',
    background: '#f5f1e7',
    destructive: '#a84b30',
    foreground: '#232b26',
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

  it('defines the shared palette as CSS variables', () => {
    for (const [name, hex] of Object.entries(palette)) {
      assert.match(theme, new RegExp(`--${name}:\\s*${hex};`, 'i'));
    }
  });

  it('keeps the approved palette hue range', () => {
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
      assert.ok(!(b > r && b > g), `Unexpected blue hue: rgb(${r}, ${g}, ${b})`);
    }
    assert.doesNotMatch(source, /\bblue\b/i);
  });

  it('passes WCAG AA for text color combinations', () => {
    const pairs = [
      ['background', 'primary'],
      ['background', 'destructive'],
      ['foreground', 'background'],
      ['foreground', 'secondary'],
      ['destructive', 'background'],
    ];
    for (const [fg, bg] of pairs) {
      const ratio = contrast(palette[fg], palette[bg]);
      assert.ok(ratio >= 4.5, `${fg} on ${bg}: ${ratio.toFixed(2)}`);
    }
  });

  it('uses Plus Jakarta Sans 400/600/800 with system-ui fallback', () => {
    assert.match(html, /fonts\.googleapis\.com\/css2\?family=Plus\+Jakarta\+Sans:wght@400;600;800/);
    assert.match(css, /--font:\s*'Plus Jakarta Sans',\s*system-ui/);
    assert.match(
      css,
      /h1,\s*h2,\s*h3\s*{[^}]*font-weight:\s*800;[^}]*letter-spacing:\s*-0\.0\d+em/,
    );
  });
});

describe('demo access', () => {
  it('targets the published dashboard by default', () => {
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

  it('targets Vite dev locally', () => {
    for (const hostname of ['localhost', '127.0.0.1']) {
      assert.equal(
        resolveDashboardUrl({ hostname, configured: DEFAULT_DASHBOARD_URL }),
        LOCAL_DASHBOARD_URL,
      );
    }
  });

  it('uses the configured URL on other hosts', () => {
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
