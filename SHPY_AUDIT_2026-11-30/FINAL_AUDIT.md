# SHPY — итоговый объединённый аудит (30.11.2026)

- Проверенная ветка: `main`
- Проверенный HEAD: `719b8c88419b5373ad7bc91321fe1c7ee1509fe5`
- Внешний аудит: `SHPY_AUDIT_2026-11-26/` в PR #47
- PR #47: открыт; head на начало сверки `52c80818508b0e78e7500ce1caa2fe0212d30838`
- Полная HTML/Markdown версия и производственный план приложены к этому чату.

## Итог

Текущая проблема SHPY не в отсутствии игровых фич, а в незавершённом основном цикле и слабой интеграционной приёмке. Сначала нужно сделать надёжный запуск, исправить ввод, довести одну операцию до эвакуации и покрыть сквозные сценарии. Новые локации и дополнительные события до этого не приоритетны.

## P0 — блокеры

1. **Dev startup / TDZ.** `GameConfig.ts` импортирует сцены, а `MissionScene.ts` читает `GAME_WIDTH` на уровне модуля. Это опасный ESM-цикл. Внешний аудит сообщает о воспроизведённом `Cannot access 'GAME_WIDTH' before initialization`; повторный локальный запуск в этой проверке не выполнялся. Вынести размеры игры в независимый модуль. Добавить Vite+browser smoke в CI.
2. **Desktop ошибочно становится mobile.** В `MissionScene.ts` условие включает mobile при `min(innerWidth, innerHeight) <= 800`; `hasTouchInput()` считает также `any-pointer: coarse`. Внешний Playwright JSON показывает 1280×720 как mobile и неподвижный aim. Мышь должна оставаться доступной на гибридных устройствах; размер окна не должен определять устройство.
3. **Нет эвакуации.** После последней волны `updateWaveFlow()` вызывает `finishMission(true)`. Mission data не содержит extraction state. Добавить отдельную фазу выхода и исходы success/compromised/failure.
4. **Нет сквозной приёмки.** CI делает typecheck/tests/lint/build и проверки атласов, но не запускает Vite и не проходит браузерную миссию. Добавить Playwright smoke/E2E.
5. **Физический Android QA не подтверждён.** Нужна ручная проверка multi-touch, aim/fire, reload, pause, dodge, ориентации, safe area, звука, вибрации и производительности.

## P1 — серьёзные проблемы

6. **Экономика провала.** `award()` сразу пишет kill/wave rewards в save; `finishMission(false)` их не откатывает. Награды забега должны накапливаться временно и фиксироваться при Results; добавить политику провала и антифарм. Внешние цифры $350/мин и 45 минут до полного арсенала использовать как гипотезы для симуляций, не как абсолют.
7. **RMB и клики по UI.** Общий `pointerdown` не фильтрует `pointer.button`; canvas не подавляет context menu. Туториал использует `stopPropagation()`, но общий listener сцены остаётся. Сделать единый input-consume слой; UI click не должен менять aim или стрелять. Закрыть E2E.
8. **Схема управления противоречива.** Код default = `stick`, README описывает hybrid/tap+drag, tutorial всегда инструктирует про stick. Выбрать один default и синхронизировать README, настройки, миграцию и tutorial.
9. **Android-настройки на desktop.** `SettingsScene` всегда показывает touch scheme/sensitivity. Спрятать Android-only блок на desktop, добавить desktop bindings. Подпись про автоматическую очередь не подходит стартовому semi-пистолету.
10. **Неполный тест one-shot.** Внешний отчёт ошибочно говорит, что проверяется только pistol: тест перебирает все 4 оружия, но сравнивает только базовый урон без pellet count, pellet multiplier, head multiplier и архетипных модификаторов. Проверить полную формулу для каждого оружия и врага; утвердить желаемый headshot-инвариант.
11. **Шанс агентов в UI занижен.** `ComputerScene` не добавляет `intelNetwork * 5`, тогда как `AgentService.dispatch()` добавляет. Использовать единый метод сервиса.
12. **Боезапас выше лимита.** Между комнатами `reserve += supply` без clamp; тост всегда обещает +48, хотя оружие пополняется на разные значения. Clamp и показывать фактическую добавку.
13. **Заблокированная рулетка расходует патрон.** Расход и shot count происходят до проверки cover/LOS. Проверить блокировку до списания.
14. **Кампания и история неполны.** В каталоге две локации и три сцены; East Express — один вагон. Это незакрытая цель кампании, не автоматический MVP-блокер. Завершить Casino и многосегментный rail route до третьей локации.
15. **Main-op autonomy отсутствует.** Побочный `dispatchRecommended()` уже реализован; отсутствует автономный director основной операции от входа до эвакуации.
16. **MissionScene монолит.** В проверенном `main` около 134 821 байта / 2 740 строк. Разбивать постепенно после E2E, не переписывать целиком.

## P2 — UX и документация

17. Loadout active tab не обновляет подсветку; Computer tabs не показывают выбранное состояние.
18. `parallaxEnabled` сохраняется, но не читается в MissionScene; UX spec говорит, что параллакс должен оставаться частью визуального стиля, а не обычным toggle.
19. Recoil decay выполняется дважды за update; reload pose исчезает примерно за 222 мс при более длинном reload.
20. Mobile touch sizing/safe-area/stick knob требуют физической приёмки. Один JSON показывает pause около 43.9 CSS px; не считать это универсальной оценкой для всех телефонов.
21. Aim feedback пересчитывается в `drawEffects` каждый кадр. Это нагрузочный риск, но FPS-падение не измерено.
22. OperationsScene дважды показывает склад контрабандистов и hardcodes Express unlock level.
23. Docs drift: SaveService schema v7 vs ROADMAP v6; противоречие atlas status в ROADMAP; AI_HANDOFF сообщает старую задачу/HEAD; README/package version всё ещё 0.1.0 при более поздних release notes.
24. Web-only release: APK/Tauri installers пока не создавались. Публичность исходников — отдельное решение по IP. Main показывался как unprotected; настроить защиту и чистить устаревшие ветки.

## Сравнение и коррекция внешнего аудита

**Объединены как один пункт:** extraction, Android QA, E2E, MissionScene size, неполная кампания/rail-route, отсутствие main-op autonomy, performance profiling, docs drift.

**Оставлены уникальные находки внешнего аудита:** TDZ, desktop/mobile misclassification, RMB/UI input, economy exploit, weapon damage coverage, agent chance, ammo clamp/toast, blocked roulette, tab states, parallax toggle, duplicate recoil decay, reload pose и OperationsScene duplicate.

**Исправлены неточности:**
- MissionScene в текущем main: ~134 821 байт / 2 740 строк, а не 137 560 / 2 614.
- One-shot test перебирает 4 оружия, но не учитывает полную формулу урона.
- Side-operation auto-dispatch существует; отсутствует автономный бой основной миссии.
- `MUZZLE` — chest-level aim point для вражеского прицеливания, не muzzle игрока. Рекомендация заменить его на `getWeaponMuzzle()` неверна.
- Playwright JSON прогоны различаются по режимам и условиям. Не объединять их в одно универсальное утверждение.
- $/min и время до покупки арсенала требуют новых баланс-симуляций.

## Верификация

На 30.11 сверены исходники и документы `main @ 719b8c8`, текст внешнего отчёта, subagent reports и JSON measurements из PR #47. В этой проверке не запускались npm-команды, локальный Vite, новый Playwright run, физический Android и FPS profiler. Внешний отчёт сообщает о прохождении typecheck, 151 теста, lint и build 26.11; это не повторный прогон текущей проверки.
