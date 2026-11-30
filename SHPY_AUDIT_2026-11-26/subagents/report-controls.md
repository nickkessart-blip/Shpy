# Аудит системы управления SHPY — мобильное управление и ПК-визуал

Дата: 2026-11-26 • Ревизия: main @ `719b8c8` • Стек: Phaser 4.2.1, TypeScript 6.0.3, Vite 8.3.8, Vitest 5.1.1
Проверки запущены: `npm run typecheck` ✅, `npm run test` ✅ (24 файла / 151 тест), `npm run lint` ✅.

---

## 1. Резюме — главные находки

1. **КРИТИЧНО (ПК): детекция «мобильного» режима ломает мышь на обычных ПК.**
   `MissionScene.ts:266-267`: `isMobileControls = hasTouchInput() || Math.min(window.innerWidth, window.innerHeight) <= 800`. Второе условие истинно на **любом** ноутбуке/окне высотой ≤800px (1366×768, 1280×800, браузер не в полный экран), а первое — на любом Windows-ноутбуке с тачскрином (`(any-pointer: coarse)` в `GameConfig.ts:16-24`). В stick-режиме (дефолт!) `pointerdown` на канвасе игнорируется (`MissionScene.ts:360-361`), а `pointermove` прицел не двигает (`:336-356`, т.к. `mobileLookPointerId` всегда `null`). Итог: **мышь вообще не целится и не стреляет**, поверх игры висит мобильный оверлей — это и есть «кривое управление визуально на ПК».

2. **КРИТИЧНО (ПК): правая кнопка мыши стреляет + открывает контекстное меню браузера.** `this.input.on('pointerdown')` (`:358`) не фильтрует `pointer.button`, а `contextmenu` на канвасе не подавляется (preventDefault есть только у DOM-кнопок, `:1620`).

3. **ВЫСОКО: клики по UI внутри миссии производят выстрел.** `event.stopPropagation()` в обработчиках туториал-панели (`:1916`, `:1933`) не блокирует scene-level `POINTER_DOWN` (проверено по исходникам Phaser 4: `InputPlugin.processDownEvents` эмитит `POINTER_DOWN` при `_eventData.cancelled === false`, а `cancelled` ставит только `stopImmediatePropagation`). Клик по карточке обучения / кнопке «ПРОПУСТИТЬ» (фаза `active`) → `aim = точка клика` + `shoot()`.

4. **ВЫСОКО: онбординг/доки противоречат реальному дефолту.** README (`README.md:45`) называет основным режимом «Гибрид» (тап+драг), код дефолтит в `stick` (`SettingsService.ts:22`, `:39`, `:58`). Туториал для мобильных всегда говорит «Наведи прицел левым стиком» (`MissionScene.ts:1946-1948`), даже в tap-режиме, где стика нет. Пользователь в tap-режиме получает неверные инструкции; пользователь, читавший README, не понимает, почему тап не стреляет.

5. **ВЫСОКО (спека): в настройках на десктопе показываются Android-only опции** (`SettingsScene.ts:81-93`) — прямое нарушение `docs/UI_UX_SPEC.md:58` («Do not show irrelevant Android-only options in a desktop browser»); README сам это признаёт.

6. **СРЕДНЕ (ПК-визуал): viewmodel вращается вокруг точки ниже экрана** (`GAME_HEIGHT + 50 = 770`), из-за чего вся рука+оружие ходит «маятником» вокруг нижнего центра (`updateWeaponRig`, `:456-482`); плюс поверх игрового прицела виден системный курсор-стрелка (нигде нет `setDefaultCursor('none')`) — двойной прицел выглядит неаккуратно.

7. **СРЕДНЕ: дублированный декей отдачи** (`:518-519` и `:561-562` — идентичные строки) — отдача гаснет в 2 раза быстрее задуманного; `reloadPose` спадает за ~222 мс, а реальная перезарядка длится ≥1 с (`:563` vs `:1394`) — визуальный наклон сбрасывается раньше конца перезарядки.

8. **СРЕДНЕ (мобильный UX):** кнопка ОГОНЬ с пистолетом (semi, `arsenal.ts:41`) стреляет один раз за нажатие, а подпись в настройках обещает «удерживайте … для автоматической очереди» (`SettingsScene.ts:90`); при full deflection ручка стика вылезает за круг (`:1713-1720` + `stickRadius=50` → край 159 > 154); safe-area-инсеты применяются внутри масштабируемого (×0.8) оверлея и физически сжимаются (`:1627-1628`, `:1699-1700`).

9. **НИЗКО/СРЕДНЕ (архитектура):** инпут размазан по сцене — Phaser-события + 6 window-слушателей + DOM-оверлей + клавиатура, без адаптера (`InputAdapter` из `TECHNICAL_ARCHITECTURE.md:69,88-89` отсутствует); `moveAim()` в `aimMath.ts:32-49` — мёртвый код (используется только тестами); `isMobileControlPoint()` всегда возвращает `false` (`:1571-1574`) — мёртвая заглушка, маскирующая отсутствие проверки hit-area.

10. **Коммиты #28/#29 работают по коду и тестам**, но закрыли только «размер кнопок» и «цвет прицела»; реальных device-проверок нет (по докам — «Physical Android QA still required»), а главные причины «неправильного управления» (п. 1–4) они не затрагивали.

---

## 2. Таблица багов

| ID | Где (файл:строки) | Описание | Почему это баг | Severity | Решение |
|---|---|---|---|---|---|
| B-01 | `MissionScene.ts:266-267`, `GameConfig.ts:16-24` | `isMobileControls = hasTouchInput() \|\| min(innerWidth,innerHeight) <= 800` | На ноутбуке 1366×768 или окне ≤800px (а также при `maxTouchPoints>0`/`any-pointer: coarse`) включается мобильный оверлей, а в stick-режиме `pointerdown` канваса игнорируется (`:360-361`) и мышь не целится (`:336-356`) | **Critical** | Детектить только primary coarse pointer + touch: `const coarse = matchMedia('(pointer: coarse)').matches; const touch = 'ontouchstart' in window \|\| navigator.maxTouchPoints > 0; this.isMobileControls = coarse && touch;` убрать эвристику по размеру окна. |
| B-02 | `MissionScene.ts:358-374` | `input.on('pointerdown')` не проверяет `pointer.button`; `contextmenu` на канвасе не подавлен | ПКМ открывает меню браузера и одновременно стреляет; средняя кнопка тоже | **Critical** | `if (pointer.button !== 0) return;` в обработчике; в `create()`: `this.game.canvas.addEventListener('contextmenu', e => e.preventDefault());` (или `this.input.mouse?.disableContextMenu()`). |
| B-03 | `MissionScene.ts:1911-1939`, `:358-374` | `event.stopPropagation()` в туториал-панели не гасит scene-level `POINTER_DOWN` | Клик по карточке обучения/«ПРОПУСТИТЬ» ставит прицел в точку клика и стреляет (фаза `active`) | **High** | В обработчике `pointerdown` проверять hit-область туториала: `if (this.tutorialOverlay && y < 210) return;` — либо в хэндлерах туториала вызывать `event.stopImmediatePropagation()` и проверять `_eventData.cancelled`. |
| B-04 | `MissionScene.ts:1946-1948` vs `SettingsService.ts:22` | Туториал всегда описывает stick; README называет tap основным; дефолт — stick | Пользователь в tap-режиме получает инструкции про несуществующий стик; README вводит в заблуждение | **High** | Копия туториала по `currentSettings.mobileControlMode`; привести README и настройки к одному дефолту (рекомендуется tap/hybrid как основной для казуальной аудитории). |
| B-05 | `SettingsScene.ts:81-93` vs `UI_UX_SPEC.md:58` | Секция «СХЕМА НА ANDROID», чувствительность и подсказки стика видны в десктоп-браузере | Спека прямо запрещает показ Android-опций на десктопе; путает игрока | **High** | `if (hasTouchInput()) { …показывать блок… }` — или платформенная верстка настроек. |
| B-06 | `MissionScene.ts:456-482`, `:408` | Full-arm viewmodel вращается вокруг `(GAME_WIDTH/2, GAME_HEIGHT+50)` — точка ниже экрана; рука «машет» в сторону, противоположную прицелу | Классическая причина «кривого» вида от первого лица: неправильный пивот + нет переноса кисти к центру; рекойл-скейл есть только на мобиле (`:463`) | **Medium** | Пивот у кисти: `image.setOrigin(0.5, 0.9)` на слое оружия, контейнер смещать `followX*0.3`, вращение вокруг точки кисти, а не дна экрана; унифицировать recoil scale для обоих платформ. |
| B-07 | весь репозиторий (нет `setDefaultCursor`), `MissionScene.ts:2640-2659` | Системная стрелка мыши видна поверх игрового круглого прицела | Два курсора в одной точке = визуально «криво»/неряшливо | **Medium** | В `create()` миссии `this.input.setDefaultCursor('none');` и восстановление в `shutdown`. |
| B-08 | `MissionScene.ts:518-519` и `:561-562` | Идентичный декей `weaponRecoil/weaponRecoilAngle` дважды за кадр | Отдача визуально в 2 раза слабее/короче задуманной | **Medium** | Удалить дубль (строки 561-562). |
| B-09 | `MissionScene.ts:563`, `:1394` | `reloadPose` затухает за ~222 мс (`0.0045/мс`), перезарядка длится `reloadSeconds*1000` | Визуальный наклон оружия пропадает в первой четверти перезарядки | **Low/Medium** | Держать позу: `if (this.reloading > 0) this.reloadPose = 1; else декей`. |
| B-10 | `MissionScene.ts:2408`, `:2715`, `:2725` | Линии телеграфа/выстрела врага идут в статичную `MUZZLE = {640, 662}` (`:74`), а не в текущую точку дула | При прицеливании вбок видимая пушка и точка, куда «целятся» враги, разъезжаются — визуальный разнобой | **Low** | Использовать `getWeaponMuzzle()` (он и есть контракт «chest-level point» игрока — тогда точка попадания совпадёт с видимым дулом). |
| B-11 | `MissionScene.ts:356` vs `COMBAT_SPEC.md:23` | Desktop `aim = {x: pointer.x, y: pointer.y}` — сырые экранные координаты без `getWorldPoint` | Спека требует screen→world через трансформацию камеры. Сейчас работает лишь потому, что на ПК камера никогда не скроллится; при включении rail-панорамы на ПК прицел сломается | **Medium** | `this.aim = this.cameras.main.getWorldPoint(pointer.x, pointer.y);` (унифицировать с мобильной веткой `:365`). |
| B-12 | `MissionScene.ts:323-324`, `:2247-2254` | Иконка оружия HUD (940,57, 42×70, depth 32) перекрывает пиктограмму магазина (918-956, depth 31) | Наложение двух индикаторов в ammo-панели | **Low** | Разнести по X (иконка ≤910) или убрать пиктограмму при наличии текстуры оружия. |
| B-13 | `MissionScene.ts:1713-1724` | Knob 64px при старте (45,45); `stickRadius=50` → при full deflection край knob = 45+50+64=159 > 154 (круг стика) | Ручка визуально вылезает за стик | **Low** | `stickRadius = 77 - 32 - 4 = 41` или уменьшить knob/центрировать через flex. |
| B-14 | `MissionScene.ts:1627-1628`, `:1699-1700`, `:1761-1762` | `env(safe-area-inset-*)` применяется внутри оверлея, который затем масштабируется `controlScale` (0.8–1.15) | Физический отступ от челки = inset × controlScale (непостоянен между устройствами; на 1.15 — переоценён) | **Low** | safe-area считать на внешнем (не масштабируемом) слое или делить на scale: `inset = env(…) / controlScale`. |
| B-15 | `MissionScene.ts:2511-2527` (вызов в `:2640`) | `getAimFeedback()` выполняется каждый кадр на обеих платформах: фильтр врагов, `getWeaponMuzzle`, сегментные тесты по укрытиям | Лишние аллокации/вычисления на слабых телефонах (каждый кадр × N врагов × M укрытий) | **Low** | Кэшировать по позиции прицела/состоянию врагов или пересчитывать с троттлингом (например, каждые 50 мс). |
| B-16 | `MissionScene.ts:362-367`, `:336-353` | В tap-режиме второй палец не может перехватить прицел после подъёма первого (требуется повторный тап) | Неудобно при «перекатах» пальца | **Low** | При `pointerdown` второго пальца, если `mobileLookPointerId === null`, назначать его. |
| B-17 | `MissionScene.ts:1792-1802` | Нет защиты от `canvasRect.width === 0` (первый layout до ресайза ScaleManager) | В теории оверлей получает нулевые размеры; кнопки невидимы до следующего resize | **Low** | `if (canvasRect.width < 1 \|\| canvasRect.height < 1) return;` + `requestAnimationFrame`-retry. |
| B-18 | `SettingsScene.ts:90` vs `arsenal.ts:41`, `MissionScene.ts:558-559` | Подпись «удерживайте … для автоматической очереди», но стартовый пистолет semi — удержание ничего не делает | Ложное ожидание у игрока на старте | **Low** | Текст: «для автоматического оружия удержание ведёт очередь»; для semi — дать повторный выстрел по удержанию не чаще cooldown, либо убрать кнопку-подсказку. |
| B-19 | `aimMath.ts:32-49` | `moveAim()` (старый viewport-кламп) не импортируется ни одной сценой — только тестами | Мёртвый код, две параллельные «модели» прицела | **Low** | Удалить вместе с устаревшими тестами, оставить `moveAimInWorld`/`moveAimByPointerDelta`. |
| B-20 | `MissionScene.ts:1571-1574` | `isMobileControlPoint()` всегда `false` | Заглушка вводит в заблуждение; проверка hit-area отсутствует (спасает лишь то, что DOM-кнопки перехватывают события) | **Low** | Удалить метод или реализовать реальную проверку по `getBoundingClientRect` кнопок (понадобится, если кнопки переедут в канвас). |
| B-21 | `GameConfig.ts:28-30`, `style.css` (@media aspect) | `data-device="mobile"` вычисляется один раз при загрузке; портретный десктоп (или поворот эмуляции) не получает подсказку «поверните экран», а игра в портрете видна с мобильными кнопками | Непоследовательный портретный UX | **Low** | Пересчитывать атрибут при `orientationchange`/`resize`. |

---

## 3. Мобильное управление — детальный разбор

### 3.1 Включение мобильного режима (B-01)
```ts
// MissionScene.ts:266-267
this.isMobileControls = hasTouchInput()
  || (typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) <= 800);
```
```ts
// GameConfig.ts:16-24
const coarsePointer = window.matchMedia('(pointer: coarse)').matches
  || window.matchMedia('(any-pointer: coarse)').matches;   // ← любой coarse-указатель!
return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || coarsePointer;
```
Проблемы:
- `(any-pointer: coarse)` истинно, если к устройству когда-либо подключался coarse-указатель (тачскрин-ноутбуки, стилус, некоторые док-станции).
- `min(inner) <= 800` — обычная высота ноутбучного браузера.
- `hasTouchInput()` на тачскрин-ПК даёт `true`, даже когда игрок пользуется мышью → в stick-режиме (дефолт) мышь мертва полностью.

### 3.2 Координаты касаний и масштабирование
Координатной магии в коде нет, и это хорошо:
- Phaser при Scale.FIT сам переводит CSS-координаты в логические 1280×720: `pointer.x/y` уже логические. Ручного двойного масштабирования не обнаружено.
- Тап: `this.aim = this.cameras.main.getWorldPoint(pointer.x, pointer.y)` (`:365`) — корректный перевод screen→world (scroll учитывается).
- Drag: `moveAimByPointerDelta` (`:339-344`) применяет дельты логических пикселей к world-прицелу с учётом чувствительности — корректно при zoom=1.
- Стик: `updateStick` (`:1732-1741`) пересчитывает физические `clientX/Y` в логические 154×154 через `(154 / rect.width)` — компенсация transform-скейла оверлея сделана верно.
- `getMobileControlScale` (`mobileControlLayout.ts:6-10`) — физический масштаб кнопок относительно viewport 800×450, кламп 0.8–1.15; для FIT-канваса 16:9 `width/800 === height/450`, т.е. фактически зависит только от физического размера канваса. 96px кнопка на 640px-ширине даёт 76.8px физических — приемлемо (≥ 48px HIG).
- DPR: расчёты идут в CSS-пикселях (`getBoundingClientRect`), что совпадает с физическим размером пальца; размытие от DPR Phaser берёт на себя (`resolution` по умолчанию = devicePixelRatio, antialias включён, `roundPixels: false` — лёгкий blur при нецелом масштабе, допустимо).

Вывод по чек-листу «масштабирование»: **двойного масштабирования нет; математика корректна.** Сломанность управления на телефонах лежит не в координатах, а в пп. B-01/B-03/B-04 и UX-недочётах ниже.

### 3.3 Оверлей, safe-area, ориентация
- Оверлей — DOM-`div` над канвасом (`:1582-1595`), `pointerEvents: 'none'`, кнопки/стик — `auto`. Привязка к `canvasRect` через `layoutMobileControls` (`:1792-1811`) с transform-scale; пересоздаётся на `resize`/`orientationchange` (`:1786-1788`) — это корректно (чинилось в #26).
- Кнопки привязаны к краям оверлея (`right/bottom: max(14px, env(safe-area-*))`), но см. B-14: инсеты масштабируются вместе с оверлеем.
- Портрет: CSS прячет игру и показывает «поверните экран» только при `data-device="mobile"` (B-21).
- Палец кнопки не закрывает: кнопки 62–96 логических px (~52–110 физических) на краях экрана; стик 154×154 логических — ок. Проблема эргономики: в tap-режиме стик скрыт, вся нижняя зона канваса — drag-прицел, и палец перекрывает врагов в нижней трети экрана; камера ведётся только при выходе прицела за 28% маржу (`followAimWithCamera`, `aimMath.ts:77-97`).

### 3.4 Multi-touch, pointer capture, жизненный цикл
- Конфиг: `input: { activePointers: 3, touch: { capture: true } }` (`GameConfig.ts:47`) — touch-ввод включён; Phaser 4 ставит `touchstart/touchmove` слушатели с capture+nonPassive на канвас и window (`TouchManager.js:332-349`), `mouseup/touchend` — на window (значит `pointerupoutside` надёжен). Касания, начавшиеся на DOM-кнопках, гасятся их `touch-action: none` и `consume()`.
- Огонь (#28): `pointerdown` → `setPointerCapture` → `shoot()`; сброс по `pointerup/pointercancel/lostpointercapture` на кнопке + window + `blur` (`:1664-1681`). Сделано добротно; `stopFire` идемпотентен по `pointerId`.
- Стик (#26): **намеренно без pointer capture** — движение отслеживается на window по `pointerId` (`:1748-1757`), т.к. Android-браузеры теряют capture при втором пальце. Правильное решение, но плата — `pointermove` слушается глобально и фильтруется только по id.
- Одновременно стик + огонь: работают, т.к. это разные pointerId и разные подсистемы.
- Tap-режим: `pointerdown` → прицел в точку + `shoot()` (`:362-367`) — выстрел по тапу **задуман** (README), но он же источник B-03 (выстрел по UI туториала). Второй палец прицел не перехватывает (B-16).
- Дыра жизненного цикла: при переходе `transition`/`finished` `mobileFireHeld` не сбрасывается (сброс только в паузе, `:1883-1884`) — защищено проверкой `phase` в update, но при возврате из transition удержание «воскресает». Низкий риск.

### 3.5 Куда целится выстрел
- `shoot()` берёт `this.aim` (`:1238`): на мобиле это world-координаты, `muzzle` — тоже world (`:494-505`), трассер и прицел рисуются в world-пространстве fx-слоя. Согласовано. Раньше (до #19/#26) прицел был viewport-клампнут — теперь world + автокамера; это исправлено и покрыто тестами (`aimMath.test.ts:49-95`).
- Tap: выстрел именно в точку касания (плюс spread), а не в центр — ок.

### 3.6 Ресайз/поворот
- Оверлей пересчитывается на `resize`/`orientationchange`; кнопки не пересоздаются, а перепозиционируются — ок. Канвас Phaser FIT тоже слушает resize; порядок слушателей (Phaser зарегистрирован раньше) даёт актуальный `canvasRect` — ок, но без защиты от нулевого rect (B-17).

---

## 4. ПК — визуальный разбор

### 4.1 Прицел и точка выстрела
- Прицел: текстура `ui-cursor` (SVG 100×100) рисуется в `aim` (`:2644-2649`), desktop 48×48; fallback — процедурный крест (`:2650-2659`). Позиция совпадает с `pointer.x/y`, т.е. с мышью — смещений нет.
- **Но** системный курсор не скрыт (B-07): стрелка ОС + круглый прицел = «криво». Также прицел не клампнут по краям канваса (Phaser перестаёт обновлять позицию за пределами канваса — прицел «прилипает» к краю, нормально).
- Цвет прицела (#29): зелёный/янтарный/белый по `getAimFeedbackState` (`combatMath.ts:58-77`) — использует те же радиусы hit-зон (32/48, 42/66) и cover-сегменты, что и выстрел. Совпадает с `COMBAT_SPEC.md:143-147`.
- Точность точки выстрела: `pelletAim` = `aim` + spread (`:1237-1247`), трассер же всегда рисуется `muzzle→aim` (`:2570-2575`) — при разбросе дробовика трассер показывает в прицел, а дробины улетают в стороны (визуально допустимо, но спорно).

### 4.2 Aim-линия/трассер
- Рисуется из реального `getWeaponMuzzle()` (`:2554-2578`) — из дула, не из (0,0). Корректно. Вражеские линии — в статичный `MUZZLE` (B-10).

### 4.3 First-person viewmodel
- Атлас `first-person-atlas.png` 768×576, ячейки 384×288 (`AssetCatalog.ts:71-73`), отображение 360×270 в риге `(GAME_WIDTH/2, GAME_HEIGHT+50)` (`:408`, `:420-421`). Маззл-поинты привязаны к ячейкам (`weaponViewmodel.ts:7-12`) и вращаются тем же трансформом — контракт `COMBAT_SPEC.md:131` соблюдён, покрыто тестами.
- Пивот рига — точка **ниже** экрана (`y=770` при высоте 720): рука целиком качается вокруг нижнего центра (B-06). При прицеливании влево кисть уходит вправо-вниз — «маятник», который и выглядит криво. Плюс `followX ±72` добавляет сдвиг, не согласованный с вращением (рука «плывёт»). Решение: пивот у кисти (origin ~0.5,0.9), поворот вокруг него, малый параллакс-сдвиг к прицелу, скрытие части руки за нижним краем.
- Отдача: на ПК только угол (`-weaponRecoilAngle`), на мобиле ещё и scale (`:463`) — платформенная разница в отдаче видна при сравнении (низкий приоритет).
- z-порядок: rig depth 18, враги depth 2, укрытия 8-10, HUD 29-33, прицел 25 — корректно (viewmodel поверх врагов, под HUD и прицелом).

### 4.4 HUD
- Панели: `hudPanel` 16,14,460×92 и 892,14,372×92 (`:2205-2246`); SVG-рамки 460×92 / 372×92 в тех же границах (`:314-321`) — совпадают с `UI_UX_SPEC` (SVG 460×92). Сегментные метры внутри панелей (`:2222-2270`) — ок.
- Наложения: иконка оружия на пиктограмму магазина (B-12). Остальные элементы в габаритах.
- `reloadHint` (1120,653) — рядом с зоной viewmodel; при повороте оружия вправо может пересекаться с рукой (низкий приоритет).

### 4.5 Canvas scaling
- `Scale.FIT` + `CENTER_BOTH`, 1280×720 (`GameConfig.ts:41-46`) — letterbox, целочисленного скейла нет, `roundPixels: false`, antialias on → возможна лёгкая нерезкость на нецелых масштабах; DPR учтён. Магических координат, противоречащих 1280×720, не найдено (все HUD-координаты в логических границах).

---

## 5. Расхождения код ↔ спецификации

| Документ | Требование | Код | Статус |
|---|---|---|---|
| `COMBAT_SPEC.md:23` | «Pointer input is transformed from screen to world using the current camera transform», desktop mapping «direct **after** the camera transform» | `:356` берёт сырые `pointer.x/y` без `getWorldPoint` | ⚠️ работает только из-за отсутствия скролла на ПК (B-11) |
| `COMBAT_SPEC.md:23` | «Track the active aim pointer at window level…» | tap-режим отслеживает прицел через Phaser-канвас, стик — через window | ⚠️ для tap-режима window-трекинг отсутствует (уход пальца за канвас отдаётся на `pointerupoutside`) |
| `COMBAT_SPEC.md:137-138` | размеры кнопок (77/123px и масштаб 0.8–1.15) | совпадает (`mobileControlLayout.ts`, тесты) | ✅ |
| `COMBAT_SPEC.md:143-147` | зелёный/янтарный/нейтральный прицел + рамка кнопки огня | реализовано (#29) | ✅ (мелкое отступление: «blocked» показывается и при пустом прицеле, если луч пересекает укрытие — допустимо) |
| `COMBAT_SPEC.md:131` | viewmodel «Mobile and desktop viewmodels rotate toward the world-space reticle», muzzle через тот же трансформ | реализовано; но desktop-ветка опирается на screen==world | ⚠️ (B-11) |
| `UI_UX_SPEC.md:58` | «Do not show irrelevant Android-only options in a desktop browser» | `SettingsScene.ts:81-93` показывает на всех платформах | ❌ (B-05) |
| `UI_UX_SPEC.md:56-60` | настройки описывают привязки, без «implementation labels»; key-rebinding на десктопе | ребиндинга нет; подпись «СТИК: …» на десктопе | ⚠️ |
| `TECHNICAL_ARCHITECTURE.md:69,88-89` | `InputAdapter`: логика получает действия `aim/fire/reload/pause…` и не видит физические кнопки | MissionScene напрямую слушает Phaser-events, DOM-кнопки и клавиатуру; адаптера нет | ❌ архитектурное отставание |
| `README.md:45` | основной Android-режим — «Гибрид» (тап+драг) | дефолт `mobileControlMode: 'stick'` (`SettingsService.ts:22`); миграция v1→v2 форсит stick (`:58`) | ❌ (B-04) |

---

## 6. Коммиты #28 и #29: что изменили, что осталось

### 6.1 `7f0ebec` #28 — «make mobile combat controls usable on phones»
Сделано:
- `getMobileControlScale()` (800×450 reference, clamp 0.8–1.15) вместо старого `min(1, canvasRatio)` клампа 0.65–1, который сжимал 96px кнопку до ~48px на 640px-экране.
- Fire-жизненный цикл: `setPointerCapture`, `pointerup/pointercancel/lostpointercapture` на кнопке, window-`pointerup/pointercancel`, сброс по `blur`.
- Тесты масштаба (3 кейса).

Регрессии/недоработки:
- **Не найдено регрессий** в математике (проверено: оверлей всегда точно накрывает канвас при 0.8–1.15, т.к. ширина оверлея = канвас/scale).
- Осталось: (а) удержание fire всё ещё не даёт очереди у semi-пистолета (стартовое оружие) — на телефоне это выглядит как «кнопка не работает»; (б) нет сброса `mobileFireHeld` при `transition/finished`; (в) physical QA на устройстве не проводился (по докам).

### 6.2 `3b537fa` #29 — «show clear and blocked mobile aim feedback»
Сделано:
- `getAimFeedbackState()` в `combatMath.ts` (+6 тестов) — переиспользует `resolveHit`/`isShotBlocked` (те же радиусы и cover-геометрию, что и выстрел).
- Прицел: тинт зелёный/янтарный/нейтральный, мобильный прицел увеличен 56px; рамка кнопки ОГОНЬ меняет цвет/glow (`updateMobileFireFeedback`).

Регрессии/недоработки:
- `getAimFeedback()` теперь вызывается **каждый кадр** в `drawEffects` на обеих платформах (B-15) — на слабых телефонах это лишние O(N×M) сегментные тесты каждый кадр.
- `updateMobileFireFeedback` перезаписывает `style.borderColor/boxShadow` (ок, возвращает исходные значения), но не откатывает при `dispose` — неважно, элементы удаляются.
- Портирование прицела на десктоп не скрыло OS-курсор (B-07) — «кривой» вид на ПК остался.

---

## 7. Рекомендации по архитектуре инпута (Phaser 4, multi-platform)

### 7.1 Слой действий (по `TECHNICAL_ARCHITECTURE.md:88-89`)
```ts
// src/game/systems/input/inputActions.ts
export interface InputActions {
  aimAbsolute?: Point;      // world-координаты (тап/мышь)
  aimDelta?: Point;         // world-дельта (drag)
  aimVector?: Point;        // нормализованный стик
  fireHeld: boolean;
  firePressed: boolean;     // одноразовые импульсы
  reloadPressed: boolean; weaponNextPressed: boolean;
  dodgePressed: boolean; grenadePressed: boolean; medkitPressed: boolean;
  pausePressed: boolean; slotSelected?: number;
}
export interface InputAdapter {
  readonly actions: InputActions;
  start(scene: Phaser.Scene): void;   // вешает слушатели
  stop(): void;                       // снимает ВСЕ слушатели (window/DOM/Phaser)
  dispose(): void;                    // удаляет DOM
}
```
MissionScene только читает `actions` в `update()` и вызывает `shoot()` при `firePressed || (fireHeld && auto)`. Никаких `event.pointerId` и `window.addEventListener` в сцене.

### 7.2 Адаптеры
- `MouseKeyboardAdapter` — Phaser `pointermove/pointerdown/pointerup` + `input.keyboard`. **Все координаты через `camera.getWorldPoint`** (унификация с мобилом; критично при будущей rail-панораме на ПК). Фильтр `pointer.button === 0`. `setDefaultCursor('none')` в миссии, `disableContextMenu()`.
- `TouchOverlayAdapter` — текущий DOM-оверлей вынести из сцены в модуль: генерация кнопок по layout-спецификации (размеры в логических px + физический scale), `consume()` + capture-политика (огонь — capture, стик — window-трекинг по pointerId), safe-area на внешнем несмасштабированном слое, layout на `resize`/`orientationchange`, полный teardown.
- `GamepadAdapter` — заготовка (Capacitor/Tauri-этап).

### 7.3 Детекция платформы
```ts
export function isPrimaryTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  const coarse = window.matchMedia('(pointer: coarse)').matches;   // primary, не any-pointer
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return coarse && touch;   // убрать эвристику по размеру окна
}
```
Плюс ручной override в настройках («мышь / сенсор / авто») — закрывает гибридные устройства.

### 7.4 Тесты
- Чистые функции уже вынесены (aimMath, mobileControlLayout, combatMath, weaponViewmodel) — покрыты. Добавить: `InputActions`-редьюсеры (fire импульсы, перехват pointerId, tap→fire только при `phase==='active'` и вне UI-зон), layout-спека кнопок, и **ручной device-чек-лист** (Android Chrome: multi-touch stick+fire, потеря capture, поворот, notch; iOS Safari: same + haptic отсутствует — fallback уже есть).

### 7.5 Быстрые фиксы, которые можно сделать сразу (без рефакторинга)
```ts
// B-01 — детекция
this.isMobileControls = isPrimaryTouchDevice();

// B-02 — ПКМ
this.input.on('pointerdown', (pointer) => {
  if (pointer.button !== 0) return;          // левая кнопка/тач только
  ...
});
// в create():
this.game.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// B-07 — скрыть OS-курсор в миссии
this.input.setDefaultCursor('none');
// в shutdown: this.input.setDefaultCursor('default');

// B-03 — туториал не должен стрелять
// в scene-level pointerdown, до обработки:
if (this.tutorialStep && pointer.y < 220) return; // панель туториала y≈92..208

// B-08 — убрать дубль декея (строки 561-562)

// B-09 — держать позу перезарядки
this.reloadPose = this.reloading > 0 ? 1 : Math.max(0, this.reloadPose - inputDelta * 0.0045);

// B-11 — унифицировать desktop aim
this.aim = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
```

---

## 8. Проверки и ограничения аудита
- Запущено: `npm run typecheck` ✅; `npm run test` ✅ (24 файла, 151 тест, включая `aimMath.test.ts` — 13 кейсов); `npm run lint` ✅.
- Не запускался dev-сервер; **визуальная верификация атласов (`first-person-atlas.png`, точное совпадение маззл-поинтов с артом) и физическое тестирование на Android/iOS не проводились** — модель не может просматривать изображения; требуется ручной чек по чек-листу.
- Файлы репозитория не изменялись.
