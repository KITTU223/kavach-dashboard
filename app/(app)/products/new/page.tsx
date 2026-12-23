import type { Metadata } from "next";
import { getTaxonomy } from "@/lib/taxonomy";
import { ProductForm } from "../ProductForm";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  const taxonomy = await getTaxonomy();
  return <ProductForm mode="create" taxonomy={taxonomy} />;
}
