import { cookies } from "next/headers";
import { adminAuth } from "@/lib/firebase-admin";
import { SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";

/** Only accept a token from a sign-in that just happened. */
const MAX_SIGN_IN_AGE_S = 5 * 60;

/** POST { idToken }: swap a fresh Firebase ID token for a session cookie. */
export async function POST(req: Request) {
  let idToken: unknown;
  try {
    ({ idToken } = await req.json());
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (typeof idToken !== "string") return Response.json({ error: "bad_request" }, { status: 400 });

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(idToken, true);
  } catch {
    return Response.json({ error: "invalid_token" }, { status: 401 });
  }
  if (decoded.admin !== true) return Response.json({ error: "not_admin" }, { status: 403 });
  if (Date.now() / 1000 - decoded.auth_time > MAX_SIGN_IN_AGE_S) {
    return Response.json({ error: "stale_sign_in" }, { status: 401 });
  }

  const expiresIn = SESSION_DAYS * 24 * 60 * 60 * 1000;
  const session = await adminAuth().createSessionCookie(idToken, { expiresIn });
  (await cookies()).set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: expiresIn / 1000,
  });
  return Response.json({ ok: true });
}

/** DELETE: sign out here, and revoke the user's sessions everywhere. */
export async function DELETE() {
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value;
  jar.delete(SESSION_COOKIE);
  if (value) {
    try {
      const { uid } = await adminAuth().verifySessionCookie(value);
      await adminAuth().revokeRefreshTokens(uid);
    } catch {
      // Already invalid: nothing to revoke.
    }
  }
  return Response.json({ ok: true });
}
