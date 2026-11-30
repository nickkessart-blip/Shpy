import { describe, expect, it } from 'vitest';
import { resolveShotPreflight } from './shotPreflight';

const muzzle = { x: 0, y: 100 };
const target = { x: 100, y: 0 };
const blockingCover = [{ x: 40, y: 40, width: 20, height: 20 }];

describe('shot preflight', () => {
  it('rejects an empty magazine before other checks', () => {
    expect(resolveShotPreflight(0, muzzle, target, blockingCover)).toBe('empty-magazine');
  });

  it('rejects a special target behind cover before ammo is spent', () => {
    expect(resolveShotPreflight(5, muzzle, target, blockingCover)).toBe('blocked-by-cover');
  });

  it('allows a special target when the line of fire is clear', () => {
    expect(resolveShotPreflight(5, muzzle, target, [])).toBe('ready');
  });

  it('does not apply the special-target cover check to ordinary shots', () => {
    expect(resolveShotPreflight(5, muzzle, null, blockingCover)).toBe('ready');
  });
});
