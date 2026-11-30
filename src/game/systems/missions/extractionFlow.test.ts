import { describe, expect, it } from 'vitest';
import { advanceExtraction, EXTRACTION_DURATION_MS } from './extractionFlow';

describe('final extraction flow', () => {
  it('keeps extraction active until the full exit sequence elapses', () => {
    expect(advanceExtraction('active', EXTRACTION_DURATION_MS, 2500))
      .toEqual({ state: 'active', remainingMs: 3500 });
  });

  it('completes exactly when the remaining duration reaches zero', () => {
    expect(advanceExtraction('active', 1200, 1200))
      .toEqual({ state: 'complete', remainingMs: 0 });
  });

  it('clamps a large frame delta and never returns negative time', () => {
    expect(advanceExtraction('active', 500, 5000))
      .toEqual({ state: 'complete', remainingMs: 0 });
  });

  it('does not complete before extraction has started', () => {
    expect(advanceExtraction('idle', EXTRACTION_DURATION_MS, 9000))
      .toEqual({ state: 'idle', remainingMs: EXTRACTION_DURATION_MS });
  });

  it('does not restart or re-complete an already completed extraction', () => {
    expect(advanceExtraction('complete', 0, 1000))
      .toEqual({ state: 'complete', remainingMs: 0 });
  });

  it('ignores negative and non-finite frame deltas safely', () => {
    expect(advanceExtraction('active', 1000, -50))
      .toEqual({ state: 'active', remainingMs: 1000 });
    expect(advanceExtraction('active', 1000, Number.NaN))
      .toEqual({ state: 'active', remainingMs: 1000 });
  });
});
