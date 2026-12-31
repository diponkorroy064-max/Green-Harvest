# Deployment Guide — Green Harvest

This guide walks through deploying **Green Harvest** to **Vercel** as two projects from this pnpm monorepo (`apps/api` and `apps/web`), backed by **Neon PostgreSQL**, **Upstash Redis**, **Cloudinary**, and an **SMTP** provider.

---

## Architecture Overview

| Component                 | Service                                | Purpose                                                                                                                                          |
| ------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend (`apps/web`)     | Vercel Project #2 (Next.js App Router) | Serves `/bn` and `/en` UI and rewrites `/api/:path*` to `API_URL` so `httpOnly` auth cookies remain first-party                                  |
| Backend (`apps/api`)      | Vercel Project #1 (Express 5 Function) | Default-exported Express app in `apps/api/src/index.ts`; runs background jobs inline via `@vercel/functions` `waitUntil` (`QUEUE_DRIVER=inline`) |
| Database                  | Neon PostgreSQL                        | Pooled `DATABASE_URL` for runtime queries; direct `DIRECT_URL` for Prisma 7 CLI migrations                                                       |
| Cache / OTP / Rate Limits | Upstash Redis                          | TCP TLS (`rediss://`) connection via `ioredis`                                                                                                   |
| Image Storage             | Cloudinary                             | Stores WebP product images (max 1200px, max 4 per product)                                                                                       |
| Transactional Email       | SMTP (port `465` or `587`)             | Sends login/register OTP, order placed, and order status emails                                                                                  |

---

## Step 1: Set Up Neon PostgreSQL

Prisma 7 requires **two** connection strings from Neon: a **pooled** URL for serverless runtime queries and a **direct (unpooled)** URL for `prisma migrate deploy` (schema DDL and advisory locks do not work reliably through PgBouncer).

1. Sign in to [Neon Console](https://console.neon.tech) and create a project (select a region close to Bangladesh, e.g., Singapore `ap-southeast-1`, matching your Vercel region).
2. Open **Connect** on your project dashboard:
   - Toggle **Connection pooling ON** (hostname contains `-pooler`) and copy the string as **`DATABASE_URL`**:
     ```text
     postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/<dbname>?sslmode=require
     ```
   - Toggle **Connection pooling OFF** (hostname does **not** contain `-pooler`) and copy the string as **`DIRECT_URL`**:
     ```text
     postgresql://<user>:<password>@<endpoint>.<region>.aws.neon.tech/<dbname>?sslmode=require
     ```
3. Note: `apps/api/prisma.config.ts` uses `DIRECT_URL` for Prisma CLI commands (`migrate deploy`, `db seed`), while `apps/api/src/lib/prisma.ts` uses `DATABASE_URL` at runtime via `@prisma/adapter-pg`.

---

## Step 2: Set Up Upstash Redis (TCP URL)

Green Harvest connects to Redis using `ioredis` over TCP with TLS (`apps/api/src/lib/redis.ts`).

1. Sign in to [Upstash Console](https://console.upstash.com) and create a **Redis** database in the same region as Neon/Vercel.
2. Open your database **Details** page, scroll to **Connect your database**, and select **Node.js (`ioredis`)**.
3. Copy the **TCP TLS connection URL** starting with `rediss://` (note the double `s`):
   ```text
   rediss://default:<YOUR_PASSWORD>@<YOUR-ENDPOINT>.upstash.io:6379
   ```
4. **Do not** use the Upstash REST URL (`https://...`); `ioredis` requires the `rediss://` TCP URL.

---

## Step 3: Set Up Cloudinary

1. Sign in to [Cloudinary Console](https://console.cloudinary.com).
2. Go to **Settings → API Keys** (under your Product Environment).
3. Copy:
   - **Cloud Name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
4. **Check API Key Permissions:** Click the **`⋮`** menu on the API Key → **Edit / Assign Roles** and confirm the role is **Master Admin** (or has full upload `create` and `delete` permissions). A `Media Library User` or `Viewer` role will fail uploads with HTTP `403`.

---

## Step 4: Set Up SMTP Email

Green Harvest uses Nodemailer (`apps/api/src/lib/mailer/index.ts`), which supports:

- Port **`465`** (implicit SSL/TLS, `secure: true`)
- Port **`587`** (STARTTLS, `secure: false`)

Choose any transactional SMTP provider (for example **Resend SMTP**, **Brevo**, **Postmark**, **Amazon SES**, or **Gmail with a 16-character App Password**):

1. Verify your sending domain or sender email address in your SMTP provider.
2. Record:
   - `SMTP_HOST` (e.g., `smtp.resend.com`, `smtp-relay.brevo.com`, or `smtp.gmail.com`)
   - `SMTP_PORT` (`465` or `587`)
   - `SMTP_USER` (provider SMTP username, e.g., `resend` for Resend or your Gmail address)
   - `SMTP_PASS` (provider SMTP password / API key / Gmail App Password)
   - `SMTP_FROM` (e.g., `Green Harvest <no-reply@yourdomain.com>`)

---

## Step 5: Generate Production JWT Secrets

Generate two **different** cryptographically random 32+ byte secrets (never reuse the placeholders from `.env.example`):

```bash
node -e "console.log('JWT_ACCESS_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

---

## Step 6: Deploy Vercel Project 1 — API (`apps/api`)

1. In [Vercel Dashboard](https://vercel.com/new), click **Add New → Project** and import your Git repository.
2. Name the project (e.g., `green-harvest-api`).
3. Configure **Project Settings**:
   - **Root Directory:** `apps/api` (click **Edit** and select `apps/api`)
   - **Framework Preset:** `Express` (or `Other` — Vercel natively detects `apps/api/src/index.ts` default-exporting the Express app)
   - **Node.js Version:** `22.x`
   - **Install Command:** Leave default (`pnpm install` runs from the monorepo lockfile and executes `apps/api` `postinstall` → `prisma generate`)
4. Add **all** environment variables below to **Production** (and **Preview** if desired):

### API Project Environment Variables (`apps/api`)

| Variable                | Required  | Production Value / Example                                                | Notes                                                                                                                     |
| ----------------------- | --------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`              | Yes       | `production`                                                              | Sets `Secure` flag on auth cookies                                                                                        |
| `DATABASE_URL`          | Yes       | `postgresql://...@...-pooler.<region>.aws.neon.tech/<db>?sslmode=require` | Neon **pooled** URL (runtime)                                                                                             |
| `DIRECT_URL`            | Yes       | `postgresql://...@<endpoint>.<region>.aws.neon.tech/<db>?sslmode=require` | Neon **direct** URL (Prisma CLI)                                                                                          |
| `REDIS_URL`             | Yes       | `rediss://default:<token>@<endpoint>.upstash.io:6379`                     | Upstash TCP TLS URL                                                                                                       |
| `QUEUE_DRIVER`          | Yes       | `inline`                                                                  | **Must be `inline` on Vercel** (uses `@vercel/functions` `waitUntil`; persistent BullMQ workers cannot run on serverless) |
| `CORS_ORIGINS`          | Yes       | `https://green-harvest.vercel.app`                                        | Comma-separated allowed Web origins, **no trailing slash**. Update once Web project URL/custom domain is known            |
| `JWT_ACCESS_SECRET`     | Yes       | _(64-char random hex from Step 5)_                                        | Minimum 32 characters                                                                                                     |
| `JWT_REFRESH_SECRET`    | Yes       | _(different 64-char random hex from Step 5)_                              | Minimum 32 characters                                                                                                     |
| `SMTP_HOST`             | Yes       | `smtp.resend.com`                                                         | Your SMTP hostname                                                                                                        |
| `SMTP_PORT`             | Yes       | `465` or `587`                                                            | `465` = SSL/TLS, `587` = STARTTLS                                                                                         |
| `SMTP_USER`             | Yes       | `<smtp-username>`                                                         | SMTP auth username                                                                                                        |
| `SMTP_PASS`             | Yes       | `<smtp-password>`                                                         | SMTP auth password / API key                                                                                              |
| `SMTP_FROM`             | Yes       | `Green Harvest <no-reply@yourdomain.com>`                                 | Must match a verified sender                                                                                              |
| `CONTACT_TO_EMAIL`      | Yes       | `support@yourdomain.com`                                                  | Recipient email address for `POST /api/contact` notifications (reply-to is set to sender)                                 |
| `COMMISSION_PERCENT`    | No        | `10`                                                                      | Default marketplace commission percentage (`0`–`100`)                                                                     |
| `LOG_LEVEL`             | No        | `info`                                                                    | One of `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`                                                       |
| `DEMO_MODE`             | Yes       | `false`                                                                   | **Always `false` in production**                                                                                          |
| `DEMO_OTP`              | No        | `123456`                                                                  | Ignored when `DEMO_MODE=false` (must still be 6 digits if set)                                                            |
| `CLOUDINARY_CLOUD_NAME` | Yes       | `<your-cloud-name>`                                                       | From Cloudinary Settings → API Keys                                                                                       |
| `CLOUDINARY_API_KEY`    | Yes       | `<your-api-key>`                                                          | Key must have Master Admin / upload+delete permissions                                                                    |
| `CLOUDINARY_API_SECRET` | Yes       | `<your-api-secret>`                                                       | Keep secret                                                                                                               |
| `CLOUDINARY_FOLDER`     | No        | `green-harvest/products`                                                  | Target Cloudinary folder                                                                                                  |
| `SEED_ADMIN_EMAIL`      | Seed only | `admin@yourdomain.com`                                                    | Email for the real admin created by `db:seed`                                                                             |
| `SEED_ADMIN_PASSWORD`   | Seed only | `<strong-password>`                                                       | Optional password hash seed value (login uses Email OTP)                                                                  |

5. Click **Deploy** and note the deployed API URL (e.g., `https://green-harvest-api.vercel.app`).
6. Confirm `https://green-harvest-api.vercel.app/api/health` returns `{"status":"ok"}`.

---

## Step 7: Deploy Vercel Project 2 — Web (`apps/web`)

1. In [Vercel Dashboard](https://vercel.com/new), click **Add New → Project** and import the **same** Git repository a second time.
2. Name the project (e.g., `green-harvest-web`).
3. Configure **Project Settings**:
   - **Root Directory:** `apps/web`
   - **Framework Preset:** `Next.js` (auto-detected)
   - **Node.js Version:** `22.x`
   - **Install / Build Command:** Leave default (Vercel detects `pnpm` and runs `next build`)
4. Add the environment variable below:

### Web Project Environment Variables (`apps/web`)

| Variable  | Required | Production Value / Example             | Notes                                                                                                                                                                 |
| --------- | -------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_URL` | Yes      | `https://green-harvest-api.vercel.app` | Deployed API Vercel URL, **no trailing slash**. Used in `apps/web/next.config.ts` to rewrite `/api/:path*` → `${API_URL}/api/:path*` so auth cookies stay first-party |

5. Click **Deploy** and note the deployed Web URL (e.g., `https://green-harvest-web.vercel.app` or your custom domain).
6. **Sync `CORS_ORIGINS`:** Go back to the **API Vercel project → Settings → Environment Variables**, set `CORS_ORIGINS` to the exact Web URL (e.g., `https://green-harvest-web.vercel.app`, or comma-separated if using both a custom domain and `.vercel.app`), and trigger a **Redeploy** of the API project.

---

## Step 8: Run Production Migrations & Initial Seed

Run migrations against your Neon **direct** connection string (`DIRECT_URL`) from your local machine (or CI/CD):

```bash
# PowerShell
$env:DATABASE_URL="postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/<db>?sslmode=require"
$env:DIRECT_URL="postgresql://<user>:<password>@<endpoint>.<region>.aws.neon.tech/<db>?sslmode=require"
$env:SEED_ADMIN_EMAIL="admin@yourdomain.com"

pnpm --filter @green-harvest/api exec prisma migrate deploy
pnpm --filter @green-harvest/api run db:seed
```

```bash
# Bash / macOS / Linux
export DATABASE_URL="postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/<db>?sslmode=require"
export DIRECT_URL="postgresql://<user>:<password>@<endpoint>.<region>.aws.neon.tech/<db>?sslmode=require"
export SEED_ADMIN_EMAIL="admin@yourdomain.com"

pnpm --filter @green-harvest/api exec prisma migrate deploy
pnpm --filter @green-harvest/api run db:seed
```

> `db:seed` is idempotent—running it again will not create duplicate cities, categories, users, or products.

---

## Step 9: Post-Deployment Verification Checklist

1. **First-party rewrite health:** Open `https://<your-web-domain>/api/health` → expect `{"status":"ok"}`.
2. **OpenAPI docs:** Open `https://<your-web-domain>/api/docs` → Swagger UI loads and lists all routes.
3. **Catalog & localization:** Open `https://<your-web-domain>/bn` and `https://<your-web-domain>/en` → seeded cities, categories, and 12 products render with images.
4. **OTP email & auth cookies:** Register or sign in on `/en/login` using your email → 6-digit OTP arrives via SMTP, verification succeeds, and reloading the page keeps you signed in.
5. **Cloudinary upload:** As an approved farmer, upload a product image (< 4 MB) → image uploads to Cloudinary and displays on the product card.
6. **Admin access:** Sign in with `SEED_ADMIN_EMAIL` → `/admin` loads marketplace summary stats, pending farmers, pending products, orders, settings, and payouts.
