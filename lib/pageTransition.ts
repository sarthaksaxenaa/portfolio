import { CASE_STUDY_SLUGS } from "./caseStudySlugs";

/**
 * Cross-document view transitions between the home page and the case studies.
 *
 * The pages are separate loads on purpose (the home page's effects set up on load), so the browser's
 * own transition between documents does the work: CSS opts in (`@view-transition`, motion allowed
 * only), and this script, registered in <head>, gives the project's title the same name on the old
 * and the new page so it morphs from the Featured card into the case study's heading and back.
 * Browsers without the feature, and visitors who prefer reduced motion, get an ordinary load.
 */

/** The view-transition-name the morphing title carries, on both pages, only for the transition. */
export const MORPH_NAME = "vt-title";

/** Set on <html> when the page was entered through a morph: holds the project's slug. */
export const ARRIVED_ATTR = "data-vt-arrived";

const SLUGS: readonly string[] = CASE_STUDY_SLUGS;

function caseSlug(pathname: string): string | null {
  const m = /^\/work\/([^/]+)\/?$/.exec(pathname);
  return m && SLUGS.includes(m[1]) ? m[1] : null;
}

/** Which project's title carries over a navigation from one path to another, if any. */
export function morphSlug(from: string, to: string): string | null {
  const a = caseSlug(from);
  const b = caseSlug(to);
  if (b && b !== a && (from === "/" || a)) return b;
  if (a && to === "/") return a;
  return null;
}

/** Whether any of a box is inside a viewport of the given height. */
export function onScreen(rect: { top: number; bottom: number }, viewportHeight: number): boolean {
  return rect.bottom > 0 && rect.top < viewportHeight;
}

/** The title this page was entered through, so its reveal does not replay over the morph. */
export function arrivedTarget(doc: Document): HTMLElement | null {
  const slug = doc.documentElement.getAttribute(ARRIVED_ATTR);
  if (!slug || !SLUGS.includes(slug)) return null;
  return doc.querySelector<HTMLElement>(`[data-vt-title="${slug}"]`);
}

/**
 * Resolves on the page's first rendering frame. pagereveal fires before it, so by then the page
 * knows whether it was entered through a morph. (A new page's scripts can run while the browser is
 * still capturing the old page, before pagereveal.) Falls back to a timer where frames never come.
 */
export function afterFirstRender(win: Window = window): Promise<void> {
  return new Promise((resolve) => {
    const timer = win.setTimeout(resolve, 500);
    if (typeof win.requestAnimationFrame !== "function") return;
    win.requestAnimationFrame(() => {
      win.clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Inline classic script for <head> (pagereveal must be registered before the first render, which a
 * deferred or module script would miss). Mirrors morphSlug() and onScreen(). The new page learns
 * where it came from through NavigationActivation, or the same-origin referrer where that is
 * missing. Names are cleared once the transition finishes, so a page restored from the back/forward
 * cache never keeps one.
 */
export const pageTransitionBootScript = `(function(){try{var S=${JSON.stringify(SLUGS)},N=${JSON.stringify(
  MORPH_NAME,
)},A=${JSON.stringify(ARRIVED_ATTR)},d=document,h=d.documentElement;
function cs(p){var m=/^\\/work\\/([^/]+)\\/?$/.exec(p);return m&&S.indexOf(m[1])>-1?m[1]:null}
function pick(f,t){var a=cs(f),b=cs(t);if(b&&b!==a&&(f==='/'||a))return b;if(a&&t==='/')return a;return null}
function path(u){try{var x=new URL(u,location.href);return x.origin===location.origin?x.pathname:null}catch(e){return null}}
function el(s){return d.querySelector('[data-vt-title="'+s+'"]')}
function name(e,p){e.style.viewTransitionName=N;var c=function(){e.style.viewTransitionName=''};p&&p.then?p.then(c,c):c()}
addEventListener('pageswap',function(e){try{var v=e.viewTransition,a=e.activation;if(!v||!a||!a.entry)return;var t=path(a.entry.url);if(t===null)return;var s=pick(location.pathname,t);if(!s)return;var x=el(s);if(!x)return;var r=x.getBoundingClientRect();if(!(r.bottom>0&&r.top<innerHeight))return;name(x,v.finished)}catch(_){}});
addEventListener('pagereveal',function(e){try{var v=e.viewTransition;if(!v||h.hasAttribute('data-preload'))return;var n=window.navigation,f=n&&n.activation&&n.activation.from?path(n.activation.from.url):d.referrer?path(d.referrer):null;if(f===null)return;var s=pick(f,location.pathname);if(!s)return;var x=el(s);if(!x)return;h.setAttribute(A,s);name(x,v.finished)}catch(_){}});
}catch(e){}})()`;
