/**
 * Families, safety categories, industries and brands, for the editor's pickers.
 * Written to meta/taxonomy by the site's seed script (kavach-enterprise: npm run seed);
 * the site's /data files are the source of truth, so they're read-only here.
 */
import "server-only";
import { adminDb } from "./firebase-admin";

export interface Taxonomy {
  families: { slug: string; name: string; kind: string; range: "industrial" | "automotive" }[];
  safetyCategories: { slug: string; name: string }[];
  industries: { slug: string; name: string }[];
  brands: { slug: string; name: string; segment: "lubricants" | "safety" }[];
}

export async function getTaxonomy(): Promise<Taxonomy> {
  const doc = await adminDb().collection("meta").doc("taxonomy").get();
  const d = doc.data() ?? {};
  return {
    families: d.families ?? [],
    safetyCategories: d.safetyCategories ?? [],
    industries: d.industries ?? [],
    brands: d.brands ?? [],
  };
}
