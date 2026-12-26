/**
 * One shared animation frame for everything that reacts to scroll position.
 *
 * Several components measure the page on scroll (getBoundingClientRect) and then change it
 * (attributes, styles, events). If each runs in its own requestAnimationFrame, one component's
 * write invalidates layout and the next one's read forces the browser to recompute it, every
 * frame: layout thrashing. Here every subscriber's read runs first, then every write, so a
 * scroll frame costs at most one layout. (The same idea as the fastdom library.)
 *
 * Listeners are added with the first subscriber and removed with the last.
 */

type Job = { read: () => unknown; write: (value: never) => void };

const jobs = new Set<Job>();
let raf = 0;

function flush() {
  raf = 0;
  const list = [...jobs];
  const values = list.map((j) => j.read());
  list.forEach((j, i) => {
    if (jobs.has(j)) j.write(values[i] as never); // skip a job unsubscribed by an earlier write
  });
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(flush);
}

/**
 * Calls `read` (measure only) then `write` (change only) on the next frame after any scroll or
 * resize, batched with every other subscriber. Returns an unsubscribe function.
 * Callers that need the page right away run `write(read())` themselves once.
 */
export function onScrollFrame<T>(read: () => T, write: (value: T) => void): () => void {
  const job: Job = { read, write: write as (value: never) => void };
  if (jobs.size === 0) {
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
  }
  jobs.add(job);
  return () => {
    if (!jobs.delete(job) || jobs.size > 0) return;
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    cancelAnimationFrame(raf);
    raf = 0;
  };
}
