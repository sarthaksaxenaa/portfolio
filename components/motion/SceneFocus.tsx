"use client";

import { useEffect } from "react";
import { focusAt } from "@/lib/sceneFocus";
import { SCENE_FOCUS_EVENT } from "@/lib/sceneEvents";
import { onScrollFrame } from "@/lib/scrollFrame";

/** Tells the particle scene which demo panel ([data-scene]) is on show, once per change. */
export function SceneFocus() {
  useEffect(() => {
    const panels = [...document.querySelectorAll<HTMLElement>("[data-scene]")];
    let current: string | null = null;
    const read = () =>
      focusAt(
        panels.map((p) => {
          const r = p.getBoundingClientRect();
          return { id: p.dataset.scene!, top: r.top, bottom: r.bottom };
        }),
        window.innerHeight,
      );
    const write = (next: string | null) => {
      if (next === current) return;
      current = next;
      window.dispatchEvent(new CustomEvent(SCENE_FOCUS_EVENT, { detail: next }));
    };
    write(read());
    const stop = onScrollFrame(read, write);
    return () => {
      stop();
      if (current !== null) window.dispatchEvent(new CustomEvent(SCENE_FOCUS_EVENT, { detail: null }));
    };
  }, []);
  return null;
}
