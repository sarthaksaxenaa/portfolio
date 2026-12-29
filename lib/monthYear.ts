/**
 * "Dec 2026" from an ISO date ("2026-12-30"). Read as UTC so the month never shifts with the
 * visitor's time zone, and built from a fixed moment so it is safe to prerender.
 */
export function monthYear(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`Not a date: ${isoDate}`);
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}
