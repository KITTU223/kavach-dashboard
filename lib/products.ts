/**
 * Firestore + Storage access for products. Server only; callers check requireAdmin() first.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { getDownloadURL } from "firebase-admin/storage";
import { adminBucket, adminDb } from "./firebase-admin";
import type { ProductDoc, StoredProduct } from "./product-schema";

const products = () => adminDb().collection("products");

const iso = (v: unknown) => (v instanceof Timestamp ? v.toDate().toISOString() : undefined);

/** Firestore data -> plain object safe to pass to Client Components. */
function toDoc(id: string, data: DocumentData): ProductDoc {
  const { createdAt, updatedAt, ...rest } = data;
  return {
    ...(rest as ProductDoc),
    slug: id,
    applications: rest.applications ?? [],
    published: rest.published === true,
    createdAt: iso(createdAt),
    updatedAt: iso(updatedAt),
  };
}

export async function listProducts(): Promise<ProductDoc[]> {
  const snap = await products().get();
  return snap.docs.map((d) => toDoc(d.id, d.data()));
}

export async function getProduct(slug: string): Promise<ProductDoc | null> {
  const doc = await products().doc(slug).get();
  return doc.exists ? toDoc(doc.id, doc.data()!) : null;
}

export class SlugTakenError extends Error {}

interface Meta {
  published: boolean;
  imagePath?: string;
  updatedBy: string;
}

/** Create a product. Fails with SlugTakenError if the slug exists. */
export async function createProduct(product: StoredProduct, meta: Meta) {
  try {
    await products()
      .doc(product.slug)
      .create({
        ...product,
        ...meta,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
  } catch (err) {
    // gRPC ALREADY_EXISTS
    if ((err as { code?: number }).code === 6) throw new SlugTakenError();
    throw err;
  }
}

/**
 * Replace a product's fields (cleared fields are removed), keeping createdAt.
 * The slug never changes: it's in every URL and enquiry.
 */
export async function replaceProduct(product: StoredProduct, meta: Meta) {
  const ref = products().doc(product.slug);
  await adminDb().runTransaction(async (tx) => {
    const cur = await tx.get(ref);
    if (!cur.exists) throw new Error("Product not found");
    tx.set(ref, {
      ...product,
      ...meta,
      createdAt: cur.get("createdAt") ?? FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function setPublished(slug: string, published: boolean, updatedBy: string) {
  await products()
    .doc(slug)
    .update({ published, updatedBy, updatedAt: FieldValue.serverTimestamp() });
}

export async function deleteProduct(slug: string): Promise<ProductDoc | null> {
  const cur = await getProduct(slug);
  if (!cur) return null;
  await products().doc(slug).delete();
  if (cur.imagePath) await deleteImage(cur.imagePath);
  return cur;
}

const IMAGE_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/avif": "avif",
};
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function checkImage(file: File): string | null {
  if (!IMAGE_TYPES[file.type]) return "Use a WebP, PNG, JPEG or AVIF image";
  if (file.size > MAX_IMAGE_BYTES) return "Keep the image under 5 MB";
  return null;
}

/** Upload a pack shot. Returns the public download URL and the Storage path. */
export async function uploadImage(slug: string, file: File) {
  const objectPath = `products/${slug}/${Date.now()}.${IMAGE_TYPES[file.type]}`;
  const object = adminBucket().file(objectPath);
  await object.save(Buffer.from(await file.arrayBuffer()), {
    contentType: file.type,
    metadata: {
      // Each upload gets a new path, so it can be cached for good.
      cacheControl: "public, max-age=31536000, immutable",
      metadata: { firebaseStorageDownloadTokens: randomUUID() },
    },
  });
  return { src: await getDownloadURL(object), path: objectPath };
}

export async function deleteImage(objectPath: string) {
  await adminBucket()
    .file(objectPath)
    .delete({ ignoreNotFound: true })
    .catch((err) => console.error("[products] couldn't delete image", objectPath, err));
}
