/**
 * Capturas Playwright 1440×900 del layout bento (layout-*.png).
 * Uso: node scripts/capture-layout.mjs
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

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
  const file = path.join(outDir, `layout-${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log('wrote', file);
}

async function waitMs(ms) {
  await page.waitForTimeout(ms);
}

async function openView(view) {
  await page.locator(`.app-sidebar-btn[data-view="${view}"]`).click();
  await waitMs(700);
}

await page.goto(base, { waitUntil: 'networkidle' });
await waitMs(800);

const createBtn = page.getByRole('button', {
  name: /Crear ejecución|Iniciar misión|Crear|Nueva/i,
});
await createBtn.first().click();
await page.waitForURL(/\/runs\//, { timeout: 15_000 });
await waitMs(800);

const startBtn = page.getByRole('button', {
  name: /Iniciar simulación|Iniciar recorrido|Iniciar/i,
});
if ((await startBtn.count()) > 0) {
  await startBtn.first().click();
}

const runId = page.url().split('/runs/')[1]?.split(/[?#]/)[0];

// Resumen en curso
await waitMs(5_500);
await openView('resumen');
await waitMs(1_200);
await shot('01-resumen-running');

await openView('mapa');
await waitMs(1_000);
await shot('02-mapa');

await openView('flota');
await waitMs(700);
await shot('03-flota');

await openView('hallazgos');
await waitMs(700);
await shot('04-hallazgos');

await openView('alertas');
await waitMs(700);
await shot('05-alertas');

await openView('rovertito');
await waitMs(800);
await shot('06-rovertito');

await openView('clima');
await waitMs(700);
await shot('07-clima');

await openView('config');
await waitMs(500);
await shot('08-config');

if (runId) {
  for (let i = 0; i < 50; i += 1) {
    const r = await fetch(`${api}/runs/${runId}`);
    const d = r.ok ? await r.json() : null;
    if (d?.status === 'completed') {
      await page.reload({ waitUntil: 'networkidle' });
      await waitMs(1_000);
      await openView('resumen');
      await waitMs(1_200);
      await shot('09-resumen-completed');
      break;
    }
    await waitMs(1_000);
  }
}

await browser.close();
console.log('done layout captures');
