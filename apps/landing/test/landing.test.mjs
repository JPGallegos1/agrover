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
  HEADER_GLASS_THRESHOLD,
  isHeaderAtTop,
  shouldPlayHeroVideo,
  CONTACT_EMAIL,
  REQUIRED_CONTACT_FIELDS,
  validateContact,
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
      assert.ok(
        existsSync(join(publicDir, ref)) || existsSync(join(publicDir, `${ref}.html`)),
        `activo inexistente: ${ref}`,
      );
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

describe('mapa de humedad del suelo por profundidad', () => {
  it('se abre desde la landing mediante Ver cómo funciona, sin iniciar una misión', () => {
    const section = html.match(/<section id="mapa-de-calor"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(section, /<a\b[^>]*href="\/mapa-de-calor"[^>]*>\s*Ver cómo funciona\s*<\/a>/);
    const page = readFileSync(join(publicDir, 'mapa-de-calor.html'), 'utf8');
    assert.match(page, /<h1>Mapa de humedad del suelo por profundidad<\/h1>/);
    assert.match(page, /Misión de demostración/);
    assert.match(page, /<a\b[^>]*href="\/"/);
  });

  it('ofrece controles para la grabación y explica el recorrido aunque todavía no se publique', () => {
    const page = readFileSync(join(publicDir, 'mapa-de-calor.html'), 'utf8');
    const player = attributesOf(page.match(/<video\b[^>]*>/)?.[0] ?? '');
    assert.ok('controls' in player);
    assert.ok('playsinline' in player);
    assert.ok(!('autoplay' in player));
    assert.equal(player['data-src'], 'assets/mapa-de-calor.mp4');
    assert.doesNotMatch(page, /\ssrc="[^"]*mapa-de-calor\.mp4"/);
    assert.match(page, /grabación no está disponible/);
    assert.match(page, /Ver en el mapa/);
    assert.match(page, /10 y 20 cm/);
    assert.match(page, /punto de referencia y otro de contraste/);

    const recording = join(publicDir, player['data-src']);
    if (existsSync(recording)) {
      assert.equal(readFileSync(recording).toString('ascii', 4, 8), 'ftyp');
      assert.ok(statSync(recording).size <= 25 * 1024 * 1024, 'supera el límite de Static Assets');
    }
  });

  it('reserva en el pitch la captura del dashboard y la rotula como demostración', () => {
    const research = join(publicDir, '../../../docs/research');
    const pitch = readFileSync(join(research, 'agrover-pitch-aleph-rosario.html'), 'utf8');
    const slide = pitch.match(/<section class="slide demo"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(slide, /Misión de demostración/);
    assert.match(slide, /data-src="mapa-de-calor-dashboard\.png"/);
    assert.doesNotMatch(slide, /\ssrc="[^"]*mapa-de-calor-dashboard\.png"/);
    const screenshot = join(research, 'mapa-de-calor-dashboard.png');
    if (existsSync(screenshot)) {
      assert.equal(readFileSync(screenshot).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    }
  });
});

describe('video demostrativo', () => {
  it('muestra la grabación de la demo con controles, poster y marco liquid glass', () => {
    const section = html.match(/<section[^>]*id="video"[\s\S]*?<\/section>/)[0];
    const tag = section.match(/<video\b[^>]*>/)?.[0] ?? '';
    for (const attr of ['controls', 'playsinline']) {
      assert.match(tag, new RegExp(`\\b${attr}\\b`), `falta ${attr}`);
    }
    assert.match(tag, /preload="metadata"/);
    assert.match(tag, /poster="\/assets\/video-rover-poster\.jpg"/);
    assert.match(section, /<source src="\/assets\/video-rover\.mp4" type="video\/mp4"/);
    assert.doesNotMatch(section, /Video en preparación|data-video-pending/);
    assert.match(css, /\.video-frame\s*{[^}]*border-radius:\s*24px[^}]*backdrop-filter/);
    assert.ok(statSync(join(publicDir, 'assets', 'video-rover.mp4')).size < 20 * 1024 * 1024);
  });

  it('muestra el video completo, sin zoom ni recorte', () => {
    const frame = css.match(/\.video-frame\s*{([^}]*)}/)?.[1] ?? '';
    assert.match(frame, /aspect-ratio:\s*16 \/ 9/);
    assert.match(frame, /overflow:\s*hidden/);
    assert.doesNotMatch(frame, /(^|[^-])height:/);
    const video = css.match(/\.video-frame video\s*{([^}]*)}/)?.[1] ?? '';
    assert.match(video, /width:\s*100%/);
    assert.match(video, /height:\s*auto/);
    assert.match(video, /object-fit:\s*contain/);
    assert.match(video, /display:\s*block/);
    assert.doesNotMatch(
      css,
      /video-bleed|data-video-modal|object-fit:\s*cover[^;]*;[^}]*}\s*\.video/,
    );
  });

  it('describe honestamente lo que muestra', () => {
    const video = sectionText('video');
    assert.match(video, /grabación del dashboard durante una misión simulada/);
    assert.match(video, /no es una grabación de un rover operativo/);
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

  it('el video va sin leyenda encima; la aclaración queda en la sección de video', () => {
    assert.doesNotMatch(hero, /hero-caption|Animación 3D ilustrativa/);
    assert.match(sectionText('video'), /fondo de la portada es un fragmento ilustrativo/);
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
    'verde-noche': '#0f2a1f',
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
      ['crema', 'verde-noche'],
      ['salvia', 'verde-noche'],
    ];
    for (const [fg, bg] of pairs) {
      const ratio = contrast(palette[fg], palette[bg]);
      assert.ok(ratio >= 4.5, `${fg} sobre ${bg}: ${ratio.toFixed(2)}`);
    }
  });

  it('en verde noche la terracota no se usa como color de texto', () => {
    assert.ok(contrast(palette.terracota, palette['verde-noche']) < 4.5);
    const rules = [...css.matchAll(/([^{}]*\.band-noche[^{}]*){([^}]*)}/g)];
    assert.ok(rules.length > 0);
    for (const [, selector, body] of rules) {
      if (/::marker|::before|\.btn|badge/.test(selector)) continue;
      assert.doesNotMatch(body, /(^|[^-])color:\s*var\(--terracota\)/, selector.trim());
    }
  });
});

describe('header transparente y vidrio', () => {
  it('es transparente arriba de todo y pasa a vidrio al hacer scroll', () => {
    assert.equal(isHeaderAtTop(0), true);
    assert.equal(isHeaderAtTop(HEADER_GLASS_THRESHOLD), true);
    assert.equal(isHeaderAtTop(HEADER_GLASS_THRESHOLD + 1), false);
    assert.match(html, /<header class="topbar" data-header>/);
  });

  it('usa los valores de vidrio pedidos con transición de 200 ms', () => {
    const topbar = css.match(/\n\.topbar\s*{([^}]*)}/)?.[1] ?? '';
    assert.match(topbar, /background:\s*rgba\(25, 56, 43, 0\.75\)/);
    assert.match(topbar, /backdrop-filter:\s*blur\(14px\) saturate\(140%\)/);
    assert.match(topbar, /border-bottom:\s*1px solid rgba\(245, 241, 231, 0\.15\)/);
    assert.match(topbar, /200ms/);
    const top = css.match(/\.topbar\.is-top\s*{([^}]*)}/)?.[1] ?? '';
    assert.match(top, /background:\s*transparent/);
    assert.match(top, /border-bottom-color:\s*transparent/);
    assert.match(css, /\.logo\s*{[^}]*color:\s*var\(--crema\)/);
  });

  it('en vidrio, el texto crema cumple AA sobre cualquier fondo de sección', () => {
    const alpha = Number(
      css.match(/\n\.topbar\s*{[^}]*background:\s*rgba\(25, 56, 43, ([\d.]+)\)/)[1],
    );
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = ([r, g, b]) => {
      const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const crema = hex('#f5f1e7');
    for (const section of ['#f5f1e7', '#c8d8aa', '#0f2a1f', '#19382b']) {
      const bg = hex('#19382b').map((c, i) => c * alpha + hex(section)[i] * (1 - alpha));
      const ratio = (lum(crema) + 0.05) / (lum(bg) + 0.05);
      assert.ok(ratio >= 4.5, `header sobre ${section}: ${ratio.toFixed(2)}`);
    }
  });
});

describe('logo y favicon', () => {
  const logoDir = join(publicDir, 'assets', 'logo');
  const files = [
    'agrover-logo.png',
    'favicon.ico',
    'favicon-32.png',
    'favicon-512.png',
    'apple-touch-icon.png',
  ];

  it('incluye los archivos del logo', () => {
    for (const file of files) {
      assert.ok(statSync(join(logoDir, file)).size > 0, `falta ${file}`);
    }
  });

  it('declara los favicons en la landing y en la 404', () => {
    const notFound = readFileSync(join(publicDir, '404.html'), 'utf8');
    for (const [page, prefix] of [
      [html, ''],
      [notFound, '/'],
    ]) {
      const p = prefix.replace('/', '\\/');
      assert.match(
        page,
        new RegExp(`<link rel="icon" href="${p}assets/logo/favicon\\.ico" sizes="any"`),
      );
      assert.match(
        page,
        new RegExp(
          `<link rel="icon" type="image/png" sizes="32x32" href="${p}assets/logo/favicon-32\\.png"`,
        ),
      );
      assert.match(
        page,
        new RegExp(
          `<link rel="icon" type="image/png" sizes="512x512" href="${p}assets/logo/favicon-512\\.png"`,
        ),
      );
      assert.match(
        page,
        new RegExp(`<link rel="apple-touch-icon" href="${p}assets/logo/apple-touch-icon\\.png"`),
      );
      assert.equal(page.match(/rel="(?:shortcut )?icon"/g)?.length, 3, 'favicons duplicados');
    }
    for (const ref of [...notFound.matchAll(/href="(\/assets\/[^"]+)"/g)].map((m) => m[1])) {
      assert.ok(existsSync(join(publicDir, ref)), `activo inexistente en la 404: ${ref}`);
    }
  });

  it('el header y el pie muestran el logo con alt y enlace al inicio', () => {
    const header = html.match(/<header[\s\S]*?<\/header>/)[0];
    const footer = html.match(/<footer[\s\S]*?<\/footer>/)[0];
    for (const block of [header, footer]) {
      assert.match(
        block,
        /<a class="logo[^"]*" href="\/">\s*<img[^>]*src="assets\/logo\/agrover-logo\.png"[^>]*alt="Agrover"[\s\S]*?<span class="logo-text" aria-hidden="true">Agrover<\/span>/,
      );
    }
    assert.match(css, /\.logo-img\s*{[^}]*height:\s*36px/);
    assert.match(css, /\.topbar \.logo-img\s*{[^}]*height:\s*30px/);
    assert.match(css, /\.logo-footer \.logo-img\s*{[^}]*height:\s*56px/);
  });

  it('el logo sólo aparece sobre fondos oscuros (header y pie)', () => {
    const outside = html
      .replace(/<header[\s\S]*?<\/header>/, '')
      .replace(/<footer[\s\S]*?<\/footer>/, '');
    assert.doesNotMatch(outside, /agrover-logo\.png/);
    assert.match(css, /\.footer\s*{[^}]*background:\s*var\(--verde-profundo\)/);
  });
});

describe('secciones verde noche con liquid glass', () => {
  it('La propuesta, La demo y Con honestidad usan el fondo verde noche', () => {
    for (const id of ['como-funciona', 'demo', 'limites']) {
      assert.match(html, new RegExp(`<section id="${id}" class="band band-noche"`));
    }
    assert.match(css, /\.band-noche\s*{[^}]*background:\s*var\(--verde-noche\)/);
  });

  it('las tarjetas y bloques tienen estilo liquid glass con fallback', () => {
    const glass = css.match(/\.band-noche \.card,[^{]*{([^}]*)}/)?.[1] ?? '';
    assert.match(glass, /border-radius:\s*24px/);
    assert.match(
      glass,
      /linear-gradient\(135deg, rgba\(245, 241, 231, 0\.1\), rgba\(245, 241, 231, 0\.03\)\)/,
    );
    assert.match(glass, /-webkit-backdrop-filter:\s*blur\(16px\) saturate\(150%\)/);
    assert.match(glass, /\n\s*backdrop-filter:\s*blur\(16px\) saturate\(150%\)/);
    assert.match(glass, /border:\s*1px solid rgba\(245, 241, 231, 0\.18\)/);
    assert.match(glass, /inset 0 1px 0 rgba\(255, 255, 255, 0\.15\)/);
    assert.match(glass, /0 10px 30px rgba\(0, 0, 0, 0\.25\)/);
    assert.match(css, /\.band-noche \.card::before[^{]*{[^}]*radial-gradient/);
    assert.match(
      css,
      /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)\s*{[\s\S]*?\.band-noche \.card[\s\S]*?background:\s*rgba\(25, 56, 43, 0\.9\)/,
    );
    assert.match(css, /\.btn\s*{[^}]*border-radius:\s*999px/);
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

describe('contacto', () => {
  const section = html.match(/<section id="contacto"[\s\S]*?<\/section>/)?.[0] ?? '';
  const form = section.match(/<form\b[\s\S]*?<\/form>/)?.[0] ?? '';

  it('existe la sección de contacto antes del pie, con su formulario', () => {
    assert.ok(section, 'falta la sección #contacto');
    assert.ok(html.indexOf('id="contacto"') < html.indexOf('<footer'));
    assert.match(section, /¿Querés ver a Agrover en acción\?/);
    assert.match(form, /data-contact-form/);
    assert.match(
      form,
      /<button class="btn contact-submit" type="submit"[^>]*>\s*Quiero ver la demo →/,
    );
    assert.match(section, /¡Gracias! Te vamos a contactar pronto\./);
  });

  it('respeta el foco del ADR-0001 y los límites de la demo', () => {
    const copy = section.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.doesNotMatch(copy, /rota(r|ción|ciones)|suelo|satelit/i);
    assert.match(copy, /indicios de plagas y daños/);
    assert.match(copy, /NASA POWER/);
    assert.match(copy, /prototipo con rover simulado/);
  });

  it('cada campo tiene label y los tipos y obligatorios correctos', () => {
    const inputs = [...form.matchAll(/<input\b[^>]*>/g)].map((m) => attributesOf(m[0]));
    assert.deepEqual(
      inputs.map((i) => i.name),
      ['nombre', 'empresa', 'email', 'telefono', 'localidad', 'hectareas', 'website'],
    );
    for (const input of inputs) {
      assert.match(form, new RegExp(`<label[^>]*for="${input.id}"`), `sin label: ${input.name}`);
      assert.equal('required' in input, REQUIRED_CONTACT_FIELDS.includes(input.name), input.name);
    }
    assert.equal(inputs.find((i) => i.name === 'email').type, 'email');
    assert.equal(inputs.find((i) => i.name === 'telefono').type, 'tel');
    assert.match(form, /contact-honeypot/);
    assert.match(form, /data-contact-turnstile/);
    assert.match(form, /data-contact-error/);
  });

  it('valida en el cliente antes de POST /api/contact', () => {
    assert.doesNotMatch(form, /action=/);
    assert.deepEqual(
      validateContact({ nombre: 'Ana', empresa: 'La Esperanza', email: 'ana@campo.ar' }),
      {},
    );
    const errors = validateContact({ nombre: '  ', empresa: '', email: 'ana@', hectareas: '-3' });
    assert.deepEqual(Object.keys(errors).sort(), ['email', 'empresa', 'hectareas', 'nombre']);
    assert.ok(
      validateContact({ nombre: 'A', empresa: 'B', email: 'a@b.ar', telefono: 'abc' }).telefono,
    );
  });

  it('usa el email público de contacto', () => {
    assert.equal(CONTACT_EMAIL, 'contacto@agrover.lat');
    // El HTML de la sección no hardcodea mailto; app.js lo arma desde CONTACT_EMAIL.
    assert.doesNotMatch(section, /mailto:|tel:/i);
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
    assert.match(html, /<meta name="agrover:dashboard-url" content="https:\/\/dash\.agrover\.lat"/);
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
      resolveDashboardUrl({ hostname: 'agrover.lat', configured: 'https://dash.agrover.lat' }),
      'https://dash.agrover.lat',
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
