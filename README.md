# Kavach Dashboard

Private tool for managing the products on the Kavach Enterprise website
(`../kavach-enterprise`). Add, edit, hide or delete products and upload pack photos.
Changes appear on the website within seconds.

## How it fits together

```
Dashboard (this app, :3001)                     Website (kavach-enterprise, :3000)
  sign in (Firebase Auth, admin claim)            reads published products from Firestore
  Server Actions → Admin SDK ─┐                   (cached under the "products" tag)
                              ├─► Firestore  products/{slug}, meta/taxonomy
                              └─► Storage    products/{slug}/<photo>
  after each save ──── POST /api/revalidate ────► expires the cache
```

- **Firestore `products/{slug}`**: one document per product, plus `published`,
  `imagePath`, `createdAt`, `updatedAt`, `updatedBy`. The website only lists documents
  with `published: true`.
- **Firestore `meta/taxonomy`**: families, safety categories, industries and brands for
  the editor's dropdowns. The website's `/data` files are the source of truth for these;
  the seed script copies them here. Edit them in code, then re-run the seed.
- **Security rules** deny all browser access. Only the two servers (Admin SDK) touch the
  data. Photos are served by download-token URLs.
- **The schema** is in `lib/product-schema.ts`, mirrored in
  `kavach-enterprise/lib/product-schema.ts`. Keep the two in step. The website skips any
  document that doesn't fit, and logs why.

## First-time setup

1. **Firebase project.** In the [Firebase console](https://console.firebase.google.com):
   - Enable **Authentication → Email/Password**.
   - Create a **Firestore** database (production mode).
   - Enable **Storage** (requires the Blaze plan; at this size it costs effectively nothing).
   - **Project settings → General → Add app → Web**: copy the config.
   - **Project settings → Service accounts → Generate new private key**: download the JSON.
     Never commit it.

2. **Env files.** Copy `.env.example` to `.env.local` here, and
   `kavach-enterprise/.env.example` to `kavach-enterprise/.env.local`. Fill in both. Use the
   same `REVALIDATE_SECRET` in each (`openssl rand -hex 32`).

3. **Security rules.**
   ```bash
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest use <project-id>
   npm run deploy:rules
   ```

4. **Seed the catalogue** (from the website project). This uploads the 65 pack shots and
   writes all products plus the taxonomy. It's safe to re-run: existing products are kept
   unless you pass `--force`.
   ```bash
   cd ../kavach-enterprise && npm run seed -- --dry-run && npm run seed
   ```

5. **Give someone access.**
   ```bash
   npm run grant-admin -- owner@example.com --create   # new account, prints a temporary password
   npm run grant-admin -- owner@example.com            # existing account
   npm run grant-admin -- owner@example.com --revoke   # take access away
   ```

6. **Run it.**
   ```bash
   npm run dev          # dashboard on http://localhost:3001
   # in kavach-enterprise: npm run dev   (website on :3000)
   ```

## Deploying

Deploy the dashboard as its own app (e.g. `dashboard.<domain>`), separately from the
website. Set the same env vars in the host. Set `SITE_URL` to the live website URL so saves
refresh it. The website needs `FIREBASE_*` and `REVALIDATE_SECRET` set too. Without
`FIREBASE_PROJECT_ID` it falls back to serving `/data`.

## Things to know

- **Slugs can't change after creation.** They're in product URLs and in enquiries already
  sent. To rename the URL, create a new product and delete the old one.
- **Hide rather than delete** when a product is out for a while. Deleting removes the
  photo, and the page returns 404.
- **Navigation menus** (mega menu, footer, the fire-safety block) list safety items from
  `/data`. A safety item deleted in the dashboard still has a menu link until it's removed
  from `data/safety.ts` too.
