/**
 * Let someone into the dashboard.
 *
 *   npm run grant-admin -- owner@example.com                 existing account
 *   npm run grant-admin -- owner@example.com --create        create it (prints a temporary password)
 *   npm run grant-admin -- owner@example.com --revoke        take access away
 *
 * Sets the custom claim { admin: true } and signs the user out everywhere, so the
 * change applies at their next sign-in.
 */
import { randomBytes } from "node:crypto";
import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const [email, ...flags] = process.argv.slice(2);
const create = flags.includes("--create");
const revoke = flags.includes("--revoke");

async function main() {
  if (!email?.includes("@"))
    throw new Error("Usage: npm run grant-admin -- you@example.com [--create|--revoke]");
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new Error("Set FIREBASE_PROJECT_ID in .env.local");
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const app = initializeApp({
    projectId,
    credential:
      clientEmail && privateKey
        ? cert({ projectId, clientEmail, privateKey })
        : applicationDefault(),
  });
  const auth = getAuth(app);

  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch {
    if (!create) throw new Error(`No account for ${email}. Add --create to make one.`);
    const password = randomBytes(9).toString("base64url");
    user = await auth.createUser({ email, password, emailVerified: false });
    console.log(`Created ${email}. Temporary password: ${password}`);
    console.log("Ask them to use 'Forgot password?' on the sign-in page to set their own.");
  }

  const claims = { ...(user.customClaims ?? {}) };
  if (revoke) delete claims.admin;
  else claims.admin = true;
  await auth.setCustomUserClaims(user.uid, claims);
  await auth.revokeRefreshTokens(user.uid);
  console.log(`${revoke ? "Revoked" : "Granted"} dashboard access for ${email}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
