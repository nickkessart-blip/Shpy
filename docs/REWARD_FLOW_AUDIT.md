# SHPY — Mission reward flow audit

Date: 2026-11-30
Scope: current implementation only. This document records observed behavior; it does not approve a new economy rule.

## Current behavior

| Event | Persisted immediately? | Result |
|---|---:|---|
| Enemy kill | Yes | Kill XP and dollars are added through `SaveService.addProgress`. |
| Wave cleared | Yes | Wave XP and dollars are added through the same path. |
| Final mission success | Yes | Mission-completion XP and dollars are added once in `finishMission(true)`. |
| Player defeat | No new completion bonus | Earlier kill/wave rewards remain saved; `finishMission(false)` still creates a failure result. |
| Abandon | No explicit in-game action exists | Closing/reloading the tab cannot roll back already persisted kill/wave rewards. |

## Source path

1. `MissionScene.award(accountXp, dollars)` increments run-local counters and calls `saveService.addProgress(accountXp, dollars)` immediately.
2. `SaveService.addProgress` loads the save, adds non-negative normalized XP/cash, normalizes loadout unlocks and writes the save.
3. `MissionScene.finishMission(success)` is guarded by `resultSent`, awards the mission-completion bonus only on success, creates `runSession.result` and opens Results.
4. `ResultsScene` displays the run-local result and reads the already-persisted balance from SaveService.
5. `runSession.result` is in-memory session state; it is not a resumable mission journal. Save schema remains v7.

## Consequences and risks

- The current model is **partial credit**: kill/wave rewards survive a failed operation, while the completion bonus requires success.
- There is no separate abandon flow or abandon button in the current pause UI. Browser/tab closure behaves like an unreported interruption, not a transactional rollback.
- A storage failure falls back to volatile in-memory progress and warns that it will be lost when the page closes.
- Because rewards are committed incrementally, a future rollback/refund model would require an explicit transaction journal or deferred settlement. It must not be added as a small change to `finishMission`.

## Recommended next decision

Before adding an abandon action or changing failure rewards, decide whether the intended rule is:
- retain all earned kill/wave rewards on failure and abandon;
- retain rewards on failure but apply a separate abandon penalty; or
- defer all rewards until the result screen and settle according to outcome.

The current implementation corresponds to the first option for failure and accidental tab closure, but explicit abandon UX is not implemented. No save schema, reward rule or balance value was changed by this audit.
