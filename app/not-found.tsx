import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-[60dvh] place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold">Not found</h1>
        <p className="mt-2 text-sm text-muted">This product may have been deleted.</p>
        <Link href="/" className="mt-6 btn bg-ink text-white hover:bg-steel">
          Back to products
        </Link>
      </div>
    </main>
  );
}
