# Green Harvest

A commission-based agricultural produce marketplace in Bangladesh connecting verified local farmers directly with consumers in **Dhaka**, **Rajshahi**, and **Chattogram** using **Cash on Delivery (COD)**, with full **Bangla (`/bn`)** and **English (`/en`)** localization.

---

## The Problem

Fresh produce in Bangladesh typically passes through multiple intermediaries between farms and urban kitchens—reducing farmer margins, inflating retail prices, and obscuring when produce was actually harvested. **Green Harvest** solves this by letting approved farmers list produce directly with explicit harvest dates and shelf life, admins verify quality and manage fulfillment, and consumers order fresh produce with transparent city-based delivery fees and Cash on Delivery.

---

## Features

### Consumer (`CONSUMER`)

- Browse public catalog of approved, in-stock, unexpired produce with city selector, category filter, Bangla/English search, sorting, and URL-persisted pagination.
- View product details: photo gallery, grade, harvest date, remaining days of freshness (`harvestDate + shelfLifeDays`), farmer district, ratings, and reviews.
- Redux Toolkit cart with hydration-safe `localStorage` persistence and city-availability warnings.
- Manage delivery addresses with Bangladeshi phone validation.
- Place Cash on Delivery orders with server-computed pricing, commission snapshots, delivery fees, atomic stock decrement, and `Idempotency-Key` double-submit protection.
- Track order status timeline (`PENDING → CONFIRMED → COLLECTED → DELIVERED`), cancel own `PENDING` orders (restoring stock once), and submit one verified review (1–5 stars) per delivered order item.

### Farmer (`FARMER`)

- Create and track farmer profile approval status (`PENDING`, `APPROVED`, `REJECTED` with visible rejection reasons).
- Approved farmers create, edit, and archive produce listings (editing title or price automatically resets status to `PENDING` for re-approval).
- Upload up to 4 product images per listing (4 MB limit, Sharp magic-byte validation, resized to max 1200px WebP in memory, stored on Cloudinary).
- View received order items (with consumer email and private address stripped), pending/paid net earnings (`lineTotal - commission`), and payout history.

### Admin (`ADMIN`)

- Marketplace summary dashboard: order counts by status, delivered sales, platform commission, farmer net earnings, and payout totals.
- Review and approve/reject pending farmers and pending products with reasons.
- Filter orders by city and status and advance orders along allowed state-machine transitions.
- Manage active delivery cities (with fees) and categories (with Redis cache invalidation).
- Create transactional farmer payouts (preventing any delivered item from entering two payouts) and mark payouts `PAID`.

### Platform

- Passwordless 6-digit Email OTP login & registration with `httpOnly`, `SameSite=Lax` access JWT (15 min) + rotating refresh token families (7 days) and Origin checks.
- Bilingual UI in **Bangla** (default `/bn`, `Hind Siliguri` web font) and **English** (`/en`) via `next-intl`.
- Interactive OpenAPI 3.0.3 documentation generated from Zod schemas at `/api/docs` (`/api/docs/openapi.json`).

---

## Live Links

> Replace the placeholder URLs below after completing [docs/DEPLOY.md](./docs/DEPLOY.md).

- **Web App:** `https://<your-web-project>.vercel.app`
- **API Health:** `https://<your-web-project>.vercel.app/api/health`
- **API Docs (Swagger UI):** `https://<your-web-project>.vercel.app/api/docs`

---

## Demo Accounts

When `DEMO_MODE=true` is enabled (local/staging only; never enable in production), the seeded demo accounts accept `DEMO_OTP` (`123456` by default) without sending email:

| Role                       | Email                          | OTP      | Notes                                                       |
| -------------------------- | ------------------------------ | -------- | ----------------------------------------------------------- |
| **Consumer**               | `consumer@greenharvest.demo`   | `123456` | Pre-seeded consumer account                                 |
| **Farmer**                 | `farmer1@greenharvest.demo`    | `123456` | Approved farmer with seeded produce                         |
| **Demo Admin (Read-Only)** | `demo-admin@greenharvest.demo` | `123456` | Can view all admin dashboards; returns `403` on every write |

> The real admin account (`SEED_ADMIN_EMAIL`) is never treated as a demo account and always requires a real OTP email.

---

## Screenshots

Planned screenshot captures for showcasing the live deployment (store in `docs/screenshots/`):

- [ ] `docs/screenshots/catalog-bn.png` — Bangla home page with city selector, category filters, and produce grid
- [ ] `docs/screenshots/catalog-en.png` — English catalog view with search & pagination
- [ ] `docs/screenshots/product-detail.png` — Product detail page with freshness countdown, farmer district, and reviews
- [ ] `docs/screenshots/checkout-cod.png` — Cart and Cash on Delivery checkout summary
- [ ] `docs/screenshots/consumer-order-timeline.png` — Consumer order detail with status timeline and review form
- [ ] `docs/screenshots/farmer-dashboard.png` — Farmer product management, image uploader, and earnings summary
- [ ] `docs/screenshots/admin-dashboard.png` — Admin marketplace stats, orders by city/status, and payout management
- [ ] `docs/screenshots/openapi-docs.png` — Interactive Swagger UI at `/api/docs`

---

## Architecture

```mermaid
flowchart LR
  User["Browser (Bangla / English)"] --> Web["apps/web (Next.js App Router, Tailwind, Redux Toolkit, next-intl)"]
  Web -->|"/api/* first-party rewrite"| Api["apps/api (Express 5, TypeScript, Zod, Multer + Sharp)"]
  Api -->|"Prisma 7 (pooled DATABASE_URL)"| Pg["PostgreSQL 17 / Neon"]
  Api -->|"ioredis (OTP, refresh tokens, rate limits, cache)"| Redis["Redis 7 / Upstash"]
  Api -->|"WebP uploads (memory only)"| Cld["Cloudinary"]
  Api -->|"Nodemailer (OTP & order emails)"| Smtp["SMTP / Mailpit"]
  Api -->|"QUEUE_DRIVER=bullmq (local/Docker)"| Worker["BullMQ Worker"]
  Worker --> Redis
  Worker --> Smtp
  Api -.->|"QUEUE_DRIVER=inline (Vercel waitUntil)"| Smtp
```

### Documentation Links

- **Database ERD:** [docs/ERD.md](./docs/ERD.md)
- **Product Requirements:** [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md)
- **Security Review:** [docs/SECURITY_REVIEW.md](./docs/SECURITY_REVIEW.md)
- **Production Deployment Guide:** [docs/DEPLOY.md](./docs/DEPLOY.md)
- **Project Conventions:** [AGENTS.md](./AGENTS.md)

---

## Local Setup (Fresh Clone)

### Prerequisites

- **Node.js** `22.x` (or `20.19+`)
- **pnpm** `12.16.1` (`corepack enable && corepack prepare pnpm@12.16.1 --activate`)
- **Docker Desktop** (for local PostgreSQL, Redis, and Mailpit)

### 1. Clone and configure environment

```bash
git clone <your-repo-url>
cd GreenHarvest
cp .env.example .env
```

### 2. Install workspace dependencies

```bash
pnpm install
```

_(Automatically runs `prisma generate` via `apps/api`'s `postinstall` script.)_

### 3. Start local services (PostgreSQL, Redis, Mailpit)

```bash
docker compose up -d
docker compose ps
```

Wait until `postgres`, `redis`, and `mailpit` report `healthy`.

### 4. Apply migrations and seed demo data

```bash
pnpm --filter @green-harvest/api run db:deploy
pnpm --filter @green-harvest/api run db:seed
```

_(Running `db:seed` multiple times is idempotent and creates no duplicates.)_

### 5. Run the development servers

```bash
pnpm -r --parallel dev
```

_(Optional: in a second terminal, run the BullMQ background email worker: `pnpm --filter @green-harvest/api worker`.)_

### 6. Open locally

- **Web App:** http://localhost:3000 (defaults to `/bn`; switch to `/en` in the header)
- **API Health:** http://localhost:4000/api/health
- **API Docs (Swagger UI):** http://localhost:4000/api/docs
- **Mailpit Inbox (local OTP & order emails):** http://localhost:8025

### Full-Stack Docker Compose (Optional)

Run the entire stack—PostgreSQL, Redis, Mailpit, API, BullMQ Worker, and Web—in containers:

```bash
docker compose --profile full up --build
```

### Quality & Verification Scripts

```bash
pnpm lint        # Prettier check across the monorepo
pnpm typecheck   # TypeScript typecheck for apps/api and apps/web
pnpm test        # Vitest + Supertest integration suite against TEST_DATABASE_URL
pnpm build       # Production build for apps/api and apps/web
```

---

## Decisions & Trade-offs

| Decision                                                                              | Trade-off                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inline jobs via `@vercel/functions` `waitUntil` (`QUEUE_DRIVER=inline`) on Vercel** | Avoids provisioning a separate worker host for Vercel deployments, but **inline jobs have no automatic retries or dead-letter queue**—failures are logged only. Local and Docker deployments use `QUEUE_DRIVER=bullmq` with Redis-backed retries and a dedicated worker process. |
| **First-party `/api/*` rewrite in Next.js (`apps/web/next.config.ts`)**               | Keeps `httpOnly`, `SameSite=Lax` auth cookies first-party across two Vercel projects without third-party cookie restrictions, at the cost of proxying API requests through the Next.js deployment.                                                                               |
| **Passwordless Email OTP + Rotating Refresh Tokens**                                  | Removes password storage/reuse risk and simplifies registration, while making login dependent on SMTP deliverability and latency.                                                                                                                                                |
| **Conditional atomic stock update (`stock >= quantity`) + `Idempotency-Key`**         | Prevents overselling under concurrent checkout and duplicate orders on double-clicks without locking entire tables, while requiring clients to supply an `Idempotency-Key` header.                                                                                               |
| **Cash on Delivery (COD) only**                                                       | Fits Bangladesh's local produce market and avoids payment gateway overhead, while requiring admin confirmation and explicit stock restoration on cancellation.                                                                                                                   |
| **In-memory Multer + Sharp WebP pipeline to Cloudinary**                              | Writes nothing to disk so uploads work on read-only serverless filesystems, while capping uploads at 4 MB and 1 file per request to bound serverless memory usage.                                                                                                               |
| **Strict 4-file API modules with Prisma confined to `*.service.ts`**                  | Keeps routes, controllers, and Zod schemas decoupled from database access and makes OpenAPI generation and testing straightforward, at the cost of slightly more boilerplate per module.                                                                                         |
