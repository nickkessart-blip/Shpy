/** Normalize Phaser's native event wrapper so mouse input stays usable on touch-capable desktops. */
export function isMousePointerEvent(event: unknown): boolean {
  if (typeof event !== 'object' || event === null) return false;
  const candidate = event as { pointerType?: unknown; type?: unknown };
  if (typeof candidate.pointerType === 'string') return candidate.pointerType === 'mouse';
  if (typeof candidate.type === 'string' && candidate.type.startsWith('mouse')) return true;
  return typeof MouseEvent !== 'undefined' && event instanceof MouseEvent;
}
