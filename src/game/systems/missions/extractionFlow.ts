export const EXTRACTION_DURATION_MS = 6000;

export type ExtractionState = 'idle' | 'active' | 'complete';

export interface ExtractionProgress {
  state: ExtractionState;
  remainingMs: number;
}

/** Advance the final evacuation corridor without allowing duplicate completion. */
export function advanceExtraction(
  state: ExtractionState,
  remainingMs: number,
  deltaMs: number,
): ExtractionProgress {
  if (state !== 'active') {
    return { state, remainingMs: state === 'complete' ? 0 : Math.max(0, remainingMs) };
  }

  const safeRemaining = Math.max(0, Number.isFinite(remainingMs) ? remainingMs : 0);
  const safeDelta = Math.max(0, Number.isFinite(deltaMs) ? deltaMs : 0);
  const nextRemaining = Math.max(0, safeRemaining - safeDelta);
  return {
    state: nextRemaining === 0 ? 'complete' : 'active',
    remainingMs: nextRemaining,
  };
}
