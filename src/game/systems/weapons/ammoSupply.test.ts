import { describe, expect, it } from 'vitest';
import { applyReserveAmmoSupply } from './ammoSupply';

describe('intermission reserve ammo supply', () => {
  it('grants the full supply while below capacity', () => {
    expect(applyReserveAmmoSupply(40, 120, 48)).toEqual({ reserve: 88, granted: 48 });
  });

  it('clamps a partial grant at the weapon reserve capacity', () => {
    expect(applyReserveAmmoSupply(110, 120, 48)).toEqual({ reserve: 120, granted: 10 });
  });

  it('does not grant more ammo when reserve is already full', () => {
    expect(applyReserveAmmoSupply(120, 120, 48)).toEqual({ reserve: 120, granted: 0 });
  });

  it('normalizes negative and non-finite inputs safely', () => {
    expect(applyReserveAmmoSupply(-5, 120, -10)).toEqual({ reserve: 0, granted: 0 });
    expect(applyReserveAmmoSupply(Number.NaN, Number.NaN, Number.POSITIVE_INFINITY))
      .toEqual({ reserve: 0, granted: 0 });
  });

  it('uses the specific capacity of each weapon rather than a shared global cap', () => {
    expect(applyReserveAmmoSupply(40, 45, 15)).toEqual({ reserve: 45, granted: 5 });
    expect(applyReserveAmmoSupply(100, 180, 48)).toEqual({ reserve: 148, granted: 48 });
  });
});
