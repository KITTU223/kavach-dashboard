"use client";

import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { ExternalLink, Search } from "lucide-react";
import { clsx } from "clsx";
import type { Taxonomy } from "@/lib/taxonomy";
import { togglePublished } from "./products/actions";

export interface Row {
  slug: string;
  name: string;
  code?: string;
  brand?: string;
  segment: "lubricants" | "safety";
  range?: "industrial" | "automotive";
  family: string;
  familyName: string;
  published: boolean;
  image?: { src: string; width: number; height: number };
  updatedAt?: string;
  url: string;
}

type Group = "all" | "industrial" | "automotive" | "safety";
type Status = "all" | "live" | "hidden";

const GROUPS: [Group, string][] = [
  ["all", "All"],
  ["industrial", "Industrial"],
  ["automotive", "Automotive"],
  ["safety", "Safety"],
];

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function ProductTable({ rows, taxonomy }: { rows: Row[]; taxonomy: Taxonomy }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<Status>("all");
  const [family, setFamily] = useState("");
  const query = useDeferredValue(q.trim().toLowerCase());

  const families = useMemo(() => {
    if (group === "safety") return taxonomy.safetyCategories;
    if (group === "all") return [...taxonomy.families, ...taxonomy.safetyCategories];
    return taxonomy.families.filter((f) => f.range === group);
  }, [group, taxonomy]);

  const shown = rows.filter((r) => {
    if (group === "safety" ? r.segment !== "safety" : group !== "all" && r.range !== group)
      return false;
    if (status !== "all" && r.published !== (status === "live")) return false;
    if (family && r.family !== family) return false;
    if (query) {
      const hay = `${r.name} ${r.code ?? ""} ${r.brand ?? ""} ${r.slug} ${r.familyName}`;
      if (!query.split(/\s+/).every((w) => hay.toLowerCase().includes(w))) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-64 flex-1">
          <span className="sr-only">Search products</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, code, brand…"
            className="field pl-9"
          />
        </label>
        <div
          role="group"
          aria-label="Range"
          className="flex rounded-md border border-line-strong bg-surface p-0.5"
        >
          {GROUPS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={group === key}
              onClick={() => {
                setGroup(key);
                setFamily("");
              }}
              className={clsx(
                "h-8 rounded px-3 text-sm font-medium",
                group === key ? "bg-ink text-white" : "text-muted hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="family-filter">
          Family
        </label>
        <select
          id="family-filter"
          value={family}
          onChange={(e) => setFamily(e.target.value)}
          className="field w-auto"
        >
          <option value="">All families</option>
          {families.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="status-filter">
          Status
        </label>
        <select
          id="status-filter"
          value={status}
          onChange={(e) => setStatus(e.target.value as Status)}
          className="field w-auto"
        >
          <option value="all">Live and hidden</option>
          <option value="live">Live only</option>
          <option value="hidden">Hidden only</option>
        </select>
      </div>

      <p className="text-sm text-muted" aria-live="polite">
        Showing {shown.length} of {rows.length}
      </p>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas text-xs tracking-wide text-muted uppercase">
              <th scope="col" className="w-16 px-4 py-3 font-semibold">
                <span className="sr-only">Photo</span>
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Product
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Family
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Range
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                On website
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Updated
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.slug} className="border-b border-line last:border-0 hover:bg-canvas/60">
                <td className="px-4 py-2">
                  <div className="grid h-12 w-9 place-items-center overflow-hidden rounded bg-canvas">
                    {r.image ? (
                      <Image
                        src={r.image.src}
                        width={r.image.width}
                        height={r.image.height}
                        alt=""
                        sizes="36px"
                        // Pack shots come from the website or Firebase; no need to re-optimise.
                        unoptimized
                        className="max-h-full w-auto object-contain"
                      />
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-2">
                  <Link href={`/products/${r.slug}`} className="font-semibold hover:text-fire">
                    {r.name}
                  </Link>
                  <div className="mt-0.5 flex gap-2 font-mono text-xs text-muted">
                    {r.code ? <span>No. {r.code}</span> : null}
                    {r.brand ? <span>{r.brand}</span> : null}
                  </div>
                </td>
                <td className="px-4 py-2 text-muted">{r.familyName}</td>
                <td className="px-4 py-2 text-muted capitalize">
                  {r.segment === "safety" ? "Safety" : r.range}
                </td>
                <td className="px-4 py-2">
                  <PublishToggle slug={r.slug} name={r.name} published={r.published} />
                </td>
                <td className="px-4 py-2 text-muted">
                  {r.updatedAt ? dateFmt.format(new Date(r.updatedAt)) : "—"}
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center justify-end gap-3">
                    <Link
                      href={`/products/${r.slug}`}
                      className="font-semibold text-fire underline-offset-4 hover:underline"
                    >
                      Edit
                    </Link>
                    {r.published ? (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener"
                        aria-label={`View ${r.name} on the website`}
                        className="text-muted hover:text-ink"
                      >
                        <ExternalLink aria-hidden className="size-4" />
                      </a>
                    ) : (
                      <span className="size-4" />
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  No products match. Clear the search or filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PublishToggle({
  slug,
  name,
  published,
}: {
  slug: string;
  name: string;
  published: boolean;
}) {
  const [pending, start] = useTransition();
  const [optimistic, setOptimistic] = useState(published);
  const [warn, setWarn] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={optimistic}
        aria-label={`Show ${name} on the website`}
        disabled={pending}
        onClick={() => {
          const next = !optimistic;
          setOptimistic(next);
          start(async () => {
            try {
              const { refreshed } = await togglePublished(slug, next);
              setWarn(!refreshed);
            } catch {
              setOptimistic(!next);
            }
          });
        }}
        className={clsx(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60",
          optimistic ? "bg-ok" : "bg-line-strong",
        )}
      >
        <span
          className={clsx(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform",
            optimistic && "translate-x-5",
          )}
        />
      </button>
      <span className={clsx("text-xs font-medium", optimistic ? "text-ok" : "text-muted")}>
        {optimistic ? "Live" : "Hidden"}
      </span>
      {warn ? (
        <span className="text-xs text-warn" title="Saved, but the website didn't confirm a refresh">
          (refresh pending)
        </span>
      ) : null}
    </div>
  );
}
