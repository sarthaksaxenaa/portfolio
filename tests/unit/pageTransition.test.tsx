import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ARRIVED_ATTR,
  afterFirstRender,
  MORPH_NAME,
  arrivedTarget,
  morphSlug,
  onScreen,
  pageTransitionBootScript,
} from "@/lib/pageTransition";
import CaseStudyPage from "@/app/work/[slug]/page";
import { Work } from "@/components/chapters/Work";

const root = document.documentElement;
const ORIGIN = window.location.origin;

describe("morphSlug: which project title carries over a navigation", () => {
  it("home → a case study morphs that project's title", () => {
    expect(morphSlug("/", "/work/rideshare")).toBe("rideshare");
    expect(morphSlug("/", "/work/carenexus/")).toBe("carenexus");
  });

  it("a case study → home (any section) morphs it back", () => {
    expect(morphSlug("/work/carenexus", "/")).toBe("carenexus");
  });

  it("a case study → the next one morphs the next project's title", () => {
    expect(morphSlug("/work/rideshare", "/work/carenexus")).toBe("carenexus");
  });

  it("nothing morphs for unknown pages, the same page, or pages outside the pair", () => {
    expect(morphSlug("/", "/work/skillmatrix")).toBeNull();
    expect(morphSlug("/work/rideshare", "/work/rideshare")).toBeNull();
    expect(morphSlug("/", "/")).toBeNull();
    expect(morphSlug("/missing", "/work/rideshare")).toBeNull();
    expect(morphSlug("/work/rideshare", "/missing")).toBeNull();
  });
});

describe("onScreen", () => {
  it("is true only when some of the box is inside the viewport", () => {
    expect(onScreen({ top: 100, bottom: 200 }, 800)).toBe(true);
    expect(onScreen({ top: -50, bottom: 20 }, 800)).toBe(true);
    expect(onScreen({ top: -300, bottom: -10 }, 800)).toBe(false);
    expect(onScreen({ top: 820, bottom: 900 }, 800)).toBe(false);
  });
});

/** A pageswap/pagereveal stand-in: jsdom has neither event nor ViewTransition. */
function vtEvent(type: "pageswap" | "pagereveal", init: { to?: string; withTransition?: boolean } = {}) {
  let done!: () => void;
  const finished = new Promise<void>((r) => (done = r));
  const ev = new Event(type) as Event & Record<string, unknown>;
  ev.viewTransition = init.withTransition === false ? null : { finished, ready: finished, skipTransition() {} };
  if (init.to) ev.activation = { entry: { url: ORIGIN + init.to }, from: null, navigationType: "push" };
  return { ev, done };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function mount(html: string, path: string) {
  window.history.replaceState({}, "", path);
  document.body.innerHTML = html;
}

describe("page transition boot script", () => {
  const listeners: [string, EventListener][] = [];
  const realAdd = window.addEventListener.bind(window);

  beforeEach(() => {
    root.removeAttribute(ARRIVED_ATTR);
    root.removeAttribute("data-preload");
    // Track listeners so each test starts clean.
    window.addEventListener = ((t: string, l: EventListener, o?: unknown) => {
      listeners.push([t, l]);
      realAdd(t, l, o as AddEventListenerOptions);
    }) as typeof window.addEventListener;
    new Function(pageTransitionBootScript)();
    window.addEventListener = realAdd;
  });

  afterEach(() => {
    for (const [t, l] of listeners.splice(0)) window.removeEventListener(t, l);
    document.body.innerHTML = "";
    window.history.replaceState({}, "", "/");
    Object.defineProperty(document, "referrer", { value: "", configurable: true });
  });

  it("names the clicked project's title on the old page, then clears it", async () => {
    mount('<span data-vt-title="rideshare">R</span><span data-vt-title="carenexus">C</span>', "/");
    const el = document.querySelector<HTMLElement>('[data-vt-title="rideshare"]')!;
    el.getBoundingClientRect = () => ({ top: 100, bottom: 160 }) as DOMRect;
    const { ev, done } = vtEvent("pageswap", { to: "/work/rideshare" });
    window.dispatchEvent(ev);
    expect(el.style.viewTransitionName).toBe(MORPH_NAME);
    expect(document.querySelector<HTMLElement>('[data-vt-title="carenexus"]')!.style.viewTransitionName).toBe("");
    done();
    await flush();
    expect(el.style.viewTransitionName).toBe(""); // a page restored from the back/forward cache is clean
  });

  it("leaves an off-screen title out, so it never flies in from outside the view", () => {
    mount('<span data-vt-title="rideshare">R</span>', "/");
    const el = document.querySelector<HTMLElement>("[data-vt-title]")!;
    el.getBoundingClientRect = () => ({ top: -400, bottom: -300 }) as DOMRect;
    window.dispatchEvent(vtEvent("pageswap", { to: "/work/rideshare" }).ev);
    expect(el.style.viewTransitionName).toBe("");
  });

  it("does nothing when the browser runs no transition (reduced motion, no support)", () => {
    mount('<span data-vt-title="rideshare">R</span>', "/");
    const el = document.querySelector<HTMLElement>("[data-vt-title]")!;
    el.getBoundingClientRect = () => ({ top: 100, bottom: 160 }) as DOMRect;
    window.dispatchEvent(vtEvent("pageswap", { to: "/work/rideshare", withTransition: false }).ev);
    expect(el.style.viewTransitionName).toBe("");
  });

  it("names the title on the new page and marks the arrival, using the referrer without NavigationActivation", async () => {
    mount('<h1 data-vt-title="carenexus" data-split>CareNexus</h1>', "/work/carenexus");
    Object.defineProperty(document, "referrer", { value: ORIGIN + "/#work", configurable: true });
    const { ev, done } = vtEvent("pagereveal");
    window.dispatchEvent(ev);
    const h1 = document.querySelector<HTMLElement>("h1")!;
    expect(h1.style.viewTransitionName).toBe(MORPH_NAME);
    expect(root.getAttribute(ARRIVED_ATTR)).toBe("carenexus");
    done();
    await flush();
    expect(h1.style.viewTransitionName).toBe("");
    expect(root.getAttribute(ARRIVED_ATTR)).toBe("carenexus"); // keeps the reveal from replaying
  });

  it("skips the morph into the home page while the first-visit opening is about to play", () => {
    mount('<span data-vt-title="rideshare">R</span>', "/");
    root.setAttribute("data-preload", "on");
    Object.defineProperty(document, "referrer", { value: ORIGIN + "/work/rideshare", configurable: true });
    window.dispatchEvent(vtEvent("pagereveal").ev);
    expect(document.querySelector<HTMLElement>("[data-vt-title]")!.style.viewTransitionName).toBe("");
    expect(root.hasAttribute(ARRIVED_ATTR)).toBe(false);
  });

  it("ignores arrivals from other sites and unknown pages", () => {
    mount('<h1 data-vt-title="rideshare">RideShare</h1>', "/work/rideshare");
    for (const ref of ["https://example.com/", ORIGIN + "/missing", ""]) {
      Object.defineProperty(document, "referrer", { value: ref, configurable: true });
      window.dispatchEvent(vtEvent("pagereveal").ev);
    }
    expect(document.querySelector<HTMLElement>("h1")!.style.viewTransitionName).toBe("");
    expect(root.hasAttribute(ARRIVED_ATTR)).toBe(false);
  });

  it("never throws, even with a malformed activation", () => {
    mount("", "/");
    const ev = new Event("pageswap") as Event & Record<string, unknown>;
    ev.viewTransition = { finished: Promise.resolve() };
    ev.activation = { entry: { url: "::not a url" } };
    expect(() => window.dispatchEvent(ev)).not.toThrow();
  });
});

describe("arrivedTarget", () => {
  afterEach(() => {
    root.removeAttribute(ARRIVED_ATTR);
    document.body.innerHTML = "";
  });

  it("finds the title that morphed in, and nothing on an ordinary load", () => {
    document.body.innerHTML = '<span data-vt-title="rideshare">R</span><span data-vt-title="carenexus">C</span>';
    expect(arrivedTarget(document)).toBeNull();
    root.setAttribute(ARRIVED_ATTR, "carenexus");
    expect(arrivedTarget(document)?.textContent).toBe("C");
    root.setAttribute(ARRIVED_ATTR, 'x"]');
    expect(() => arrivedTarget(document)).not.toThrow();
  });
});

describe("morph anchors in the markup", () => {
  it("each featured project's title on the home page is an anchor", () => {
    const { container } = render(<Work />);
    const slugs = [...container.querySelectorAll("[data-vt-title]")].map((e) => e.getAttribute("data-vt-title"));
    expect(slugs).toEqual(["rideshare", "carenexus"]);
  });

  it("a case study's h1 and its next-case-study name are anchors with different projects", async () => {
    const { container } = render(
      await CaseStudyPage({ params: Promise.resolve({ slug: "rideshare" }), searchParams: Promise.resolve({}) } as never),
    );
    expect(container.querySelector("h1")?.getAttribute("data-vt-title")).toBe("rideshare");
    const anchors = [...container.querySelectorAll("[data-vt-title]")].map((e) => e.getAttribute("data-vt-title"));
    expect(anchors).toEqual(["rideshare", "carenexus"]);
  });
});

describe("page transition styles", () => {
  const css = readFileSync("app/globals.css", "utf8");

  it("opts into cross-document transitions only for visitors who allow motion", () => {
    const m = /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*@view-transition\s*\{\s*navigation:\s*auto;?\s*\}/.exec(css);
    expect(m).not.toBeNull();
    // Never unconditionally.
    expect(css.replace(m![0], "")).not.toMatch(/@view-transition/);
  });

  it("styles the morph group and keeps the arrived heading visible instead of re-revealing it", () => {
    expect(css).toContain(`::view-transition-group(${MORPH_NAME})`);
    expect(css).toMatch(new RegExp(`html\\[${ARRIVED_ATTR}\\] \\[data-vt-title\\]\\[data-split\\]`));
  });
});

describe("afterFirstRender", () => {
  it("resolves on the next frame", async () => {
    let frame: FrameRequestCallback | undefined;
    const win = {
      requestAnimationFrame: (cb: FrameRequestCallback) => ((frame = cb), 1),
      setTimeout: () => 7,
      clearTimeout: () => {},
    } as unknown as Window;
    let done = false;
    const p = afterFirstRender(win).then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    frame!(0);
    await p;
    expect(done).toBe(true);
  });

  it("falls back to a timer where frames never come", async () => {
    const win = { setTimeout: (cb: () => void) => (cb(), 1), clearTimeout: () => {} } as unknown as Window;
    await expect(afterFirstRender(win)).resolves.toBeUndefined();
  });
});
