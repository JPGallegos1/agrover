/**
 * Capturas Playwright 1440×900 del dashboard (antes/después).
 * Uso: node scripts/capture-dashboard.mjs before|after
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const phase = process.argv[2] === 'after' ? 'after' : 'before';
const outDir = '/opt/cursor/artifacts';
const base = 'http://127.0.0.1:5173';
const api = 'http://127.0.0.1:8787';

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();

async function shot(name) {
  const file = path.join(outDir, `${phase}-${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log('wrote', file);
}

async function waitMs(ms) {
  await page.waitForTimeout(ms);
}

async function scrollToText(re) {
  const el = page.getByText(re).first();
  if ((await el.count()) > 0) {
    await el.scrollIntoViewIfNeeded();
    await waitMs(500);
    return true;
  }
  return false;
}

// Home
await page.goto(base, { waitUntil: 'networkidle' });
await waitMs(800);
await shot('01-home');

const createBtn = page.getByRole('button', {
  name: /Crear ejecución|Iniciar misión|Crear|Nueva/i,
});
await createBtn.first().click();
await page.waitForURL(/\/runs\//, { timeout: 15_000 });
await waitMs(1_000);
await shot('02-mission-pending');

const startBtn = page.getByRole('button', {
  name: /Iniciar simulación|Iniciar recorrido|Iniciar/i,
});
if ((await startBtn.count()) > 0) {
  await startBtn.first().click();
}

const runId = page.url().split('/runs/')[1]?.split(/[?#]/)[0];

// Esperar mapa / recorrido en curso + tiles
await waitMs(5_500);
await scrollToText(/Mapa satelital|Recorrido|mapa/i);
await waitMs(1_200);
await shot('03-mission-running-map');

let capturedOutage = false;
if (runId) {
  for (let i = 0; i < 30; i += 1) {
    const r = await fetch(`${api}/runs/${runId}`);
    const d = r.ok ? await r.json() : null;
    if (d?.link?.status === 'disconnected') {
      await page.reload({ waitUntil: 'networkidle' });
      await waitMs(1_000);
      await scrollToText(/Corte de enlace|última ubicación|desconect|cortad/i);
      await shot('04-link-outage');
      capturedOutage = true;
      break;
    }
    if (d?.status === 'completed') break;
    await waitMs(1_000);
  }
}

if (!capturedOutage) {
  console.log('note: outage window not captured');
}

await scrollToText(/Hallazgos|hallazgo|Indicio/i);
await waitMs(400);
await shot('05-findings');

await scrollToText(/WhatsApp|Alertas del equipo/i);
await waitMs(400);
await shot('06-alerts');

await scrollToText(/RoVertito/i);
await waitMs(400);
await shot('07-rovertito');

if (runId) {
  for (let i = 0; i < 45; i += 1) {
    const r = await fetch(`${api}/runs/${runId}`);
    const d = r.ok ? await r.json() : null;
    if (d?.status === 'completed') {
      await page.reload({ waitUntil: 'networkidle' });
      await waitMs(1_000);
      await shot('08-completed');
      break;
    }
    await waitMs(1_000);
  }
}

await browser.close();
console.log('done', phase);
