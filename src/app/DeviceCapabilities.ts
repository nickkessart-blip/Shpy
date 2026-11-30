/** Detect touch capability without importing the Phaser game/scene registry. */
export function hasTouchInput(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer = typeof window.matchMedia === 'function'
    && (window.matchMedia('(pointer: coarse)').matches
      || window.matchMedia('(any-pointer: coarse)').matches);
  return 'ontouchstart' in window
    || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
    || coarsePointer;
}
