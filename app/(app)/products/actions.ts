"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { productFromForm, type FieldErrors, type StoredProduct } from "@/lib/product-schema";
import {
  SlugTakenError,
  checkImage,
  createProduct,
  deleteImage,
  deleteProduct,
  getProduct,
  replaceProduct,
  setPublished,
  uploadImage,
} from "@/lib/products";
import { refreshSite } from "@/lib/site";

export interface FormState {
  /** Bumped on every failed attempt, so the form remounts with the submitted values. */
  attempt: number;
  errors?: FieldErrors;
  message?: string;
  values?: Record<string, string | string[]>;
}

/** What was typed, so a failed save doesn't wipe the form. */
function submitted(form: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const key of new Set(form.keys())) {
    if (key === "image" || key.startsWith("$")) continue;
    const all = form.getAll(key).map(String);
    out[key] = key === "industries" ? all : all[0];
  }
  return out;
}

const fail = (
  prev: FormState,
  form: FormData,
  message: string,
  errors?: FieldErrors,
): FormState => ({ attempt: prev.attempt + 1, message, errors, values: submitted(form) });

function done(slug: string, refreshed: boolean): never {
  revalidatePath("/");
  redirect(`/?saved=${encodeURIComponent(slug)}${refreshed ? "" : "&stale=1"}`);
}

export async function saveProduct(prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const mode = form.get("mode") === "edit" ? "edit" : "create";

  const parsed = productFromForm(form);
  if (!parsed.ok) return fail(prev, form, "Fix the highlighted fields.", parsed.errors);
  const { published } = parsed;
  let product: StoredProduct = parsed.product;

  const existing = mode === "edit" ? await getProduct(product.slug) : null;
  if (mode === "edit" && !existing) return fail(prev, form, "This product no longer exists.");

  // Image: keep, replace with an upload, or remove.
  const file = form.get("image");
  const upload = file instanceof File && file.size > 0 ? file : null;
  const removeImage = form.get("removeImage") === "on";
  let image = existing?.image;
  let imagePath = existing?.imagePath;
  let uploadedPath: string | undefined;

  if (upload) {
    const problem = checkImage(upload);
    if (problem) return fail(prev, form, problem, { image: problem });
    const width = Number(form.get("imageWidth"));
    const height = Number(form.get("imageHeight"));
    if (!(width > 0 && height > 0)) {
      return fail(prev, form, "Couldn't read the image size. Pick it again.", {
        image: "Pick the image again",
      });
    }
    const up = await uploadImage(product.slug, upload);
    image = { src: up.src, width: Math.round(width), height: Math.round(height) };
    imagePath = uploadedPath = up.path;
  } else if (removeImage) {
    image = undefined;
    imagePath = undefined;
  }
  product = { ...product, image };

  try {
    const meta = { published, imagePath, updatedBy: admin.email };
    if (mode === "create") await createProduct(product, meta);
    else await replaceProduct(product, meta);
  } catch (err) {
    if (uploadedPath) await deleteImage(uploadedPath);
    if (err instanceof SlugTakenError) {
      return fail(prev, form, "A product with this slug already exists.", {
        slug: "Already used by another product",
      });
    }
    console.error("[saveProduct]", err);
    return fail(prev, form, "Couldn't save. Try again.");
  }

  // The old file is no longer referenced.
  if (existing?.imagePath && existing.imagePath !== imagePath) {
    await deleteImage(existing.imagePath);
  }

  done(product.slug, await refreshSite());
}

export async function togglePublished(slug: string, published: boolean) {
  const admin = await requireAdmin();
  await setPublished(slug, published, admin.email);
  const refreshed = await refreshSite();
  revalidatePath("/");
  return { refreshed };
}

export async function removeProduct(slug: string) {
  await requireAdmin();
  const gone = await deleteProduct(slug);
  if (!gone) return { ok: false as const };
  const refreshed = await refreshSite();
  revalidatePath("/");
  redirect(`/?deleted=${encodeURIComponent(gone.name)}${refreshed ? "" : "&stale=1"}`);
}
