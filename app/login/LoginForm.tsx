"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { clientAuth } from "@/lib/firebase-client";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email or password is wrong.",
  "auth/invalid-email": "That email doesn't look right.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, or reset your password.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  not_admin: "This account isn't allowed in. Ask the site owner to grant access.",
};

export function LoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const auth = await clientAuth();
      const cred = await signInWithEmailAndPassword(
        auth,
        String(form.get("email")),
        String(form.get("password")),
      );
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken: await cred.user.getIdToken() }),
      });
      await signOut(auth);
      if (!res.ok) {
        const { error: code } = await res.json().catch(() => ({ error: "" }));
        throw Object.assign(new Error(code), { code });
      }
      router.replace("/");
      router.refresh();
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      setError(MESSAGES[code] ?? "Couldn't sign in. Try again.");
      setBusy(false);
    }
  }

  async function onReset(e: React.MouseEvent<HTMLButtonElement>) {
    const email = (e.currentTarget.form?.elements.namedItem("email") as HTMLInputElement).value;
    setError(null);
    if (!email) return setError("Type your email above first.");
    try {
      await sendPasswordResetEmail(await clientAuth(), email);
    } catch {
      // Don't reveal whether the account exists.
    }
    setNotice(`If ${email} has an account, a reset link is on its way.`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="username" required className="field" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="field"
        />
      </label>
      {error ? (
        <p role="alert" className="rounded-md bg-fire-10 px-3 py-2 text-sm text-fire">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-md bg-ok-10 px-3 py-2 text-sm text-ok">
          {notice}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className="mt-2 btn bg-ink text-white hover:bg-steel">
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <button
        type="button"
        onClick={onReset}
        className="self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        Forgot password?
      </button>
    </form>
  );
}
