import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct } from "@/lib/products";
import { getTaxonomy } from "@/lib/taxonomy";
import { assetUrl, siteProductUrl } from "@/lib/site";
import { ProductForm } from "../ProductForm";

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  return { title: p ? `Edit ${p.name}` : "Not found" };
}

export default async function EditProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [product, taxonomy] = await Promise.all([getProduct(slug), getTaxonomy()]);
  if (!product) notFound();
  return (
    <ProductForm
      mode="edit"
      // Display only: saving reads the stored image from Firestore, not from the form.
      product={
        product.image
          ? { ...product, image: { ...product.image, src: assetUrl(product.image.src) } }
          : product
      }
      taxonomy={taxonomy}
      siteUrl={product.published ? siteProductUrl(product) : undefined}
    />
  );
}
