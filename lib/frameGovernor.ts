/**
 * Adaptive quality for the particle scene. The device tier is a guess made before anything is
 * drawn; real frame times are the truth. If this device keeps missing frames, step down: first
 * render fewer pixels (cheap to lose, the points are soft), then draw fewer particles (the
 * portrait sample is shuffled, so any prefix is still an even face).
 *
 * It only ever steps down. Stepping back up invites oscillation (fast at low quality → raise →
 * slow → lower ...), which looks worse than either level.
 */

export type QualityLevel = { dprScale: number; drawFraction: number };

export const LEVELS: readonly QualityLevel[] = [
  { dprScale: 1, drawFraction: 1 },
  { dprScale: 0.75, drawFraction: 1 },
  { dprScale: 0.5, drawFraction: 1 },
  { dprScale: 0.5, drawFraction: 0.75 },
  { dprScale: 0.5, drawFraction: 0.55 },
];

/** Frames per decision: about a second at 60 fps. */
export const SAMPLE_FRAMES = 60;
/** A frame slower than this (40 fps) counts as slow. */
export const SLOW_FRAME_MS = 25;
/** Longer gaps are the tab being hidden or the page being busy elsewhere, not rendering. */
export const PAUSE_MS = 250;

/** The level to use after a window of frame times (ms). */
export function nextLevel(level: number, frameMs: readonly number[]): number {
  if (level >= LEVELS.length - 1) return level;
  const real = frameMs.filter((ms) => ms > 0 && ms < PAUSE_MS).sort((a, b) => a - b);
  // Mostly pauses (a background tab, a debugger): no evidence either way.
  if (real.length < frameMs.length * 0.75 || real.length === 0) return level;
  const median = real[real.length >> 1];
  return median > SLOW_FRAME_MS ? level + 1 : level;
}
