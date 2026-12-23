/**
 * Product document shape. MIRRORS kavach-enterprise/lib/product-schema.ts: the site
 * parses every document with that schema and skips any that don't fit, so keep the two
 * in step. Plus form parsing for the editor.
 */
import { z } from "zod";

const text = z.string().trim().min(1);
const list = z.array(text).optional();

export const storedProductSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and single hyphens only"),
  name: text,
  segment: z.enum(["lubricants", "safety"]),
  family: text,
  range: z.enum(["industrial", "automotive"]).optional(),
  subFamily: text.optional(),
  brand: text.optional(),
  code: text.optional(),
  grades: list,
  standards: list,
  applications: z.array(text).default([]),
  benefits: list,
  packSizes: list,
  industries: list,
  tags: list,
  tdsUrl: z.url().optional(),
  image: z
    .object({
      src: text,
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
  // Lukeron catalogue fields
  section: text.optional(),
  cataloguePage: z.number().int().positive().optional(),
  nlgi: text.optional(),
  dropPoint: text.optional(),
  drainInterval: text.optional(),
  serviceInterval: text.optional(),
});

export type StoredProduct = z.infer<typeof storedProductSchema>;

/** What the dashboard keeps beside each product. */
export interface ProductDoc extends StoredProduct {
  published: boolean;
  imagePath?: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const LIST_FIELDS = [
  "grades",
  "standards",
  "applications",
  "benefits",
  "packSizes",
  "tags",
] as const;

const TEXT_FIELDS = [
  "slug",
  "name",
  "segment",
  "family",
  "range",
  "subFamily",
  "brand",
  "code",
  "tdsUrl",
  "section",
  "nlgi",
  "dropPoint",
  "drainInterval",
  "serviceInterval",
] as const;

export type FieldErrors = Partial<Record<string, string>>;

/** One entry per line; blank lines and duplicates dropped. */
const lines = (v: FormDataEntryValue | null) => [
  ...new Set(
    String(v ?? "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean),
  ),
];

/**
 * Read the editor form into a product (without image; the action handles that).
 * Empty fields become undefined, so they're removed from the document.
 */
export function productFromForm(
  form: FormData,
): { ok: true; product: StoredProduct; published: boolean } | { ok: false; errors: FieldErrors } {
  const raw: Record<string, unknown> = {};
  for (const f of TEXT_FIELDS) {
    const v = String(form.get(f) ?? "").trim();
    if (v) raw[f] = v;
  }
  for (const f of LIST_FIELDS) {
    const v = lines(form.get(f));
    if (v.length || f === "applications") raw[f] = v;
  }
  const industries = form.getAll("industries").map(String).filter(Boolean);
  if (industries.length) raw.industries = industries;
  const page = String(form.get("cataloguePage") ?? "").trim();
  if (page) raw.cataloguePage = Number(page);

  // Safety items have no range; Lukeron-only fields only apply to Lukeron.
  if (raw.segment === "safety") delete raw.range;
  if (raw.brand !== "Lukeron") {
    for (const f of [
      "section",
      "cataloguePage",
      "nlgi",
      "dropPoint",
      "drainInterval",
      "serviceInterval",
    ])
      delete raw[f];
  }

  const parsed = storedProductSchema.safeParse(raw);
  const errors: FieldErrors = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      errors[key] ??= key === "slug" ? issue.message : friendly(issue.message);
    }
  }
  if (raw.segment === "lubricants" && !raw.range) errors.range = "Pick a range";
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, product: parsed.data, published: form.get("published") === "on" };
}

function friendly(msg: string) {
  if (/expected string, received undefined|too small/i.test(msg)) return "Required";
  if (/url/i.test(msg)) return "Enter a full link, starting with https://";
  if (/number/i.test(msg)) return "Enter a whole number";
  return msg;
}

/** "Dust Mask (N95/FFP2)" -> "dust-mask-n95-ffp2". Same rule as the site's lib/slugify.ts. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/₂/g, "2")
    .replace(/[()/]/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
