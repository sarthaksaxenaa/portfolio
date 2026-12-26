"use client";

import { useEffect } from "react";
import { useMotion } from "./MotionProvider";
import { deviceTilt, shotFor } from "@/lib/devices";
import { onScrollFrame } from "@/lib/scrollFrame";

/**
 * Brings the featured-work laptops to life: as each one scrolls through the screen it steps
 * through its project's shots, and it leans toward the cursor (on touch screens, with the
 * scroll). Measuring and updating run in the shared scroll frame (lib/scrollFrame), all reads
 * before any write, and only devices near the screen are touched.
 */
export function Devices() {
  const { enabled } = useMotion();

  useEffect(() => {
    const devices = Array.from(document.querySelectorAll<HTMLElement>("[data-device]"));
    if (!devices.length) return;
    const fine = window.matchMedia("(pointer: fine)").matches;

    // Read: each device's scroll progress, or null when it is far off screen.
    const read = () => {
      const vh = window.innerHeight;
      return devices.map((d) => {
        const r = d.getBoundingClientRect();
        return r.bottom < -vh || r.top > vh * 2 ? null : (vh - r.top) / (vh + r.height);
      });
    };
    // Write: the shot to show and, on touch screens, the scroll-driven lean.
    const write = (progress: (number | null)[]) => {
      devices.forEach((d, i) => {
        const p = progress[i];
        if (p === null) return;
        const shot = String(shotFor(p, Number(d.dataset.shots) || 1));
        if (d.dataset.active !== shot) d.dataset.active = shot; // unchanged: no style invalidation
        if (enabled && !fine) {
          const t = deviceTilt(0.5, Math.min(1, Math.max(0, p)));
          d.style.setProperty("--rx", `${t.rx}deg`);
          d.style.setProperty("--ry", "0deg");
        }
      });
    };

    const onMove = (e: PointerEvent) => {
      if (!enabled || e.pointerType !== "mouse") return;
      const d = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-device]")!;
      const r = d.getBoundingClientRect();
      const t = deviceTilt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      d.style.setProperty("--rx", `${t.rx}deg`);
      d.style.setProperty("--ry", `${t.ry}deg`);
    };
    const onLeave = (e: PointerEvent) => {
      const d = e.currentTarget as HTMLElement;
      d.style.setProperty("--rx", "0deg");
      d.style.setProperty("--ry", "0deg");
    };

    devices.forEach((d) => {
      d.addEventListener("pointermove", onMove);
      d.addEventListener("pointerleave", onLeave);
    });
    write(read());
    const stop = onScrollFrame(read, write);
    return () => {
      stop();
      devices.forEach((d) => {
        d.removeEventListener("pointermove", onMove);
        d.removeEventListener("pointerleave", onLeave);
      });
    };
  }, [enabled]);

  return null;
}
