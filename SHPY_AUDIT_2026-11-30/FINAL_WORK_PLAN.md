# SHPY — план работ по итогам аудита (30.11.2026)

База: `main @ 719b8c88419b5373ad7bc91321fe1c7ee1509fe5`.

## Порядок и правило

Сначала P0, затем экономика/бой, затем содержание и автономия. До Gate C не начинать новые location events, новые локации, косметику и второстепенные механики.

Каждый PR: одна узкая задача, тесты, typecheck/test/lint/build, обновление ROADMAP + AI_HANDOFF, явный список автоматических и ручных проверок. Merge только после CI; далее подтвердить Pages и SHA. Не считать DONE наличие UI или кодовой заглушки.

## Этап 0. Запуск

### PR-01. Исправить TDZ import cycle
Вынести GAME_WIDTH/GAME_HEIGHT в независимый модуль без импорта сцен. Проверить отсутствие обратного импорта из MissionScene в GameConfig.

**Приёмка:** Vite dev стартует; стартовая сцена и миссия открываются; нет ReferenceError.

### PR-02. Browser smoke в CI
Добавить Playwright: загрузка приложения, canvas, стартовая сцена, вход в тестовую миссию. Smoke должен запускать dev/browser path, а не только production build.

**Приёмка:** CI падает, если Phaser canvas или миссия не стартуют; при падении сохраняется артефакт.

## Этап 1. Ввод

### PR-03. Разделить device layout и input capabilities
Убрать размерную эвристику <=800px, не использовать any-pointer:coarse как признак, отключающий мышь. Сохранять мышь на hybrid touch laptop; touch overlay показывать независимо.

**Приёмка:** desktop 1920×1080 и 1280×720; ноутбук touch+mouse; Android landscape; resize/orientationchange.

### PR-04. Разделить UI clicks и combat input
Фильтровать только ЛКМ для desktop fire; suppress context menu на canvas; общий UI consume механизм. Tutorial/skip/pause/settings не меняют aim и не стреляют.

**Приёмка:** RMB/middle click не стреляют; UI clicks не меняют aim и ammo.

### PR-05. Синхронизировать control modes
Выбрать один default. Рекомендация: hybrid/tap+drag как основной, stick оставить альтернативой, поскольку так сейчас описан README. Синхронизировать SettingsService, миграции, README и tutorial; показать keyboard controls на desktop; исправить текст про semi/auto fire.

**Приёмка:** fresh save, мигрированные настройки, каждый режим и tutorial.

### PR-06. Physical Android QA
Проверить multi-touch aim+fire, stick+fire, reload, weapon switch, dodge, pause, pointer cancel, orientation, safe area, audio/haptics и performance. Зафиксировать модель/браузер устройства и результаты.

## Этап 2. Экономика и боевые правила

### PR-07. Run rewards transaction
Хранить kill/wave/mission rewards в runSession и фиксировать один раз в Results. Утвердить выплату при провале.

**Приёмка:** success/failure/abandon/duplicate finish/save migration.

### PR-08. Economy simulations / anti-farm
Симулировать first failure, first clear, repeated Casino farming, East Express clear, boss clear. Сделать completion главным payout, повторный фарм раннего контента ограничить прогрессом/decay.

**Приёмка:** тестовые диапазоны дохода и времени покупки арсенала согласованы с дизайном.

### PR-09. Full weapon damage matrix
Выделить pure function полной формулы: weapon stats, pellets, pellet multiplier, hit zone, enemy modifiers, upgrade level. Утвердить one-shot rule.

**Приёмка:** pistol/SMG/shotgun/rifle × guard/armored/assault/boss × head/body × upgrades.

### PR-10. Ammo, roulette, agent chance
Clamp reserve к cap; показывать реальную intermission refill; заблокированная roulette не расходует патрон; UI agent chance использует тот же service calculation с intel bonus.

## Этап 3. Полная операция

### PR-11. Extraction state machine
После последней волны отдельная фаза эвакуации: objective, время/удержание, прерывание, outcomes success/compromised/failure.

**Приёмка:** final wave не запускает Results автоматически; правильные награды и статистика по исходу.

### PR-12. Mission integration tests
Покрыть start → aim/fire → hit/kill/reward → cover → enemy projectile/dodge → room transition → extraction → results/save.

**Приёмка:** deterministic seeds; минимум success и failure сценарий; E2E artifacts при падении.

## Этап 4. Архитектура

### PR-13. Recoil/reload feedback
Удалить второй recoil decay за кадр; удерживать reload pose, пока идёт перезарядка.

### PR-14. Постепенно разгрузить MissionScene
Порядок: InputAdapter; MissionFlowController; ProjectileSystem/CoverSystem; EnemyDirector; LocationEventController; MissionHUD/TutorialController. Только после E2E; не делать полный rewrite.

## Этап 5. Кампания и повествование

### PR-15. Casino vertical slice
Briefing, tutorial, два зала, один signature event + один modifier, extraction, debrief и последствия. Не добавлять ещё казино-ивенты, пока текущие не приняты.

### PR-16. East Express route
Несколько вагонов/сегментов, реальное продвижение по составу, смена боевых условий, внешний параллакс, extraction. Проверить aim/camera/hitboxes при переходах.

### PR-17. Narrative loop
4–6 коротких beats на операцию: briefing/hook, радиообмен, осложнение, эвакуация, debrief. Результаты side ops/research дают информацию или небольшой эффект в main mission.

### PR-18. Третья локация
Warehouse или Embassy как вертикальный срез: одна уникальная механика, один modifier, один elite/boss, briefing/extraction/debrief. Все пять локаций одновременно не строить.

## Этап 6. Автономия

### PR-19. Assisted agency polish
Оставить существующий dispatchRecommended; улучшить active tabs, шанс с research bonus, историю reports и занятость operatives.

### PR-20. Main mission simulator
Создать детерминированный simulation controller с теми же combat rules: target selection, aim, fire, reload, dodge, items, support. Затем spectator view.

**Приёмка:** подготовленная операция проходит от entry через combat до extraction без input; недостаточная экипировка может привести к поражению; debrief объясняет исход.

## Этап 7. Release hygiene

### PR-21. Docs and handoff
Синхронизировать ROADMAP, MVP_SCOPE, README, RELEASE_NOTES, AI_HANDOFF, GIT_WORKFLOW: save v7, atlas status, актуальный HEAD/task, version policy, genre/platform status.

### PR-22. Protect main / clean branches
Настроить protection и обязательный CI; очистить только проверенные merged/stale branches.

### PR-23. Performance and release profile
Снять FPS/frame time/memory на целевом Android и слабом desktop; проверить aim feedback per-frame, audio, haptics, assets, save migration. Capacitor/Tauri после Web RC.

## Gates

- **A: launch** — dev и build; browser smoke на desktop/mobile.
- **B: controls/combat** — мышь и touch; UI не стреляет; combat rules покрыты тестами.
- **C: complete operation** — briefing → combat → extraction → results/debrief; экономика учитывает исход.
- **D: vertical slice** — Casino с modifier; East Express ощущается rail route; понятная narrative arc.
- **E: endgame** — side operations устойчивы; автономная main operation проходит те же правила.

## Самые первые задачи

1. PR-01/02: устранить TDZ и добавить реальный dev/browser smoke.
2. PR-03/04: исправить desktop/mobile detection и UI/gameplay input.
3. PR-11/12: extraction и полный integration test.
4. Сразу после ввода выполнить PR-05/06 для фактической Android-приёмки.

Не начинать новую feature-ветку, пока текущие P0 gates не закрыты. Не дописывать roadmap задним числом для оправдания scope creep.
