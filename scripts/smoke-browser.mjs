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
      input: 'mouse',
      expectMobileOverlay: false,
    },
    {
      name: 'hybrid-touch-mouse-1280x720',
      context: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true },
      expectedDevice: 'mobile',
      input: 'mouse',
      expectMobileOverlay: true,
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
      input: 'touch',
      expectMobileOverlay: true,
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

    const waitForScene = async (sceneKey) => {
      await page.waitForFunction((key) => {
        const game = window.__SHPY_GAME__;
        return Boolean(game && game.scene && game.scene.getScenes(true)
          .some((scene) => scene.sys.settings.key === key));
      }, sceneKey, { timeout: 20000 });
    };
    const tapGamePoint = async (worldX, worldY) => {
      const box = await page.locator('#game canvas').boundingBox();
      if (!box) throw new Error('Phaser canvas has no browser bounding box.');
      const screenX = box.x + worldX / 1280 * box.width;
      const screenY = box.y + worldY / 720 * box.height;
      if (profile.input === 'touch') await page.touchscreen.tap(screenX, screenY);
      else await page.mouse.click(screenX, screenY);
    };
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#game canvas', { timeout: 30000 });
    await waitForScene('Start');

    const startState = await page.evaluate(() => {
      const canvas = document.querySelector('#game canvas');
      const status = document.getElementById('boot-status');
      return {
        canvasWidth: canvas?.width ?? 0,
        canvasHeight: canvas?.height ?? 0,
        canvasClientWidth: canvas?.clientWidth ?? 0,
        canvasClientHeight: canvas?.clientHeight ?? 0,
        device: document.documentElement.dataset.device ?? 'unknown',
        bootStatus: status?.textContent?.trim() ?? '',
        bootStatusHidden: status?.hidden ?? false,
      };
    });

    if (startState.canvasWidth <= 0 || startState.canvasHeight <= 0) {
      errors.push('Phaser canvas has zero backing-store dimensions.');
    }
    if (startState.device !== profile.expectedDevice) {
      errors.push('Expected device profile ' + profile.expectedDevice + ', received ' + startState.device + '.');
    }
    if (/ОШИБКА|НЕ ЗАГРУЗИЛОСЬ/i.test(startState.bootStatus)) {
      errors.push('Boot reported a startup/asset failure: ' + startState.bootStatus);
    }
    await page.screenshot({ path: join(outputDir, profile.name + '-start.png'), fullPage: true });

    // Start -> HQ -> Operations -> Mission. Each click uses the canvas' rendered
    // rectangle, so the same logical coordinates work under Scale.FIT.
    await tapGamePoint(640, 514); // NEW GAME
    await waitForScene('HQ');
    await tapGamePoint(196, 329); // Operations map hotspot
    await waitForScene('Operations');
    await tapGamePoint(272, 606); // Start Casino operation
    await waitForScene('Mission');

    const missionStart = await page.evaluate(() => {
      const game = window.__SHPY_GAME__;
      const mission = game?.scene.getScene('Mission');
      return {
        shots: typeof mission?.shots === 'number' ? mission.shots : -1,
        phase: typeof mission?.phase === 'string' ? mission.phase : 'unknown',
        runningScenes: game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [],
        mobileOverlay: Boolean(document.querySelector('[data-shpy-mobile-controls]')),
        fireButton: Boolean(document.querySelector('[data-shpy-mobile-controls] button[aria-label="ОГОНЬ"]')),
      };
    });

    if (!missionStart.runningScenes.includes('Mission')) {
      errors.push('Mission scene did not become active: ' + missionStart.runningScenes.join(', '));
    }
    if (missionStart.phase !== 'active') {
      errors.push('Mission did not enter active combat phase: ' + missionStart.phase);
    }
    if (missionStart.mobileOverlay !== profile.expectMobileOverlay) {
      errors.push('Unexpected mobile control overlay state: ' + missionStart.mobileOverlay);
    }

    if (profile.expectMobileOverlay) {
      const controlLayout = await page.evaluate(() => {
        const canvas = document.querySelector('#game canvas');
        const host = canvas?.parentElement;
        const overlay = document.querySelector('[data-shpy-mobile-controls]');
        const fire = overlay?.querySelector('button[aria-label="ОГОНЬ"]');
        if (!canvas || !host || !overlay || !fire) return null;
        const canvasRect = canvas.getBoundingClientRect();
        const hostRect = host.getBoundingClientRect();
        const overlayRect = overlay.getBoundingClientRect();
        const fireRect = fire.getBoundingClientRect();
        return {
          canvas: { left: canvasRect.left, right: canvasRect.right, width: canvasRect.width },
          host: { left: hostRect.left, right: hostRect.right, width: hostRect.width },
          overlay: { left: overlayRect.left, right: overlayRect.right, width: overlayRect.width },
          fire: { left: fireRect.left, right: fireRect.right, width: fireRect.width },
        };
      });
      if (!controlLayout) {
        errors.push('Mobile control layout geometry could not be measured.');
      } else {
        if (Math.abs(controlLayout.overlay.left - controlLayout.host.left) > 1
          || Math.abs(controlLayout.overlay.right - controlLayout.host.right) > 1) {
          errors.push('Mobile controls do not span the full viewport host: ' + JSON.stringify(controlLayout));
        }
        if (controlLayout.host.width > controlLayout.canvas.width + 20
          && controlLayout.fire.right <= controlLayout.canvas.right + 20) {
          errors.push('Wide-mobile fire control remains trapped inside the 16:9 canvas: '
            + JSON.stringify(controlLayout));
        }
      }
    }

    if (profile.input === 'touch') {
      const fireButton = page.locator('[data-shpy-mobile-controls] button[aria-label="ОГОНЬ"]');
      await fireButton.waitFor({ state: 'visible', timeout: 10000 });
      const fireBox = await fireButton.boundingBox();
      if (!fireBox) throw new Error('Mobile fire button has no browser bounding box.');
      await page.touchscreen.tap(fireBox.x + fireBox.width / 2, fireBox.y + fireBox.height / 2);
    } else {
      await tapGamePoint(780, 350); // World-space click, clear of HUD and mobile controls.
    }

    await page.waitForFunction(() => {
      const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
      return typeof mission?.shots === 'number' && mission.shots >= 1;
    }, null, { timeout: 8000 });

    const missionEnd = await page.evaluate(() => {
      const game = window.__SHPY_GAME__;
      const mission = game?.scene.getScene('Mission');
      return {
        shots: typeof mission?.shots === 'number' ? mission.shots : -1,
        phase: typeof mission?.phase === 'string' ? mission.phase : 'unknown',
        runningScenes: game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [],
        mobileOverlay: Boolean(document.querySelector('[data-shpy-mobile-controls]')),
      };
    });
    if (missionEnd.shots !== 1) {
      errors.push('Expected one shot after one click/tap; observed ' + missionEnd.shots + '.');
    }
    if (!missionEnd.runningScenes.includes('Mission')) {
      errors.push('Mission stopped running after the first shot.');
    }

    if (profile.name === 'desktop-1280x720') {
      // Regression: a roulette shot blocked by cover must have zero combat side effects.
      const blockedRoulette = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        if (!mission || mission.phase !== 'active') throw new Error('Mission unavailable for roulette regression.');
        mission.shotCooldown = 0;
        mission.reloading = 0;
        mission.tutorialStep = null;
        mission.aim = { x: 640, y: 505 };
        mission.updateWeaponRig();
        mission.casinoRouletteActivated = false;
        const targetRect = mission.getCasinoRouletteTargetAtAim();
        if (!targetRect) throw new Error('Roulette target was not under the test reticle.');
        const muzzle = mission.getWeaponMuzzle();
        const target = {
          x: targetRect.x + targetRect.width / 2,
          y: targetRect.y + targetRect.height / 2,
        };
        const midpoint = { x: (muzzle.x + target.x) / 2, y: (muzzle.y + target.y) / 2 };
        mission.coverStates.push({
          id: 'e2e-roulette-blocker',
          x: midpoint.x - 8, y: midpoint.y - 8, width: 16, height: 16,
          hp: 220, maxHp: 220, stage: 'intact',
        });
        const before = {
          magazine: mission.magazine,
          reserve: mission.reserve,
          shots: mission.shots,
          shotCooldown: mission.shotCooldown,
          rouletteActivated: mission.casinoRouletteActivated,
        };
        mission.shoot();
        return {
          before,
          after: {
            magazine: mission.magazine,
            reserve: mission.reserve,
            shots: mission.shots,
            shotCooldown: mission.shotCooldown,
            rouletteActivated: mission.casinoRouletteActivated,
          },
          target: mission.getCasinoRouletteTargetAtAim(),
          muzzle: mission.getWeaponMuzzle(),
        };
      });
      if (!blockedRoulette.target) errors.push('Roulette target was not under the test reticle.');
      if (JSON.stringify(blockedRoulette.before) !== JSON.stringify(blockedRoulette.after)) {
        errors.push('Blocked roulette shot changed ammo, shot count, cooldown or jackpot state: '
          + JSON.stringify(blockedRoulette));
      }
      await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        if (mission) {
          mission.coverStates = mission.coverStates.filter((cover) => cover.id !== 'e2e-roulette-blocker');
          mission.aim = { x: 780, y: 350 };
          mission.updateWeaponRig();
        }
      });
    }

    // Player-driven first-wave clear regression: real mouse aim/fire inputs must
    // defeat every authored first-wave enemy and let production wave flow award
    // the wave reward and spawn wave two. No enemy HP/state is edited by the test.
    let playerWaveClear = null;
    if (profile.name === 'desktop-1280x720') {
      // The mission scene can enter its active phase before its first spawn timer fires.
      await page.waitForFunction(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return mission?.phase === 'active' && mission.sceneIndex === 0
          && mission.waveIndex === 0 && mission.enemies.length === 2;
      }, null, { timeout: 15000 });
      const waveStart = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        if (!mission || mission.phase !== 'active' || mission.sceneIndex !== 0 || mission.waveIndex !== 0) {
          throw new Error('Expected the first Casino wave to be active before player-driven clear.');
        }
        return {
          sceneIndex: mission.sceneIndex,
          waveIndex: mission.waveIndex,
          initialKills: mission.kills,
          initialEnemyCount: mission.enemies.length,
          initialXp: mission.accountXpEarned,
          initialDollars: mission.dollarsEarned,
        };
      });
      if (waveStart.initialEnemyCount !== 2) {
        errors.push('Expected two authored enemies in Casino wave 1: ' + JSON.stringify(waveStart));
      }

      let playerHitConfirmed = false;
      for (let attempt = 0; attempt < 36; attempt += 1) {
        const state = await page.evaluate(() => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          return {
            phase: mission?.phase ?? 'missing',
            sceneIndex: mission?.sceneIndex ?? -1,
            waveIndex: mission?.waveIndex ?? -1,
            kills: mission?.kills ?? -1,
            living: mission?.enemies.filter((enemy) => enemy.state !== 'Defeated').length ?? -1,
            magazine: mission?.magazine ?? -1,
            reserve: mission?.reserve ?? -1,
          };
        });
        if (state.sceneIndex !== 0 || state.waveIndex !== 0 || state.living === 0) break;
        if (state.phase !== 'active') {
          await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.phase === 'active',
            null, { timeout: 15000 });
        }
        if (state.magazine <= 0 && state.reserve > 0) {
          await page.keyboard.press('r');
          await page.waitForFunction(() => {
            const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
            return mission?.reloading === 0 && mission?.magazine > 0;
          }, null, { timeout: 30000 });
        }

        const targetHandle = await page.waitForFunction(() => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          if (!mission || mission.phase !== 'active' || mission.sceneIndex !== 0 || mission.waveIndex !== 0) return null;
          const candidate = mission.enemies
            .filter((enemy) => enemy.state !== 'Defeated'
              && enemy.state !== 'Entering' && enemy.state !== 'Hidden')
            .sort((a, b) => a.hp - b.hp)[0];
          if (!candidate) return null;
          const canvas = document.querySelector('#game canvas');
          if (!canvas) return null;
          const rect = canvas.getBoundingClientRect();
          return {
            x: rect.left + (candidate.x / 1280) * rect.width,
            y: rect.top + ((candidate.y - 5) / 720) * rect.height,
            uid: candidate.uid,
          };
        }, null, { timeout: 15000 });
        const target = await targetHandle.jsonValue();
        await targetHandle.dispose();
        await page.mouse.move(target.x, target.y);
        const aimState = await page.evaluate(() => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          return mission?.getAimFeedback?.() ?? 'none';
        });
        if (aimState !== 'clear') {
          await page.waitForTimeout(180);
          continue;
        }
        await page.waitForFunction(() => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          return mission?.phase === 'active' && mission.reloading === 0 && mission.shotCooldown <= 0;
        }, null, { timeout: 30000 });
        const beforeShot = await page.evaluate((uid) => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          const enemy = mission?.enemies.find((entry) => entry.uid === uid);
          return { hits: mission?.hits ?? -1, hp: enemy?.hp ?? 0, shots: mission?.shots ?? -1 };
        }, target.uid);
        await page.mouse.click(target.x, target.y);
        await page.waitForFunction(({ previousShots }) => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          return (mission?.shots ?? 0) > previousShots || mission?.phase !== 'active';
        }, { previousShots: beforeShot.shots }, { timeout: 15000 });
        const afterShot = await page.evaluate((uid) => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          const enemy = mission?.enemies.find((entry) => entry.uid === uid);
          return { hits: mission?.hits ?? -1, hp: enemy?.hp ?? 0 };
        }, target.uid);
        if (afterShot.hits > beforeShot.hits && afterShot.hp < beforeShot.hp) playerHitConfirmed = true;
      }

      const clearedByPlayer = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        if (!mission) throw new Error('Mission disappeared during player-driven wave clear.');
        return {
          sceneIndex: mission.sceneIndex,
          waveIndex: mission.waveIndex,
          phase: mission.phase,
          kills: mission.kills,
          enemies: mission.enemies.map((enemy) => ({ type: enemy.type, state: enemy.state, hp: enemy.hp })),
          xp: mission.accountXpEarned,
          dollars: mission.dollarsEarned,
          hits: mission.hits,
        };
      });
      const expectedKills = waveStart.initialEnemyCount;
      if (clearedByPlayer.kills - waveStart.initialKills !== expectedKills
        || clearedByPlayer.enemies.some((enemy) => enemy.state !== 'Defeated')) {
        errors.push('Real player input did not defeat every enemy in the first wave: '
          + JSON.stringify({ waveStart, clearedByPlayer, playerHitConfirmed }));
      }
      if (!playerHitConfirmed) errors.push('Player-driven wave clear registered no confirmed hit.');

      // The final kill is already credited above. The next 60 XP / $150 must
      // therefore come from updateWaveFlow's actual wave-clear reward boundary.
      const rewardBaseline = { xp: clearedByPlayer.xp, dollars: clearedByPlayer.dollars };
      try {
        await page.waitForFunction(() => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          return mission?.sceneIndex === 0 && mission.waveIndex === 1
            && mission.phase === 'active' && mission.enemies.length > 0;
        }, null, { timeout: 30000 });
      } catch (error) {
        const diagnostic = await page.evaluate(() => {
          const game = window.__SHPY_GAME__;
          const mission = game?.scene.getScene('Mission');
          return {
            phase: mission?.phase ?? 'missing',
            sceneIndex: mission?.sceneIndex ?? -1,
            waveIndex: mission?.waveIndex ?? -1,
            waveAwarded: mission?.waveAwarded ?? false,
            spawnTimer: mission?.spawnTimer ?? -1,
            kills: mission?.kills ?? -1,
            shots: mission?.shots ?? -1,
            hits: mission?.hits ?? -1,
            hp: mission?.hp ?? -1,
            enemies: mission?.enemies.map((enemy) => ({
              type: enemy.type, state: enemy.state, hp: enemy.hp, deathElapsedMs: enemy.deathElapsedMs,
            })) ?? [],
            enemyProjectiles: mission?.enemyProjectiles.length ?? -1,
            runningScenes: game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [],
            fps: game?.loop.actualFps ?? 0,
          };
        });
        throw new Error(String(error) + '\\nPlayer-driven wave progression diagnostics: '
          + JSON.stringify({ waveStart, clearedByPlayer, diagnostic }), { cause: error });
      }
      playerWaveClear = await page.evaluate((baseline) => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return {
          sceneIndex: mission?.sceneIndex ?? -1,
          waveIndex: mission?.waveIndex ?? -1,
          phase: mission?.phase ?? 'missing',
          nextWaveEnemies: mission?.enemies.map((enemy) => enemy.type) ?? [],
          waveAwarded: mission?.waveAwarded ?? false,
          xpAwarded: (mission?.accountXpEarned ?? 0) - baseline.xp,
          dollarsAwarded: (mission?.dollarsEarned ?? 0) - baseline.dollars,
          kills: mission?.kills ?? -1,
        };
      }, rewardBaseline);
      if (playerWaveClear.waveIndex !== 1 || playerWaveClear.nextWaveEnemies.length !== 2) {
        errors.push('First-wave clear did not spawn the authored second wave: ' + JSON.stringify(playerWaveClear));
      }
      if (playerWaveClear.xpAwarded !== 60 || playerWaveClear.dollarsAwarded !== 150) {
        errors.push('Wave-clear reward boundary was not exactly +60 XP / +$150: ' + JSON.stringify(playerWaveClear));
      }
    }

    // Exercise reload and pause/resume through the actual input bindings.
    if (profile.input === 'touch') {
      const reloadButton = page.locator('[data-shpy-mobile-controls] button[aria-label="ЗАРЯД"]');
      const beforeReload = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return { magazine: mission?.magazine ?? -1, reserve: mission?.reserve ?? -1 };
      });
      const reloadBox = await reloadButton.boundingBox();
      if (!reloadBox) throw new Error('Mobile reload button has no browser bounding box.');
      await page.touchscreen.tap(reloadBox.x + reloadBox.width / 2, reloadBox.y + reloadBox.height / 2);
      await page.waitForFunction(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return mission?.reloading > 0;
      }, null, { timeout: 5000 });
      await page.waitForFunction(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return mission?.reloading === 0;
      }, null, { timeout: 30000 });
      const afterReload = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return { magazine: mission?.magazine ?? -1, reserve: mission?.reserve ?? -1 };
      });
      if (afterReload.magazine <= beforeReload.magazine || afterReload.reserve >= beforeReload.reserve) {
        errors.push('Mobile reload did not transfer reserve ammo into the magazine: '
          + JSON.stringify({ beforeReload, afterReload }));
      }

      const pauseButton = page.locator('[data-shpy-mobile-controls] button[aria-label="ПАУЗА"]');
      const pauseBox = await pauseButton.boundingBox();
      if (!pauseBox) throw new Error('Mobile pause button has no browser bounding box.');
      await page.touchscreen.tap(pauseBox.x + pauseBox.width / 2, pauseBox.y + pauseBox.height / 2);
      await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.phase === 'paused',
        null, { timeout: 5000 });
      await page.touchscreen.tap(pauseBox.x + pauseBox.width / 2, pauseBox.y + pauseBox.height / 2);
      await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.phase === 'active',
        null, { timeout: 5000 });
    } else if (profile.name === 'desktop-1280x720') {
      const beforeReload = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return { magazine: mission?.magazine ?? -1, reserve: mission?.reserve ?? -1 };
      });
      await page.keyboard.press('r');
      await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.reloading > 0,
        null, { timeout: 5000 });
      try {
        await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.reloading === 0,
          null, { timeout: 10000 });
      } catch {
        const stalledReload = await page.evaluate(() => {
          const game = window.__SHPY_GAME__;
          const mission = game?.scene.getScene('Mission');
          return {
            phase: mission?.phase ?? 'missing',
            reloading: mission?.reloading ?? -1,
            runningScenes: game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [],
            fps: game?.loop.actualFps ?? 0,
            visibility: document.visibilityState,
          };
        });
        throw new Error('Desktop reload timer did not settle: ' + JSON.stringify(stalledReload));
      }
      const afterReload = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return { magazine: mission?.magazine ?? -1, reserve: mission?.reserve ?? -1 };
      });
      if (afterReload.magazine <= beforeReload.magazine || afterReload.reserve >= beforeReload.reserve) {
        errors.push('Desktop R key did not transfer reserve ammo into the magazine: '
          + JSON.stringify({ beforeReload, afterReload }));
      }
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.phase === 'paused',
        null, { timeout: 5000 });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => window.__SHPY_GAME__?.scene.getScene('Mission')?.phase === 'active',
        null, { timeout: 5000 });
    }

    await page.screenshot({ path: join(outputDir, profile.name + '-mission.png'), fullPage: true });

    let extraction = null;
    if (profile.name === 'desktop-1280x720') {
      // Drive every authored wave through the real wave-flow and sector-transition
      // methods. Enemy defeat is deterministic test input; wave scheduling, rewards,
      // transition tweens, extraction and Results remain production code paths.
      const routeShape = await page.evaluate(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        if (!mission) throw new Error('Mission scene unavailable for full-route E2E.');
        return {
          sceneCount: mission.missionScenes.length,
          wavesPerScene: mission.missionScenes.map((scene) => scene.waves.length),
          startSceneIndex: mission.sceneIndex,
          startWaveIndex: mission.waveIndex,
        };
      });
      const completedWaves = [];
      if (playerWaveClear) completedWaves.push({ sceneIndex: 0, waveIndex: 0, enemies: 2, driver: 'player-input' });
      let completedTransitions = 0;

      for (let sceneIndex = 0; sceneIndex < routeShape.sceneCount; sceneIndex += 1) {
        await page.waitForFunction((expectedScene) => {
          const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
          return mission?.sceneIndex === expectedScene && mission.phase === 'active';
        }, sceneIndex, { timeout: 15000 });

        for (let waveIndex = sceneIndex === routeShape.startSceneIndex ? routeShape.startWaveIndex : 0;
          waveIndex < routeShape.wavesPerScene[sceneIndex]; waveIndex += 1) {
          await page.waitForFunction(({ expectedScene, expectedWave }) => {
            const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
            return mission?.sceneIndex === expectedScene
              && mission.phase === 'active'
              && mission.waveIndex === expectedWave;
          }, { expectedScene: sceneIndex, expectedWave: waveIndex }, { timeout: 12000 });

          if (sceneIndex === 0 && waveIndex === routeShape.wavesPerScene[0] - 1) {
            const prepared = await page.evaluate(() => {
              const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
              if (!mission || !mission.selectedWeapons.includes('pistol')) {
                throw new Error('Default pistol loadout unavailable for intermission ammo regression.');
              }
              const pistolAmmo = mission.weaponAmmo.get('pistol');
              if (!pistolAmmo) throw new Error('Pistol ammo state missing before sector transition.');
              pistolAmmo.reserve = 110;
              if (mission.currentWeaponId === 'pistol') mission.reserve = 110;
              return { selectedWeapons: [...mission.selectedWeapons], reserveBefore: pistolAmmo.reserve };
            });
            if (prepared.reserveBefore !== 110) errors.push('Could not prepare pistol reserve at 110 before transition.');
          }

          const cleared = await page.evaluate(() => {
            const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
            if (!mission || mission.phase !== 'active') throw new Error('Mission left active phase during wave driver.');
            if (mission.enemies.length === 0) mission.spawnWave();
            if (mission.enemies.length === 0) throw new Error('Expected authored wave did not spawn.');
            const count = mission.enemies.length;
            for (const enemy of mission.enemies) {
              enemy.hp = 0;
              enemy.state = 'Defeated';
              enemy.deathElapsedMs = 520;
            }
            mission.enemyProjectiles = [];
            mission.updateWaveFlow(16);
            return { sceneIndex: mission.sceneIndex, waveIndex: mission.waveIndex, enemies: count, phase: mission.phase };
          });
          completedWaves.push({ sceneIndex, waveIndex, enemies: cleared.enemies });

          await page.waitForFunction(({ expectedScene, expectedNextWave, isLastWave }) => {
            const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
            return Boolean(mission) && (
              mission.sceneIndex !== expectedScene
              || mission.waveIndex >= expectedNextWave
              || (isLastWave && (mission.phase === 'transition' || mission.phase === 'extraction'))
            );
          }, {
            expectedScene: sceneIndex,
            expectedNextWave: waveIndex + 1,
            isLastWave: waveIndex === routeShape.wavesPerScene[sceneIndex] - 1,
          }, { timeout: 5000 });
        }

        if (sceneIndex + 1 < routeShape.sceneCount) {
          await page.waitForFunction((expectedScene) => {
            const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
            return mission?.sceneIndex === expectedScene && mission.phase === 'active';
          }, sceneIndex + 1, { timeout: 12000 });
          const intermissionAmmo = await page.evaluate(() => {
            const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
            const pistolAmmo = mission?.weaponAmmo.get('pistol');
            return {
              selected: mission?.selectedWeapons.includes('pistol') ?? false,
              reserve: pistolAmmo?.reserve ?? -1,
              currentReserve: mission?.currentWeaponId === 'pistol' ? mission.reserve : null,
            };
          });
          if (!intermissionAmmo.selected || intermissionAmmo.reserve !== 120
            || intermissionAmmo.currentReserve !== 120) {
            errors.push('Intermission pistol ammo grant was not clamped to 120: ' + JSON.stringify(intermissionAmmo));
          }
          completedTransitions += 1;
        }
      }

      await page.waitForFunction(() => {
        const mission = window.__SHPY_GAME__?.scene.getScene('Mission');
        return mission?.phase === 'extraction' && mission.extractionState === 'active';
      }, null, { timeout: 8000 });
      await page.screenshot({ path: join(outputDir, profile.name + '-extraction.png'), fullPage: true });
      try {
        await page.waitForFunction(() => {
          const game = window.__SHPY_GAME__;
          const mission = game?.scene.getScene('Mission');
          return mission?.phase === 'finished'
            && mission.extractionState === 'complete'
            && game?.scene.getScenes(true).some((scene) => scene.sys.settings.key === 'Results');
        }, null, { timeout: 20000 });
      } catch (error) {
        const diagnostic = await page.evaluate(() => {
          const game = window.__SHPY_GAME__;
          const mission = game?.scene.getScene('Mission');
          return {
            phase: mission?.phase ?? 'missing',
            sceneIndex: mission?.sceneIndex ?? -1,
            waveIndex: mission?.waveIndex ?? -1,
            extractionState: mission?.extractionState ?? 'missing',
            remainingMs: mission?.extractionRemainingMs ?? -1,
            resultSent: mission?.resultSent ?? false,
            runningScenes: game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [],
          };
        });
        throw new Error(String(error) + '\\nFull-route diagnostics: ' + JSON.stringify(diagnostic), { cause: error });
      }
      extraction = await page.evaluate(() => {
        const game = window.__SHPY_GAME__;
        const mission = game?.scene.getScene('Mission');
        return {
          phase: mission?.phase ?? 'unknown',
          state: mission?.extractionState ?? 'unknown',
          resultSent: mission?.resultSent ?? false,
          runningScenes: game ? game.scene.getScenes(true).map((scene) => scene.sys.settings.key) : [],
        };
      });
      if (extraction.state !== 'complete' || !extraction.resultSent || !extraction.runningScenes.includes('Results')) {
        errors.push('Full route did not reach Results exactly as expected: ' + JSON.stringify(extraction));
      }
      if (completedWaves.length !== routeShape.wavesPerScene.reduce((sum, count) => sum + count, 0)) {
        errors.push('Full route did not visit every authored wave: ' + completedWaves.length);
      }
      if (completedTransitions !== routeShape.sceneCount - 1) {
        errors.push('Expected every inter-sector transition; observed ' + completedTransitions + '.');
      }
      extraction.completedWaves = completedWaves;
      extraction.completedTransitions = completedTransitions;
      await page.screenshot({ path: join(outputDir, profile.name + '-results.png'), fullPage: true });
    }

    await context.close();
    results.push({ profile: profile.name, start: startState, missionStart, missionEnd, extraction, errors });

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
