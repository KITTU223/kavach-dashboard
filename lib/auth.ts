/**
 * Sessions. The browser signs in with Firebase Auth, swaps the ID token for an
 * httpOnly session cookie (app/api/session), and from then on the server checks the
 * cookie. Only accounts with the custom claim `admin: true` get in
 * (npm run grant-admin -- you@example.com).
 */
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth } from "./firebase-admin";

export const SESSION_COOKIE = "__session";
export const SESSION_DAYS = 5;

export interface Admin {
  uid: string;
  email: string;
}

/** The signed-in admin, or null. Checks revocation, so disabling a user locks them out. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  try {
    const claims = await adminAuth().verifySessionCookie(value, true);
    if (claims.admin !== true) return null;
    return { uid: claims.uid, email: claims.email ?? claims.uid };
  } catch {
    return null;
  }
});

/** For pages and Server Actions: the admin, or a redirect to /login. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/login");
  return admin;
}
