import "server-only";

/** Public URL of a product on the live site. Mirrors the site's productHref(). */
export function siteProductUrl(p: { segment: string; family: string; slug: string }) {
  const base = (process.env.SITE_URL ?? "").replace(/\/$/, "");
  const path = p.segment === "safety" ? `/safety/${p.family}/${p.slug}` : `/lubricants/${p.slug}`;
  return base ? `${base}${path}` : path;
}

/**
 * Seeded pack shots point at the site's /public folder ("/products/lukeron/x.webp").
 * The dashboard doesn't have those files, so show them from the site. Uploads are
 * already full URLs.
 */
export function assetUrl(src: string): string {
  if (!src.startsWith("/")) return src;
  const base = (process.env.SITE_URL ?? "").replace(/\/$/, "");
  return `${base}${src}`;
}

/**
 * Ask the live site to drop its cached product list, so a change shows on the next visit.
 * Returns false if the site couldn't be reached; the save itself has already happened.
 */
export async function refreshSite(): Promise<boolean> {
  const base = process.env.SITE_URL?.replace(/\/$/, "");
  const secret = process.env.REVALIDATE_SECRET;
  if (!base || !secret) {
    console.warn("[site] SITE_URL or REVALIDATE_SECRET not set; site not refreshed");
    return false;
  }
  try {
    const res = await fetch(`${base}/api/revalidate`, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) console.error("[site] revalidate failed", res.status);
    return res.ok;
  } catch (err) {
    console.error("[site] revalidate failed", err);
    return false;
  }
}
