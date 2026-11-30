export interface ReserveAmmoSupplyResult {
  reserve: number;
  granted: number;
}

/** Add a between-sector ammo grant without ever exceeding the weapon's reserve capacity. */
export function applyReserveAmmoSupply(
  currentReserve: number,
  maxReserve: number,
  requestedSupply: number,
): ReserveAmmoSupplyResult {
  const capacity = Math.max(0, Math.floor(Number.isFinite(maxReserve) ? maxReserve : 0));
  const current = Math.min(capacity,
    Math.max(0, Math.floor(Number.isFinite(currentReserve) ? currentReserve : 0)));
  const grant = Math.max(0, Math.floor(Number.isFinite(requestedSupply) ? requestedSupply : 0));
  const reserve = Math.min(capacity, current + grant);
  return { reserve, granted: reserve - current };
}
