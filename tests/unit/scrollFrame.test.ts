import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onScrollFrame } from "@/lib/scrollFrame";

let frames: FrameRequestCallback[] = [];
const runFrame = () => {
  const due = frames;
  frames = [];
  due.forEach((f) => f(performance.now()));
};

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("onScrollFrame", () => {
  it("runs every read before any write, in one frame per burst of scroll events", () => {
    const log: string[] = [];
    const a = onScrollFrame(
      () => (log.push("read a"), 1),
      (v) => log.push(`write a ${v}`),
    );
    const b = onScrollFrame(
      () => (log.push("read b"), 2),
      (v) => log.push(`write b ${v}`),
    );
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
    expect(frames).toHaveLength(1);
    runFrame();
    expect(log).toEqual(["read a", "read b", "write a 1", "write b 2"]);
    a();
    b();
  });

  it("does nothing until the page scrolls or resizes", () => {
    const read = vi.fn();
    const stop = onScrollFrame(read, () => {});
    runFrame();
    expect(read).not.toHaveBeenCalled();
    stop();
  });

  it("stops listening once the last subscriber leaves", () => {
    const read = vi.fn();
    const stop = onScrollFrame(read, () => {});
    stop();
    stop(); // twice is harmless
    window.dispatchEvent(new Event("scroll"));
    runFrame();
    expect(read).not.toHaveBeenCalled();
  });

  it("skips the write of a subscriber removed by an earlier write in the same frame", () => {
    const writeB = vi.fn();
    let stopB = () => {};
    const stopA = onScrollFrame(
      () => 0,
      () => stopB(),
    );
    stopB = onScrollFrame(() => 0, writeB);
    window.dispatchEvent(new Event("scroll"));
    runFrame();
    expect(writeB).not.toHaveBeenCalled();
    stopA();
  });
});
