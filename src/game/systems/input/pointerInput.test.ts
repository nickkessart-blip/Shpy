import { describe, expect, it } from 'vitest';
import { isMousePointerEvent } from './pointerInput';

describe('isMousePointerEvent', () => {
  it('recognizes pointer events by their explicit device type', () => {
    expect(isMousePointerEvent({ pointerType: 'mouse' })).toBe(true);
    expect(isMousePointerEvent({ pointerType: 'touch' })).toBe(false);
    expect(isMousePointerEvent({ pointerType: 'pen' })).toBe(false);
  });

  it('recognizes legacy mouse events and rejects touch events', () => {
    expect(isMousePointerEvent({ type: 'mousedown' })).toBe(true);
    expect(isMousePointerEvent({ type: 'mousemove' })).toBe(true);
    expect(isMousePointerEvent({ type: 'touchstart' })).toBe(false);
    expect(isMousePointerEvent(null)).toBe(false);
  });
});
