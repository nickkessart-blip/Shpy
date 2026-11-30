## 2026-12-01 — Player-driven first-wave clear regression

- Extended desktop browser smoke from one player-driven kill to a complete first-wave clear using real mouse aiming and firing.
- The test waits for the authored enemies to spawn, defeats both through the real input path and asserts two kill increments and `Defeated` states; it never edits enemy HP/state.
- Verified production wave flow: wave index advances from 0 to 1, the second authored wave spawns, and the wave reward boundary grants exactly +60 XP and +$150.
- CI run [46532956639](https://github.com/nickkessart-blip/Shpy/actions/runs/46532956639) passed atlas checks, import-boundary, TypeScript typecheck, all 168 unit tests, ESLint, production build and desktop/mobile browser smoke.
- The full 11-wave Casino route test continues separately with fixture-controlled defeats for the remaining ten waves, and still reaches sector transition, extraction and Results. This is not a full player-driven mission clear.
- Physical Android QA remains outstanding.

## 2026-12-01 — Player-driven enemy defeat browser regression

- Expanded the desktop browser combat smoke to confirm a complete enemy defeat using real mouse aiming and firing, not a test-side HP/state override.
- The regression asserts shot/hit counter increments, target HP reduction, kill-counter increment and transition to the target's `Defeated` state; it retries with bounded attempts and useful diagnostics.
- CI run [46528956958](https://github.com/nickkessart-blip/Shpy/actions/runs/46528956958) passed atlas checks, import-boundary, TypeScript typecheck, all 168 unit tests, ESLint, production build and desktop/mobile browser smoke.
- Reviewed the Android-like 915×412 screenshot: touch controls occupy the wide host side gutters, while the 16:9 game canvas remains centered. The screenshot still has the tutorial overlay active; this is not physical Android QA.
- The 11-wave Casino route test remains separately fixture-driven for enemy defeats. This regression proves one real player-input kill, not player-driven wave progression or full mission completion.



## 2026-11-30 — Reload and pause/resume input regression tests
- Extended browser smoke to reload using the desktop R key and the Android-like touch reload button; both paths verify ammo moves from reserve into the magazine.
- Added pause/resume checks using Escape on desktop and the mobile pause button on touch.
- Expanded smoke passed CI run [46522445836](https://github.com/nickkessart-blip/Shpy/actions/runs/46522445836). The preceding run [46521925011](https://github.com/nickkessart-blip/Shpy/actions/runs/46521925011) had a one-off reload completion timeout; the diagnostic rerun passed without production-code changes.
- This is browser automation, not physical Android QA or a full player-driven combat simulation.


## 2026-11-30 — Wide-mobile touch controls
- Extended the DOM touch-control layer to the full landscape viewport host, including side gutters outside the centered 16:9 game canvas.
- Kept Phaser canvas scaling, logical world coordinates, camera and combat hitboxes unchanged; the change only repositions the physical touch-control layer.
- Added Playwright assertions for full-host overlay bounds and fire-button placement beyond the canvas edge on wide mobile viewports.
- CI passed on code/test head `bc1081887dc77a9cef72aaed87960949645ce781`, run [46521043191](https://github.com/nickkessart-blip/Shpy/actions/runs/46521043191).
- Browser emulation is not physical Android QA; safe-area, multi-touch, orientation, audio, haptics and performance still need device testing.


## 2026-11-30 — Combat/ammo browser regression follow-up
- Added a browser regression that dynamically places cover between the weapon muzzle and the roulette target, then verifies a blocked shot does not consume ammunition, increment shot statistics, start cooldown or activate the wheel.
- Added an inter-sector browser integration check that verifies the pistol reserve is clamped to its own capacity after the real sector transition.
- CI passed on code/test head `20b8838106087170f110ed37865b2f86427dd165`, run [46519536428](https://github.com/nickkessart-blip/Shpy/actions/runs/46519536428): atlas integrity, import-boundary, typecheck, 168 unit tests, ESLint, production build and browser smoke.
- This evidence is browser automation only. Physical Android QA and full player-driven combat simulation remain outstanding.
# SHPY — Release notes

## 2026-11-30 — Final extraction phase (PR #49, CI passed)
- The last combat wave now enters a dedicated extraction phase instead of jumping straight to Results.
- The player-agent crosses the existing authored corridor toward a marked safe exit over six seconds; success rewards and Results are triggered after the exit sequence completes.
- Added a Phaser-independent extraction state helper and deterministic unit tests for progress, completion, clamping, idle state and repeated completion.
- This first slice is cinematic, not an interactive holdout/escort mechanic. No extra combat wave or unapproved gameplay objective was added.
- Added a deterministic desktop browser fixture that enters the actual final-wave completion path, verifies the extraction phase, waits for the exit sequence and asserts the Results scene. This does not automate every earlier combat wave or the sector transition.
- Full CI passed on code/test head `bc0a24e5de9b56b05ceb44c42534ba29fb7c6572`: push run `46508543399` and PR run `46508556847`. The extraction timer uses a wall-clock deadline rather than Phaser's clamped frame delta.
- Full manual-play completion E2E and physical Android validation remain outstanding.

## 2026-11-30 — P1 combat ammunition consistency
- Added a pure shot-preflight gate. Special-target line-of-sight checks now happen before ammunition, shot counters, tutorial progress, cooldown, recoil, muzzle flash, audio or haptic feedback are consumed.
- A roulette target obstructed by cover now rejects the shot without spending a round.
- Added deterministic tests for empty magazines, blocked special targets, clear special targets and ordinary shots.
- Intermission reserve ammunition is capped by the capacity of each selected weapon. The transition toast reports the actual rounds granted for each equipped weapon instead of a misleading shared `+48`.
- Added tests for full grants, partial grants, full reserves, per-weapon capacities and invalid values.
- CI push run `46503093254` and PR run `46503104329` passed, including browser E2E smoke.

## 2026-11-30 — P0 runtime, desktop input and mission browser E2E
- Moved logical game dimensions to `src/app/GameDimensions.ts` and touch-capability detection to `src/app/DeviceCapabilities.ts`, breaking the ESM cycle between Phaser scene registration and scene modules.
- Added a CI boundary check preventing scenes from importing `GameConfig.ts`.
- Removed viewport-size-based mobile-mode detection. Desktop mouse input remains available on touch-capable/hybrid devices; non-primary clicks and interactive Phaser UI hits do not fire; mission canvas cursor/context-menu state is cleaned up on shutdown.
- Added pure tests for mouse/touch event classification.
- Added Vite + Playwright/Chromium E2E smoke that starts the actual app, navigates Start → HQ → Operations → Mission and verifies one shot:
  - Desktop 1280×720 fires with mouse.
  - Hybrid touch-capable 1280×720 shows mobile controls and still fires with mouse.
  - Android-like touch 915×412 navigates by touch and fires using the on-screen button.
- All three profiles reach active Mission with exactly one shot and no JavaScript, console or same-origin resource/network errors. Push run `46501430902` and PR run `46501444346` passed (typecheck, Vitest, ESLint, production build and browser E2E).
- Six screenshots (start and mission per profile) are stored in Actions artifact `shpy-browser-smoke` (ID `15418091971`).
- Visual review confirms 915×412 currently displays a 732×412 16:9 canvas with about 91px unused on either side. Responsive wide-screen layout is a separate task; camera, HUD and aim mapping must be tested together.
- The smoke validates scene navigation and one shot. Reload, pause/resume, full mission result/extraction, physical Android multi-touch/orientation/audio/haptics and device performance remain unverified.

## 2026-11-25 — Combat visual recovery (first release)
- Rebuilt the Casino main room and bar as detailed four-layer vector environments.
- First-person combat uses the individual 720×1240 rasterized SVG weapon illustrations instead of enlarging the low-resolution weapon atlas.
- Mobile weapon viewmodel now rotates toward the world-space reticle and the muzzle follows its direction.
- Enemy SVGs rasterize at 2× source resolution; runtime state atlas cells are now 192×384.
- This is a first art-quality recovery pass. Full enemy animation cycles, additional location art and visual QA on a physical Android device remain outstanding.

## 2026-11-25 — Mobile combat controls recovery
- Fixed the touch-control overlay so it follows the actual Phaser canvas under Scale.FIT, including resize and orientation changes.
- Aim-stick movement now uses a controllable response speed; the previous default moved the reticle at roughly 2,430 px/s at full deflection.
- The aim pointer is tracked independently at window level, so a second finger pressing fire does not cancel aim tracking.
- The mobile weapon viewmodel now rotates toward the reticle and its muzzle position follows the same transform.
- Physical Android QA is still required; successful CI and Pages publication do not prove device behavior.

## 2026-11-25 — Batch operative report collection
- Added an inbox action to claim all completed operative reports at once.
- The AgentService snapshots only completed run IDs and processes them through the existing collectMission flow, preserving component rewards, failure results and operative XP.
- Unfinished assignments are not touched; an empty batch produces a clear message.
- Added deterministic coverage for multiple completed reports and the not-yet-completed boundary.

## 2026-11-25 — Assisted operative auto-dispatch
- Added an explicit auto-dispatch action to the Agency Computer.
- The dispatcher evaluates unlocked side operations and legal combinations of available operatives, then chooses the assignment with the best expected Components per minute using current intelligence and logistics research.
- Dispatch still uses the existing AgentService validation, chance calculation, assignment timers and save flow; no combat or reward rules are bypassed.
- Added deterministic tests for recommendation and the no-eligible-team case.
- This is a first assisted-automation step, not persistent background autonomy. Automatic report collection, configurable doctrine and autonomous main operations remain future work.

# SHPY — Release Notes

## 2026-11-25 — First Casino rail timeline slice
- Added a renderer-independent deterministic route clock with bounded distance/progress, reset and independent wrapped layer offsets.
- Split the original Casino and Royale Bar SVGs into eight transparent, same-canvas base/far/mid/near planes and registered them in AssetCatalog.
- Wired the route clock into MissionScene; the route advances only during active play, resets per mission segment, scrolls authored Casino planes independently and displays route progress. The original full-scene SVGs remain as fallback.
- Kept reticle, weapon rig, HUD and authoritative enemy hit coordinates independent from decorative layer offsets.
- This is the first bounded route-motion slice, not the completed rail-shooter. Enemy route lanes, spawn director, physical cover occlusion, projectile feedback and the Casino signature event remain open.

## 2026-11-25 — Approved game design rebaseline
- Re-centered SHPY on its approved spy-parody rail-shooter identity and protagonist progression.
- Defined the first campaign's narrative frame, five location signature mechanics and the layered operation-modifier model.
- Defined mission-bound manual, assisted and fully autonomous combat; endgame autonomous missions are watched after preparation and launch.
- Specified the distinction between player-agent and recruited operatives, including support availability.
- Documented the UI/HQ/Settings/Armory/Mission Preparation expectations and contextual prologue/tutorial.
- Rebased MVP scope and roadmap. This was a documentation-only change: no gameplay behaviour, numeric balance, save schema or assets were changed.

## 2026-11-25 — Reuse existing muzzle-flare artwork
- Connected the existing Kenney CC0 muzzle-flare texture to the mission firing effect. The sprite follows the weapon muzzle and aim direction, uses additive blending and fades with the shot flash.
- Scale is uniform and derived from the source frame bounds to preserve the artwork's aspect ratio; the procedural tracer/flash remains as fallback.

## 2026-11-25 — Enemy atlas reuse and loader preparation
- Located and inspected the existing 384×1024 RGBA WebP atlas in the user's Library; no image generation was performed.
- Added the spritesheet asset slot, 128×256 Phaser loader path and combat-state frame selection scaffolding. The binary atlas itself is not yet in the branch, so the runtime continues using Kenney CC0/SVG fallbacks.
- Clarified the AI rule: never generate or edit images without an explicit user request; search existing repo/chat/Library materials first.
- Binary repository integration, runtime visual checks on desktop/Android and current CI results remain pending.

## 2026-11-25 — Agent handoff audit
- Added `docs/AI_HANDOFF.md` with the exact active branch/PR/head, implemented systems, asset integration truth, validation evidence and ordered next steps.
- Audited enemy state timing: `updateEnemies(dt)` decrements `enemy.timer`; `Attacking` transitions through the existing state machine. Tint/pose feedback is visual-only.
- Confirmed that PR #16 head had no workflow run or combined status entries at audit time; this is pending, not a pass. Physical Android validation remains pending.


## 2026-11-25 — Visual polish follow-up
- Added original SVG decorative frames for health and ammunition HUD panels.
- Replaced continuous health and ammo fills with segmented code-rendered meters.
- Added restrained state-based enemy pose feedback (idle breathing, aim lean, attack kick and hit flash) without moving combat hitboxes.
- Added `AGENTS.md` and `.ai/skills/` to make future AI handoffs follow the project canon, asset pipeline and release checks.
- Generated enemy animation atlas remains a prepared, not yet runtime-integrated asset; see `docs/ENEMY_ANIMATION_ATLAS.md`.

# SHPY 0.6 — Управление, настройки и аудиовизуальная полировка

## Основные изменения
- Два Android-профиля управления: тап по полю для прицеливания/выстрела или виртуальный aim-stick с отдельной кнопкой удержания огня.
- Чувствительность джойстика с настройкой 0.5×–2.5×, радиальная мёртвая зона и ускоряющаяся кривая отклика.
- Исправлено разделение multi-touch по pointerId: палец прицеливания не отменяет палец удержания огня.
- Добавлен экран настроек с качеством графики, громкостью музыки и эффектов, схемой управления, чувствительностью, вибрацией, параллаксом и тряской камеры.
- Настройки сохраняются в отдельном `shpy_settings_v1`; сохранение игрового прогресса v5 не изменяется.
- Добавлена локальная CC0-музыка и SFX: три варианта пистолетного выстрела, tail, UI click/confirmation, звук механизма перезарядки, попадание и взрыв.
- Добавлены различные шаблоны вибрации для боя, урона, предметов и результата операции (при поддержке Vibration API).
- Усилен HUD: тёмная панель, индикатор здоровья, уточнённая компоновка текста.
- Добавлены лёгкие процедурные планы глубины, параллакс и небольшая idle-анимация врагов.
- Добавлен документ происхождения аудио: `src/assets/audio/LICENSES.md`.

## Проверки и ограничения
Проверки TypeScript, тестов, линтера и production build должны быть пройдены GitHub Actions до слияния. Физическая проверка на Android не выполнялась автоматически и остаётся обязательным этапом после публикации. Полные спрайтовые анимации персонажей и финальная перерисовка всех локаций не входят в этот проход.

## Источники
Аудио: CC0 1.0, источники и конкретные файлы перечислены в `src/assets/audio/LICENSES.md`. Детали схем ввода и состояния графического пайплайна — в `docs/ASSET_RESEARCH.md` и `docs/COMBAT_SPEC.md`.

---

# SHPY 0.4 — Предмиссионное снаряжение

## Основные изменения

- Добавлен отдельный экран подготовки перед каждой операцией.
- Сохранение выбранного комплекта в локальном профиле игрока.
- Четыре вида оружия: служебный пистолет, компактный ПП, тактический дробовик и штурмовая винтовка.
- Отдельные характеристики оружия: урон, темп стрельбы, магазин, резервный боезапас и перезарядка.
- Смена оружия во время боя: клавиши 1–3 на ПК и кнопка «ОРУЖИЕ» на сенсорных устройствах.
- Тактический слот с двумя гранатами открывается на 700 XP.
- Активный слот с одной аптечкой открывается на 1800 XP.
- Граната наносит 5.5 урона противникам в радиусе 245 игровых пикселей.
- Аптечка восстанавливает до 40% максимального здоровья.
- Во время перехода между секторами боезапас пополняется для каждого взятого оружия.

## Прогрессия

| Разблокировка | Порог накопленной репутации |
|---|---:|
| Второй оружейный слот | 350 XP |
| Компактный ПП | 350 XP |
| Гранаты | 700 XP |
| Тактический дробовик | 850 XP |
| Третий оружейный слот | 1200 XP |
| Штурмовая винтовка | 1400 XP |
| Аптечка | 1800 XP |

Разблокировки не расходуют накопленную репутацию.

## Управление

- ПК: 1, 2, 3 — смена оружия; R — перезарядка; G — граната; Q — аптечка; Esc — пауза.
- Android: экранные кнопки смены оружия, перезарядки, огня, гранаты, аптечки и паузы.

## Сохранения

Схема сохранения повышена до v3. Старые сохранения v1/v2 мигрируют без потери репутации и улучшений. Существующий профиль начинает с одним служебным пистолетом; новые слоты и предметы открываются по накопленной репутации.


## SHPY 0.5 — Раздельная экономика и метапрогрессия

- Репутация заменена двумя независимыми показателями: доллары и опыт аккаунта.
- Доллары начисляются за убийства, зачистку волн, босса и успешное завершение операции.
- Доллары расходуются при покупке уровней шести постоянных веток улучшений.
- Account XP не тратится; из него вычисляется уровень аккаунта и ранг.
- Добавлена 15-уровневая шкала рангов с прогрессивными порогами XP.
- Слоты оружия, оружие, гранаты, аптечка, ветки и продвинутые тиры перков открываются по уровню аккаунта.
- Стоимость улучшений и требования к рангам разделены и вынесены в конфигурацию баланса.
- Сохранения v1/v2/v3 мигрируют в v4. Старая репутация конвертируется одновременно в account XP и равный стартовый баланс долларов, чтобы сохранить разблокировки и прежнюю экономическую ценность.


---

# SHPY 0.7 — Combat feel, distinct weapons and graphical HUD

## Основные изменения
- Исправлено движение прицела на низком FPS: input delta больше не режется общим лимитом шага симуляции 50 мс.
- Переработана кривая стика: меньше мёртвая зона, быстрый отклик на небольшие движения, чувствительность 0.5×–4×, новая рекомендация по умолчанию 1.8×.
- Рука/оружие напрямую следует за прицелом по положению и углу; сглаживающая tween-задержка не используется.
- Оружие получило разные механики: одиночный выстрел, автоматический огонь, помповый дробовик с семью дробинами; разные разброс, отдачу, скорострельность и урон.
- Перерисованы четыре собственных SVG-силуэта оружия.
- HUD разделён на графические блоки здоровья/миссии и оружия/магазина, добавлены пиктограммы и индикатор патронов.
- В оружейном шкафу добавлены шкалы урона, темпа, магазина и точности; уровни перков получили визуальные пипы/эмблемы.
- Android-кнопки получили графические символы и компактные подписи; смена оружия доступна и в tap-профиле.
- Production-сборка не публикует source maps; добавлен COPYRIGHT.md.

## Ограничения
Сборка остаётся Web-игрой. Проверки CI не заменяют физический плейтест на Android. Полные спрайтовые анимации героя и врагов, 2.5D-камера по рельсам и следующая сюжетная операция остаются следующим этапом.

## 2026-11-25 — Seeded enemy spawn and physical cover slice
- Added a Phaser-independent seeded SpawnDirector with authored-lane candidates, bounded lane generation, cover clearance, minimum separation and reproducible entrance ordering.
- Preserved each wave's authored enemy-role roster; only lane assignment, order and entrance timing vary by run. This avoids silently changing combat balance while removing identical spawn silhouettes.
- Added staggered enemy entry cues with a visible, fading lane marker.
- Enemies taking cover are now rendered behind the cover layer instead of being hidden by a state toggle. Shot resolution checks the muzzle-to-hitbox segment against the same cover rectangles, so covered targets cannot be hit through the prop.
- Enemies assigned to the same cover use different peek offsets to reduce stacked silhouettes.
- Added focused SpawnDirector determinism, spacing, bounds, cover-clearance and composition tests, plus cover line-of-sight tests.
- Continuous route-lane movement, dynamic role composition, full cover destruction and browser/Android visual validation remain open.

- Extended the spawn plan into visible route-lane entrances: guards, assault units and armored enemies enter from alternating route edges with different travel durations, while stagger timing remains seed-driven. A pulsing marker previews each assigned lane before arrival.
- Added a pure eased-entry sampler and tests for start/end positions, clamping and invalid duration. Bosses preserve their authored entrance point.


## 2026-11-25 — Mobile target feedback (published)
- Reticle turns green when a valid enemy hit is under it, amber when cover blocks the shot, and remains white when no target overlaps.
- Mobile fire button rim mirrors the same state, making it easier to tell whether a shot should connect.
- Feedback uses existing hit radii and cover geometry and does not alter aim, damage or hitboxes.
- Deterministic geometry tests cover clear, blocked, neutral and overlapping target cases.
- Merged as PR #29 and deployed to GitHub Pages (main commit 3b537faedde2111094fc7b809c91ce070580e8a4). Physical Android QA remains outstanding.

## 2026-11-26 — Enemy defeat feedback
- Defeated enemies now remain visible briefly, tip/fall and fade rather than vanishing instantly.
- Wave rewards and transitions wait for the defeat reaction to finish.
- Applies to firearm and grenade kills; combat hitboxes and damage are unchanged.
- This is procedural sprite presentation, not a hand-authored death animation. Full animation cycles and Android visual QA remain outstanding.

## 2026-11-26 — Directional enemy hit reaction
- Enemies now visibly recoil away from incoming hits with a short directional shove, lean and subtle squash/stretch.
- The reaction fades with the existing hit flash and is stable per enemy.
- Render-only: enemy coordinates, hitboxes, cover, aim and damage are unchanged.
- Added deterministic unit tests. Full authored hit/recoil frames and Android visual QA remain outstanding.

## 2026-11-26 — Enemy attack charge telegraph
- Enemy aim warnings now fill around the attacker as the existing attack timer counts down.
- The target line intensifies and a pulsing marker shows the incoming danger point.
- Attack timing and damage are unchanged. Added deterministic charge-progress tests.
- Physical Android visual validation remains outstanding.



## 2026-11-26 — East Express layered carriage art

- Added independent night-city scenery, rainy window reflections and foreground seat/trim layers to the passenger carriage.
- Enabled the existing parallax renderer for all three layers; retained the original carriage background as fallback.
- No combat rules, enemy hitboxes, damage or mobile input behaviour changed.
- PR #33 merged as `88ad60e23c1cccb8b7106011afa7e038550d4362`; PR CI, main CI and GitHub Pages deployment passed.

## 2026-11-30 — Full-route browser E2E
- Replaced the final-wave-only fixture with a deterministic browser route driver covering all 11 authored Casino waves, the real inter-sector transition, extraction and Results.
- Production wave scheduling, transition animation, extraction and result routing remain under test; enemy defeats are controlled test input. This does not claim full weapon-combat simulation or physical Android validation.
- Desktop, hybrid touch+mouse and Android-like touch profiles continue to verify first-shot input before the desktop route-flow scenario.
- CI passed on head `f54aada74984c19765fa213991df72fc37d700b0`, push run [46512813776](https://github.com/nickkessart-blip/Shpy/actions/runs/46512813776). Typecheck, all 168 unit tests, lint, build and the full browser smoke passed.


## 2026-12-01 — Player-driven combat regression
- Browser smoke now aims and fires through real desktop mouse input at a live enemy and asserts that the shot registers as a hit and reduces enemy HP.
- CI run [46524240024](https://github.com/nickkessart-blip/Shpy/actions/runs/46524240024) passed all checks, including the production build and expanded browser smoke.
- The full 11-wave route remains fixture-driven for enemy defeats; physical Android QA is still pending.
- Reload smoke timeout increased to 30 seconds for low-FPS CI stability; reload/ammo-transfer assertions were retained.
