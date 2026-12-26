import { describe, expect, it } from "vitest";
import { LEVELS, PAUSE_MS, SAMPLE_FRAMES, SLOW_FRAME_MS, nextLevel } from "@/lib/frameGovernor";

const frames = (ms: number, n = SAMPLE_FRAMES) => Array.from({ length: n }, () => ms);

describe("frame governor", () => {
  it("keeps full quality on a device that holds 60 fps", () => {
    expect(nextLevel(0, frames(16.7))).toBe(0);
  });

  it("steps down one level at a time when frames are slow", () => {
    expect(nextLevel(0, frames(40))).toBe(1);
    expect(nextLevel(1, frames(40))).toBe(2);
  });

  it("judges by the median, so a few hitches don't cost quality", () => {
    const mostlyFast = [...frames(16, 50), ...frames(120, 10)];
    expect(nextLevel(0, mostlyFast)).toBe(0);
  });

  it("ignores pauses (hidden tab, debugger) instead of reading them as slowness", () => {
    expect(nextLevel(0, frames(PAUSE_MS + 500))).toBe(0);
    expect(nextLevel(0, [...frames(16, 20), ...frames(1000, 40)])).toBe(0);
  });

  it("never steps up, and stops at the lowest level", () => {
    expect(nextLevel(2, frames(8))).toBe(2);
    const last = LEVELS.length - 1;
    expect(nextLevel(last, frames(100))).toBe(last);
  });

  it("treats the threshold itself as fine", () => {
    expect(nextLevel(0, frames(SLOW_FRAME_MS))).toBe(0);
  });

  it("levels only ever get cheaper", () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].dprScale * LEVELS[i].dprScale * LEVELS[i].drawFraction).toBeLessThan(
        LEVELS[i - 1].dprScale * LEVELS[i - 1].dprScale * LEVELS[i - 1].drawFraction,
      );
    }
  });
});
