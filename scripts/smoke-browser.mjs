import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const port = 4173;
const origin = 'http://127.0.0.1:' + port;
const viteEntry = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
const outputDir = join(process.env.RUNNER_TEMP || tmpdir(), 'shpy-browser-smoke');
await mkdir(outputDir, { recursive: true });

const server = spawn(process.execPath, [
  viteEntry,
  '--host', '127.0.0.1',
  '--port', String(port),
  '--strictPort',
], { stdio: ['ignore', 'pipe', 'pipe'] });

let serverOutput = '';
server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

let browser;
const results = [];

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null || server.signalCode !== null) {
      throw new Error('Vite exited before becoming ready.\n' + serverOutput);
    }
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Vite did not become ready.\n' + serverOutput);
}

try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });

  const profiles = [
    {
      name: 'desktop-1280x720',
      context: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
      expectedDevice: 'desktop',
    },
    {
      name: 'android-landscape-915x412',
      context: {
        viewport: { width: 915, height: 412 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
      expectedDevice: 'mobile',
    },
  ];

  for (const profile of profiles) {
    const context = await browser.newContext(profile.context);
    const page = await context.newPage();
    const errors = [];

    page.on('pageerror', (error) => errors.push('pageerror: ' + error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push('console: ' + message.text());
    });
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.origin === origin && response.status() >= 400 && url.pathname !== '/favicon.ico') {
        errors.push('HTTP ' + response.status() + ': ' + response.url());
      }
    });
    page.on('requestfailed', (request) => {
      if (new URL(request.url()).origin === origin) {
        errors.push('request failed: ' + request.url() + ' (' + (request.failure()?.errorText || 'unknown') + ')');
      }
    });

    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#game canvas', { timeout: 30000 });
    await page.waitForFunction(() => {
      const game = window.__SHPY_GAME__;
      return Boolean(game && game.scene && game.scene.getScenes(true)
        .some((scene) => scene.sys.settings.key === 'Start'));
    }, null, { timeout: 30000 });

    const state = await page.evaluate(() => {
      const canvas = document.querySelector('#game canvas');
      const status = document.getElementById('boot-status');
      const game = window.__SHPY_GAME__;
      const runningScenes = game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [];
      return {
        canvasWidth: canvas?.width ?? 0,
        canvasHeight: canvas?.height ?? 0,
        canvasClientWidth: canvas?.clientWidth ?? 0,
        canvasClientHeight: canvas?.clientHeight ?? 0,
        device: document.documentElement.dataset.device ?? 'unknown',
        runningScenes,
        bootStatus: status?.textContent?.trim() ?? '',
        bootStatusHidden: status?.hidden ?? false,
      };
    });

    if (state.canvasWidth <= 0 || state.canvasHeight <= 0) {
      errors.push('Phaser canvas has zero backing-store dimensions.');
    }
    if (state.device !== profile.expectedDevice) {
      errors.push('Expected device profile ' + profile.expectedDevice + ', received ' + state.device + '.');
    }
    if (!state.runningScenes.includes('Start')) {
      errors.push('Start scene did not become active. Active scenes: ' + state.runningScenes.join(', '));
    }
    if (/ОШИБКА|НЕ ЗАГРУЗИЛОСЬ/i.test(state.bootStatus)) {
      errors.push('Boot reported a startup/asset failure: ' + state.bootStatus);
    }

    await page.screenshot({ path: join(outputDir, profile.name + '.png'), fullPage: true });
    await context.close();
    results.push({ profile: profile.name, ...state, errors });

    if (errors.length > 0) {
      throw new Error(profile.name + ' failed:\n' + errors.join('\n'));
    }
  }

  console.log(JSON.stringify({ result: 'PASS', profiles: results }, null, 2));
} catch (error) {
  console.error(error);
  if (serverOutput) console.error(serverOutput);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
