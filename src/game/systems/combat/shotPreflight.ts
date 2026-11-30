import { isShotBlocked, type Point, type Rect } from './combatMath';

export type ShotPreflightResult = 'ready' | 'empty-magazine' | 'blocked-by-cover';

/**
 * Resolve all checks that can reject a shot before the caller spends ammo,
 * starts cooldown, advances tutorial state or plays firing feedback.
 */
export function resolveShotPreflight(
  magazine: number,
  muzzle: Point,
  specialTarget: Point | null,
  covers: readonly Rect[],
): ShotPreflightResult {
  if (magazine <= 0) return 'empty-magazine';
  if (specialTarget && isShotBlocked(muzzle, specialTarget, covers)) return 'blocked-by-cover';
  return 'ready';
}
