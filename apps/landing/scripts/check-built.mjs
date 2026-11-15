import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const bundle = await readFile('dist/assets/locale.js', 'utf8');
const landingCss = await readFile('dist/assets/styles.css', 'utf8');
const dashboardHtml = await readFile('../dashboard/dist/index.html', 'utf8');
const dashboardAssets = await readdir('../dashboard/dist/assets');
const dashboardCss = (
  await Promise.all(
    dashboardAssets
      .filter((file) => file.endsWith('.css'))
      .map((file) => readFile(`../dashboard/dist/assets/${file}`, 'utf8')),
  )
).join('\n');
const dashboardJs = (
  await Promise.all(
    dashboardAssets
      .filter((file) => file.endsWith('.js'))
      .map((file) => readFile(`../dashboard/dist/assets/${file}`, 'utf8')),
  )
).join('\n');

for (const page of ['index', '404']) {
  const html = await readFile(`dist/assets/${page}.html`, 'utf8');
  assert.match(html, /src="\/locale\.js"/);
  assert.match(html, /href="\/styles\.css"/);
  assert.match(html, /<html lang="en">/);
  for (const [locale, heading] of [
    [
      'en',
      page === 'index'
        ? 'More fields observed, with the decision in the agronomist’s hands.'
        : 'Page not found',
    ],
    [
      'es',
      page === 'index'
        ? 'Más lotes observados, con la decisión en manos del agrónomo.'
        : 'Página no encontrada',
    ],
  ]) {
    const dom = new JSDOM(html, {
      url: `https://agrover.ar/${page === '404' ? 'missing' : ''}?lang=${locale}`,
      runScripts: 'outside-only',
    });
    try {
      dom.window.eval(bundle);
      assert.equal(dom.window.document.documentElement.lang, locale);
      assert.equal(dom.window.document.querySelector('h1').textContent, heading);
      assert.equal(dom.window.localStorage.getItem('agrover.locale'), locale);
      const control = dom.window.document.querySelector('select');
      control.value = locale === 'en' ? 'es' : 'en';
      control.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(dom.window.document.documentElement.lang, control.value);
      assert.equal(dom.window.localStorage.getItem('agrover.locale'), control.value);
      assert.equal(new URL(dom.window.location.href).searchParams.get('lang'), control.value);
      assert.ok(!dom.window.document.querySelector('[data-language-switcher]').hidden);
      assert.ok(!dom.window.document.body.textContent.includes('{{'));
    } finally {
      dom.window.close();
    }
  }
}
assert.match(dashboardHtml, /<html lang="en">/);
assert.match(dashboardJs, /Create demo run/);
assert.match(dashboardJs, /Crear ejecución de demostración/);
assert.match(dashboardJs, /Página no encontrada/);

const palette = {
  primary: '#19382b',
  secondary: '#c8d8aa',
  background: '#f5f1e7',
  destructive: '#a84b30',
  foreground: '#232b26',
};

function tokens(css) {
  return Object.fromEntries(
    [...css.matchAll(/(--[\w-]+):\s*([^;}]+)/g)].map((match) => [match[1], match[2].trim()]),
  );
}
function resolveColor(name, values) {
  const value = values[`--${name}`];
  assert.ok(value, `Missing token ${name}`);
  const alias = value.match(/^var\(--([\w-]+)\)$/);
  return alias ? resolveColor(alias[1], values) : value;
}
function luminance(hex) {
  const raw = hex.slice(1);
  const expanded = raw.length === 3 ? [...raw].map((digit) => digit + digit).join('') : raw;
  assert.match(expanded, /^[\da-f]{6}$/i);
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(expanded.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
const pairs = [
  ['foreground', 'background', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'card', 4.5],
  ['foreground', 'card', 4.5],
  ['primary-foreground', 'primary', 4.5],
  ['secondary-foreground', 'secondary', 4.5],
  ['destructive-foreground', 'destructive', 4.5],
  ['primary', 'background', 4.5],
  ['ring', 'background', 3],
  ['ring', 'card', 3],
  ['input', 'card', 3],
];
for (const [surface, css] of [
  ['landing', landingCss],
  ['dashboard', dashboardCss],
]) {
  assert.doesNotMatch(css, /@(?:import|theme|source)\b/, `${surface}: unresolved CSS`);
  const values = tokens(css);
  for (const [name, color] of Object.entries(palette)) {
    assert.equal(resolveColor(name, values).toLowerCase(), color, `${surface}: ${name}`);
  }
  for (const [foreground, background, minimum] of pairs) {
    const a = luminance(resolveColor(foreground, values));
    const b = luminance(resolveColor(background, values));
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(
      ratio >= minimum,
      `${surface}: ${foreground}/${background} = ${ratio.toFixed(2)} < ${minimum}`,
    );
  }
  assert.match(css, /\.flex\s*\{/);
  assert.match(css, /:focus-visible/);
}
console.log(
  'Built UI passed: 4 localized static renders + switches, dashboard catalogs, both compiled themes, 22 contrast pairs.',
);
