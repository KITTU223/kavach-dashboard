import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <span aria-hidden className="size-3 rotate-45 bg-fire" />
          <p className="text-sm font-bold tracking-[0.14em] uppercase">Kavach Dashboard</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-6 shadow-sm">
          <h1 className="mb-1 text-xl font-bold">Sign in</h1>
          <p className="mb-6 text-sm text-muted">Manage the products listed on the website.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
