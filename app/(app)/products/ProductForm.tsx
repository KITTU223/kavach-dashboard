"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { ArrowLeft, ExternalLink, ImageUp, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { slugify, type ProductDoc } from "@/lib/product-schema";
import type { Taxonomy } from "@/lib/taxonomy";
import { removeProduct, saveProduct, type FormState } from "./actions";

interface Props {
  mode: "create" | "edit";
  product?: ProductDoc;
  taxonomy: Taxonomy;
  /** Live page, if published. */
  siteUrl?: string;
}

type Values = Record<string, string | string[] | undefined>;

/** The stored product as form values (lists one per line). */
function toValues(p?: ProductDoc): Values {
  if (!p) return { segment: "lubricants", range: "industrial", published: "on" };
  const join = (v?: string[]) => (v ?? []).join("\n");
  return {
    ...Object.fromEntries(
      Object.entries(p).filter(([, v]) => typeof v === "string" || typeof v === "number"),
    ),
    cataloguePage: p.cataloguePage ? String(p.cataloguePage) : "",
    grades: join(p.grades),
    standards: join(p.standards),
    applications: join(p.applications),
    benefits: join(p.benefits),
    packSizes: join(p.packSizes),
    tags: join(p.tags),
    industries: p.industries ?? [],
    published: p.published ? "on" : "",
  };
}

export function ProductForm({ mode, product, taxonomy, siteUrl }: Props) {
  const [state, action, saving] = useActionState<FormState, FormData>(saveProduct, { attempt: 0 });
  // After a failed save, start from what was submitted.
  const values: Values = state.values ?? toValues(product);
  return (
    <FormBody
      key={state.attempt}
      mode={mode}
      product={product}
      taxonomy={taxonomy}
      siteUrl={siteUrl}
      values={values}
      state={state}
      action={action}
      saving={saving}
    />
  );
}

function FormBody({
  mode,
  product,
  taxonomy,
  siteUrl,
  values,
  state,
  action,
  saving,
}: Props & {
  values: Values;
  state: FormState;
  action: (form: FormData) => void;
  saving: boolean;
}) {
  const str = (k: string) => (typeof values[k] === "string" ? (values[k] as string) : "");
  const err = state.errors ?? {};

  const [name, setName] = useState(str("name"));
  const [slug, setSlug] = useState(str("slug"));
  const [slugTouched, setSlugTouched] = useState(mode === "edit" || Boolean(str("slug")));
  const [segment, setSegment] = useState(str("segment") || "lubricants");
  const [range, setRange] = useState(str("range") || "industrial");
  const [family, setFamily] = useState(str("family"));
  const [brand, setBrand] = useState(str("brand"));

  const families =
    segment === "safety"
      ? taxonomy.safetyCategories
      : taxonomy.families.filter((f) => f.range === range);
  // Drop a family that doesn't belong to the chosen segment/range.
  const familyValue = families.some((f) => f.slug === family) ? family : "";
  const brands = taxonomy.brands.filter((b) => b.segment === segment);
  const industries = new Set(Array.isArray(values.industries) ? values.industries : []);
  const lukeron = brand === "Lukeron";

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="mode" value={mode} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft aria-hidden className="size-4" /> All products
          </Link>
          <h1 className="text-2xl font-bold">
            {mode === "create" ? "Add product" : product?.name}
          </h1>
          {product?.updatedAt ? (
            <p className="text-sm text-muted">
              Last saved {new Date(product.updatedAt).toLocaleString("en-IN")}
              {product.updatedBy ? ` by ${product.updatedBy}` : ""}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {siteUrl ? (
            <a
              href={siteUrl}
              target="_blank"
              rel="noopener"
              className="btn border border-line-strong bg-surface hover:border-ink"
            >
              View on website <ExternalLink aria-hidden className="size-4" />
            </a>
          ) : null}
          <button type="submit" disabled={saving} className="btn bg-fire text-white hover:bg-ink">
            {saving ? "Saving…" : mode === "create" ? "Add product" : "Save changes"}
          </button>
        </div>
      </div>

      {state.message ? (
        <p role="alert" className="rounded-md bg-fire-10 px-4 py-3 text-sm text-fire">
          {state.message} If you picked a new photo, pick it again before saving.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Section title="Basics">
            <Field label="Product name" name="name" error={err.name} className="sm:col-span-2">
              <input
                id="name"
                name="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
                required
                aria-invalid={Boolean(err.name)}
                className="field"
              />
            </Field>
            <Field
              label="Slug (web address)"
              name="slug"
              error={err.slug}
              hint={
                mode === "edit"
                  ? "Can't change: it's in links and enquiries already sent."
                  : `Page: /${segment === "safety" ? `safety/${familyValue || "…"}` : "lubricants"}/${slug || "…"}`
              }
              className="sm:col-span-2"
            >
              <input
                id="slug"
                name="slug"
                value={slug}
                readOnly={mode === "edit"}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                required
                aria-invalid={Boolean(err.slug)}
                className="field font-mono"
              />
            </Field>
            <Field label="Division" name="segment" error={err.segment}>
              <select
                id="segment"
                name="segment"
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="field"
              >
                <option value="lubricants">Lubricants</option>
                <option value="safety">Fire | Safety</option>
              </select>
            </Field>
            {segment === "lubricants" ? (
              <Field label="Range" name="range" error={err.range}>
                <select
                  id="range"
                  name="range"
                  value={range}
                  onChange={(e) => setRange(e.target.value)}
                  className="field"
                >
                  <option value="industrial">Industrial</option>
                  <option value="automotive">Automotive</option>
                </select>
              </Field>
            ) : (
              <div className="hidden sm:block" />
            )}
            <Field
              label={segment === "safety" ? "Category" : "Family"}
              name="family"
              error={err.family}
            >
              <select
                id="family"
                name="family"
                value={familyValue}
                onChange={(e) => setFamily(e.target.value)}
                required
                aria-invalid={Boolean(err.family)}
                className="field"
              >
                <option value="">Choose…</option>
                {families.map((f) => (
                  <option key={f.slug} value={f.slug}>
                    {f.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Type" name="subFamily" hint="Optional, e.g. Lithium Complex">
              <input
                id="subFamily"
                name="subFamily"
                defaultValue={str("subFamily")}
                className="field"
              />
            </Field>
            <Field
              label="Brand"
              name="brand"
              hint="Leave empty for multi-brand items"
              error={err.brand}
            >
              <input
                id="brand"
                name="brand"
                list="brands"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="field"
              />
              <datalist id="brands">
                {brands.map((b) => (
                  <option key={b.slug} value={b.name} />
                ))}
              </datalist>
            </Field>
            <Field label="Catalogue code" name="code" hint="e.g. 02.01" error={err.code}>
              <input id="code" name="code" defaultValue={str("code")} className="field font-mono" />
            </Field>
          </Section>

          <Section title="Details" note="One per line.">
            <ListField
              label="Applications"
              name="applications"
              hint="The first line is the summary on cards."
              values={values}
              error={err.applications}
              className="sm:col-span-2"
              rows={4}
            />
            <ListField label="Benefits" name="benefits" values={values} className="sm:col-span-2" />
            <ListField
              label="Grades"
              name="grades"
              hint="e.g. ISO VG 68, 15W-40, NLGI 2"
              values={values}
              mono
            />
            <ListField
              label="Pack sizes"
              name="packSizes"
              hint="e.g. 20 L Pail, 210 L Barrel"
              values={values}
              mono
            />
            <ListField
              label="Standards met"
              name="standards"
              hint="e.g. API CI-4"
              values={values}
              mono
            />
            <ListField label="Badges" name="tags" hint="e.g. SYNTHETIC" values={values} mono />
          </Section>

          {lukeron ? (
            <Section title="Lukeron catalogue" note="Shown in the product's datasheet.">
              <Field label="Catalogue section" name="section">
                <input
                  id="section"
                  name="section"
                  defaultValue={str("section")}
                  className="field"
                />
              </Field>
              <Field label="Catalogue page" name="cataloguePage" error={err.cataloguePage}>
                <input
                  id="cataloguePage"
                  name="cataloguePage"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  defaultValue={str("cataloguePage")}
                  className="field"
                />
              </Field>
              <Field label="NLGI" name="nlgi" hint="e.g. 1 · 2 · 3">
                <input
                  id="nlgi"
                  name="nlgi"
                  defaultValue={str("nlgi")}
                  className="field font-mono"
                />
              </Field>
              <Field label="Drop point" name="dropPoint">
                <input
                  id="dropPoint"
                  name="dropPoint"
                  defaultValue={str("dropPoint")}
                  className="field"
                />
              </Field>
              <Field label="Drain interval" name="drainInterval">
                <input
                  id="drainInterval"
                  name="drainInterval"
                  defaultValue={str("drainInterval")}
                  className="field"
                />
              </Field>
              <Field label="Service interval" name="serviceInterval">
                <input
                  id="serviceInterval"
                  name="serviceInterval"
                  defaultValue={str("serviceInterval")}
                  className="field"
                />
              </Field>
            </Section>
          ) : null}

          <Section title="Industries" note="Leave all unticked to use the family's usual sectors.">
            <fieldset className="sm:col-span-2">
              <legend className="sr-only">Industries</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {taxonomy.industries.map((ind) => (
                  <label key={ind.slug} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="industries"
                      value={ind.slug}
                      defaultChecked={industries.has(ind.slug)}
                      className="size-4 accent-fire"
                    />
                    {ind.name}
                  </label>
                ))}
              </div>
            </fieldset>
          </Section>
        </div>

        <aside className="flex flex-col gap-6">
          <Section title="Website">
            <label className="flex items-start gap-3 text-sm sm:col-span-2">
              <input
                type="checkbox"
                name="published"
                defaultChecked={values.published === "on"}
                className="mt-0.5 size-4 accent-fire"
              />
              <span>
                <span className="font-semibold">Show on the website</span>
                <span className="block text-muted">Untick to hide it without deleting.</span>
              </span>
            </label>
          </Section>

          <PhotoField current={product?.image} error={err.image} />

          {segment === "lubricants" ? (
            <Section title="Datasheet (TDS)">
              <Field label="PDF link" name="tdsUrl" error={err.tdsUrl} className="sm:col-span-2">
                <input
                  id="tdsUrl"
                  name="tdsUrl"
                  type="url"
                  placeholder="https://"
                  defaultValue={str("tdsUrl")}
                  aria-invalid={Boolean(err.tdsUrl)}
                  className="field"
                />
              </Field>
            </Section>
          ) : null}

          {mode === "edit" && product ? (
            <DeleteProduct slug={product.slug} name={product.name} />
          ) : null}
        </aside>
      </div>
    </form>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-sm font-bold tracking-wide uppercase">{title}</h2>
        {note ? <p className="text-xs text-muted">{note}</p> : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  label,
  name,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-fire">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

function ListField({
  label,
  name,
  hint,
  values,
  error,
  className,
  rows = 3,
  mono,
}: {
  label: string;
  name: string;
  hint?: string;
  values: Values;
  error?: string;
  className?: string;
  rows?: number;
  mono?: boolean;
}) {
  return (
    <Field label={label} name={name} hint={hint} error={error} className={className}>
      <textarea
        id={name}
        name={name}
        rows={rows}
        defaultValue={typeof values[name] === "string" ? (values[name] as string) : ""}
        aria-invalid={Boolean(error)}
        className={clsx("field resize-y", mono && "font-mono")}
      />
    </Field>
  );
}

function PhotoField({
  current,
  error,
}: {
  current?: { src: string; width: number; height: number };
  error?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [remove, setRemove] = useState(false);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const shown = preview ?? (remove ? null : current?.src);
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="mb-4 text-sm font-bold tracking-wide uppercase">Pack photo</h2>
      <div className="mb-4 grid aspect-[3/4] place-items-center overflow-hidden rounded-md border border-line bg-canvas">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img
            src={shown}
            alt="Pack photo preview"
            className="max-h-full max-w-full object-contain p-3"
          />
        ) : (
          <span className="text-sm text-muted">No photo</span>
        )}
      </div>
      <label className="btn w-full cursor-pointer border border-line-strong bg-surface hover:border-ink">
        <ImageUp aria-hidden className="size-4" />
        {current || preview ? "Replace photo" : "Upload photo"}
        <input
          type="file"
          name="image"
          accept="image/webp,image/png,image/jpeg,image/avif"
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setRemove(false);
            setPreview(URL.createObjectURL(file));
            try {
              const bmp = await createImageBitmap(file);
              setSize({ w: bmp.width, h: bmp.height });
              bmp.close();
            } catch {
              setSize(null);
            }
          }}
        />
      </label>
      <input type="hidden" name="imageWidth" value={size?.w ?? ""} />
      <input type="hidden" name="imageHeight" value={size?.h ?? ""} />
      <p className="mt-2 text-xs text-muted">
        WebP, PNG or JPEG, under 5 MB. Transparent background looks best.
      </p>
      {current && !preview ? (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="removeImage"
            checked={remove}
            onChange={(e) => setRemove(e.target.checked)}
            className="size-4 accent-fire"
          />
          Remove photo
        </label>
      ) : null}
      {error ? <p className="mt-2 text-xs font-medium text-fire">{error}</p> : null}
    </section>
  );
}

function DeleteProduct({ slug, name }: { slug: string; name: string }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <section className="rounded-lg border border-fire/30 bg-surface p-5">
      <h2 className="mb-2 text-sm font-bold tracking-wide text-fire uppercase">Delete</h2>
      <p className="mb-4 text-sm text-muted">
        Removes the product and its photo for good. Its page stops working. To take it off the
        website for now, untick &quot;Show on the website&quot; instead.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
          start(async () => {
            const res = await removeProduct(slug);
            if (res && !res.ok) setFailed(true);
          });
        }}
        className="btn w-full border border-fire text-fire hover:bg-fire hover:text-white"
      >
        <Trash2 aria-hidden className="size-4" />
        {pending ? "Deleting…" : "Delete product"}
      </button>
      {failed ? <p className="mt-2 text-xs text-fire">It was already deleted.</p> : null}
    </section>
  );
}
