/**
 * Turns a portrait image into particle targets: brighter areas get more particles, so the face
 * reads as dense light and the dark background stays empty.
 * Pure (works on raw RGBA bytes) so it can be tested without a browser.
 */

/**
 * Greyscale source for the particles: the original photo's tones with the background removed
 * (masked by the halftone cut-out) and contrast stretched, so features like the glasses survive.
 */
export const PORTRAIT_SRC = "/portrait-particles.webp";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** Relative luminance (0–1) of every pixel in an RGBA buffer. */
export function luminance(rgba: ArrayLike<number>, width: number, height: number): Float32Array {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    const r = rgba[i * 4] / 255;
    const g = rgba[i * 4 + 1] / 255;
    const b = rgba[i * 4 + 2] / 255;
    const a = rgba[i * 4 + 3] / 255;
    out[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) * a;
  }
  return out;
}

/**
 * `count` points as [x, y, brightness] triples. x and y are centred on the image: y runs
 * -0.5 (bottom) to 0.5 (top) and x keeps the image's aspect ratio. Pixels darker than
 * `floor` never get a particle; above it the density grows with brightness to the power `gamma`.
 *
 * How: the lit area is cut into a grid sized so that about `count` cells come out lit, each
 * cell's tone is quantised to on/off with Floyd–Steinberg error diffusion (serpentine), and
 * every lit cell gets one particle jittered inside it. Unlike drawing pixels at random, error
 * diffusion never lets two particles clump while leaving a gap next to them, which is what
 * makes edges like the glasses and the jaw read clearly. The result is shuffled, so drawing
 * only the first N particles (adaptive quality) is still an even sample of the whole face.
 */
export function samplePortrait(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
  count: number,
  { floor = 0.12, gamma = 1.4, seed = 17 }: { floor?: number; gamma?: number; seed?: number } = {},
): Float32Array {
  const out = new Float32Array(count * 3);
  if (width <= 0 || height <= 0 || count <= 0) return out;
  const lum = luminance(rgba, width, height);

  // Tone: how much light each pixel asks for, 0 below the floor. Ink: the total.
  const tone = new Float32Array(lum.length);
  let ink = 0;
  let bx0 = width;
  let by0 = height;
  let bx1 = 0;
  let by1 = 0;
  for (let i = 0; i < lum.length; i++) {
    if (lum[i] <= floor) continue;
    const t = ((lum[i] - floor) / (1 - floor)) ** gamma;
    tone[i] = t;
    ink += t;
    const x = i % width;
    const y = (i / width) | 0;
    if (x < bx0) bx0 = x;
    if (x >= bx1) bx1 = x + 1;
    if (y < by0) by0 = y;
    if (y >= by1) by1 = y + 1;
  }
  if (ink === 0) return out; // a black image: every particle waits at the centre

  // Grid over the lit area only, sized so ~10% more cells than needed come out lit: the pick
  // below then thins evenly instead of repeating cells.
  const scale = Math.sqrt((count * 1.1) / ink);
  const gw = Math.max(1, Math.round((bx1 - bx0) * scale));
  const gh = Math.max(1, Math.round((by1 - by0) * scale));
  const cellW = (bx1 - bx0) / gw;
  const cellH = (by1 - by0) / gh;
  const cells = gw * gh;
  const base = new Float32Array(cells); // the cell's own tone
  const cxs = new Float32Array(cells); // where its particle sits before jitter (pixel units)
  const cys = new Float32Array(cells);
  const at = (x: number, y: number) => tone[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];

  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const g = gy * gw + gx;
      const cx = bx0 + (gx + 0.5) * cellW;
      const cy = by0 + (gy + 0.5) * cellH;
      if (cellW <= 1 && cellH <= 1) {
        // More cells than pixels: read the tone under the cell's centre, smoothly (bilinear),
        // so neighbouring cells inside one pixel don't all get the same value (a visible lattice).
        cxs[g] = cx;
        cys[g] = cy;
        if (at(cx | 0, cy | 0) === 0) continue; // keep the outline exact: dark stays dark
        const fx = cx - 0.5;
        const fy = cy - 0.5;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        base[g] =
          at(x0, y0) * (1 - tx) * (1 - ty) + at(x0 + 1, y0) * tx * (1 - ty) + at(x0, y0 + 1) * (1 - tx) * ty + at(x0 + 1, y0 + 1) * tx * ty;
      } else {
        // Fewer cells than pixels: average the cell's pixels and aim at their bright centre.
        const x0 = Math.floor(bx0 + gx * cellW);
        const x1 = Math.max(x0 + 1, Math.floor(bx0 + (gx + 1) * cellW));
        const y0 = Math.floor(by0 + gy * cellH);
        const y1 = Math.max(y0 + 1, Math.floor(by0 + (gy + 1) * cellH));
        let sum = 0;
        let sx = 0;
        let sy = 0;
        for (let y = y0; y < y1 && y < height; y++)
          for (let x = x0; x < x1 && x < width; x++) {
            const t = tone[y * width + x];
            sum += t;
            sx += t * (x + 0.5);
            sy += t * (y + 0.5);
          }
        const n = (x1 - x0) * (y1 - y0);
        base[g] = sum / n;
        cxs[g] = sum > 0 ? sx / sum : cx;
        cys[g] = sum > 0 ? sy / sum : cy;
      }
    }
  }

  // Floyd–Steinberg, serpentine. Error only flows between cells that have light of their own,
  // so it can never push a particle onto the background.
  const v = Float32Array.from(base);
  const lit: number[] = [];
  for (let gy = 0; gy < gh; gy++) {
    const ltr = gy % 2 === 0;
    for (let k = 0; k < gw; k++) {
      const gx = ltr ? k : gw - 1 - k;
      const g = gy * gw + gx;
      if (base[g] === 0) continue;
      const on = v[g] >= 0.5 ? 1 : 0;
      if (on) lit.push(g);
      const err = v[g] - on;
      const ahead = ltr ? 1 : -1;
      const spread = (dx: number, dy: number, w: number) => {
        const x = gx + dx;
        const y = gy + dy;
        if (x < 0 || x >= gw || y >= gh) return;
        const n = y * gw + x;
        if (base[n] > 0) v[n] += err * w;
      };
      spread(ahead, 0, 0.4375);
      spread(-ahead, 1, 0.1875);
      spread(0, 1, 0.3125);
      spread(ahead, 1, 0.0625);
    }
  }
  if (!lit.length) {
    // Too few particles for any cell to reach 0.5: put them where the image is brightest.
    let best = 0;
    for (let g = 1; g < cells; g++) if (base[g] > base[best]) best = g;
    lit.push(best);
  }

  // Exactly `count` cells, picked evenly from the lit ones, then shuffled (deterministically,
  // so the portrait is the same on every visit).
  const pick = new Int32Array(count);
  for (let p = 0; p < count; p++) pick[p] = lit[Math.floor((p * lit.length) / count)];
  const rand = rng(seed);
  for (let p = count - 1; p > 0; p--) {
    const q = Math.floor(rand() * (p + 1));
    const t = pick[p];
    pick[p] = pick[q];
    pick[q] = t;
  }

  const aspect = width / height;
  for (let p = 0; p < count; p++) {
    const g = pick[p];
    // Jitter inside the cell so particles never sit on a visible grid; a jitter that would land
    // on a dark pixel falls back to the cell's own centre.
    let px = cxs[g] + (rand() - 0.5) * 0.95 * cellW;
    let py = cys[g] + (rand() - 0.5) * 0.95 * cellH;
    let ix = Math.floor(px);
    let iy = Math.floor(py);
    if (ix < 0 || iy < 0 || ix >= width || iy >= height || tone[iy * width + ix] === 0) {
      px = cxs[g];
      py = cys[g];
      ix = Math.min(width - 1, Math.floor(px));
      iy = Math.min(height - 1, Math.floor(py));
    }
    out[p * 3] = (px / width - 0.5) * aspect;
    out[p * 3 + 1] = 0.5 - py / height;
    out[p * 3 + 2] = lum[iy * width + ix];
  }
  return out;
}

/** Eased, per-particle progress of the burst: early seeds leave the dot first. */
export function burstProgress(intro: number, seed: number): number {
  const t = Math.min(1, Math.max(0, intro * 1.6 - seed * 0.6));
  return 1 - (1 - t) ** 3;
}
