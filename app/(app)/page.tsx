import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { listProducts } from "@/lib/products";
import { getTaxonomy } from "@/lib/taxonomy";
import { assetUrl, siteProductUrl } from "@/lib/site";
import { ProductTable, type Row } from "./ProductTable";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/">) {
  const [products, taxonomy, sp] = await Promise.all([listProducts(), getTaxonomy(), searchParams]);
  const familyName = new Map(
    [...taxonomy.families, ...taxonomy.safetyCategories].map((f) => [f.slug, f.name]),
  );
  const rows: Row[] = products
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      code: p.code,
      brand: p.brand,
      segment: p.segment,
      range: p.range,
      family: p.family,
      familyName: familyName.get(p.family) ?? p.family,
      published: p.published,
      image: p.image ? { ...p.image, src: assetUrl(p.image.src) } : undefined,
      updatedAt: p.updatedAt,
      url: siteProductUrl(p),
    }))
    .sort(
      (a, b) =>
        a.segment.localeCompare(b.segment) ||
        a.familyName.localeCompare(b.familyName) ||
        (a.code ?? "").localeCompare(b.code ?? "", undefined, { numeric: true }) ||
        a.name.localeCompare(b.name),
    );

  const saved = typeof sp.saved === "string" ? products.find((p) => p.slug === sp.saved) : null;
  const deleted = typeof sp.deleted === "string" ? sp.deleted : null;
  const stale = sp.stale === "1";
  const live = products.filter((p) => p.published).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="mt-1 text-sm text-muted">
            {products.length} products · {live} live on the website · {products.length - live}{" "}
            hidden
          </p>
        </div>
        <Link href="/products/new" className="btn bg-fire text-white hover:bg-ink">
          <Plus aria-hidden className="size-4" /> Add product
        </Link>
      </div>

      {saved ? (
        <p role="status" className="rounded-md bg-ok-10 px-4 py-3 text-sm text-ok">
          Saved <strong>{saved.name}</strong>.{" "}
          {saved.published ? "It's live on the website." : "It's hidden from the website."}
        </p>
      ) : null}
      {deleted ? (
        <p role="status" className="rounded-md bg-ok-10 px-4 py-3 text-sm text-ok">
          Deleted <strong>{deleted}</strong>.
        </p>
      ) : null}
      {stale ? (
        <p role="alert" className="rounded-md bg-warn-10 px-4 py-3 text-sm text-warn">
          The change is saved, but the website didn&apos;t confirm it refreshed. It may take a
          moment to show. If it doesn&apos;t, check SITE_URL and REVALIDATE_SECRET.
        </p>
      ) : null}

      {products.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-strong bg-surface p-10 text-center">
          <p className="font-semibold">No products yet.</p>
          <p className="mt-1 text-sm text-muted">
            Seed the catalogue from the website project (<code>npm run seed</code>) or add one.
          </p>
        </div>
      ) : (
        <ProductTable rows={rows} taxonomy={taxonomy} />
      )}
    </div>
  );
}
