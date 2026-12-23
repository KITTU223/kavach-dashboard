import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { SignOutButton } from "./SignOutButton";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const admin = await requireAdmin();
  const site = process.env.SITE_URL;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-ink text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span aria-hidden className="size-2.5 rotate-45 bg-fire" />
            <span className="text-sm font-bold tracking-[0.14em] uppercase">Kavach</span>
            <span className="text-sm text-white/60">Dashboard</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/" className="text-white/85 hover:text-white">
              Products
            </Link>
            {site ? (
              <a
                href={site}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-1 text-white/85 hover:text-white"
              >
                Website <ExternalLink aria-hidden className="size-3.5" />
              </a>
            ) : null}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <span className="hidden text-white/60 sm:inline">{admin.email}</span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
