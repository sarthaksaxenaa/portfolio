export const SITE_URL = "https://sarthxen.vercel.app";

/** Static on purpose: the page is prerendered, so a runtime clock would make it dynamic. */
export const COPYRIGHT_YEAR = 2026;

/** Last content change, for the sitemap. A constant keeps the sitemap static (a runtime Date would make it dynamic). */
export const CONTENT_UPDATED = "2026-11-17";

export const SITE_TITLE = "Sarthak Saxena · Full-Stack Engineer (Next.js, TypeScript, AI)";
/** 120–160 characters: the length search results show without cutting it off. */
export const SITE_DESCRIPTION =
  "Full-stack engineer in Greater Noida, India, building real-time and AI products with Next.js, TypeScript and FastAPI. See RideShare and CareNexus, both live.";

/**
 * The link-preview text (Open Graph / X) shown when the site is shared on LinkedIn, WhatsApp or X.
 * At least 100 characters (LinkedIn's Post Inspector warns below that), and it leads with the site
 * itself rather than listing every project.
 */
export const SHARE_TITLE = "Sarthak Saxena · Full-Stack Engineer";
export const SHARE_DESCRIPTION =
  "Full-stack engineer building real-time and AI products. A particle portrait, playable project demos and CareNexus, live.";
