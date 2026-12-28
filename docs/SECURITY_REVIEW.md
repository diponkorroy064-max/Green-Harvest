# Security Review — Green Harvest

**Scope:** Read-only security audit of authentication, route ownership checks, rate limiting, file uploads, personal data (PII) exposure, and secret management across `apps/api`, `apps/web`, and infrastructure configs. No application code was modified as part of this review.

---

## Executive Summary

Overall security posture is solid for a marketplace MVP: httpOnly `SameSite=Lax` JWT cookies with rotating refresh token families, hashed 6-digit OTPs with Redis TTL, strict Zod input validation, Prisma-only data access in services, ownership-scoped queries on consumer/farmer resources, Multer memory storage with Sharp real-format validation, and no `.env` secrets tracked in git.

The findings below identify concrete hardening gaps—most notably CSRF origin enforcement when headers are absent, preventing accidental `DEMO_MODE=true` in production, expanding rate limits beyond auth routes, hardening Sharp against decompression bombs, and rejecting placeholder JWT secrets in production.

---

## 1. Authentication & Session Security

### F-01 — CSRF Origin Check Allows State-Changing Requests When Both `Origin` and `Referer` Are Omitted

- **Severity:** High
- **File:** `apps/api/src/middleware/csrf-origin.ts` (lines 15–40)
- **Risk:** `verifyAllowedOrigin` validates `Origin` or `Referer` only when present; if both headers are absent on a `POST`, `PATCH`, `PUT`, or `DELETE` request, it calls `next()`. Browser requests that suppress `Referer` (`Referrer-Policy: no-referrer`) or non-CORS requests without `Origin` could bypass CSRF protection while still carrying `gh_access_token` cookies.
- **Suggested Fix:** Require at least one of `Origin` or `Referer` to be present and match `env.CORS_ORIGINS` on all state-changing requests (or whenever an auth cookie is present on the request).

### F-02 — `DEMO_MODE=true` Is Not Blocked in Production

- **Severity:** High
- **File:** `apps/api/src/config/env.ts` (lines 41–49), `apps/api/src/modules/auth/auth.service.ts` (lines 225–254)
- **Risk:** `envSchema` allows `DEMO_MODE=true` even when `NODE_ENV=production`. If accidentally enabled in production, any attacker can sign in to seeded demo accounts using the static 6-digit `DEMO_OTP` (`123456` by default) without email verification.
- **Suggested Fix:** Add a `.superRefine()` check in `envSchema` (`apps/api/src/config/env.ts`) that fails startup whenever `NODE_ENV === 'production' && DEMO_MODE === true`.

### F-03 — Deactivated Users Retain API Access Until Access JWT Expires (Up to 15 Minutes)

- **Severity:** Medium
- **File:** `apps/api/src/middleware/auth.ts` (lines 10–38)
- **Risk:** `requireAuth` trusts the stateless JWT claims without checking `User.isActive` or a revocation list. If an admin deactivates a compromised account (`isActive = false`), existing access tokens remain valid for up to 15 minutes on routes that do not re-query `User.isActive`.
- **Suggested Fix:** Maintain a short-TTL Redis blocklist (`auth:revoked:user:<userId>`, TTL 15 minutes) written whenever a user is deactivated or logged out, and reject blocked users in `requireAuth`.

### F-04 — Non-Atomic OTP Attempt Counter Allows Concurrent Brute-Force Race

- **Severity:** Medium
- **File:** `apps/api/src/modules/auth/auth.service.ts` (lines 277–304)
- **Risk:** `verifyOtp` reads the OTP JSON from Redis (`redis.get`), increments `attempts` in Node.js, and writes it back (`redis.set(..., 'KEEPTTL')`). Parallel requests can read the same `attempts` value and exceed the 5-attempt cap within the IP/email rate-limit window.
- **Suggested Fix:** Store OTP failed attempts in a separate Redis key incremented atomically with `redis.incr` (or execute the check-and-increment in a Redis Lua script).

### F-05 — Deactivated Account Enumeration on `POST /api/auth/request-otp`

- **Severity:** Low
- **File:** `apps/api/src/modules/auth/auth.service.ts` (lines 180–187)
- **Risk:** Returning `403 "Account is deactivated"` distinguishes deactivated email addresses from active or unregistered ones.
- **Suggested Fix:** Return the standard `200` response without sending an OTP email for deactivated accounts (or enforce uniform responses across account states).

---

## 2. Route Ownership & Authorization Audit

### Route-by-Route Ownership Matrix

| Route Group                                                            | Auth & Role Guard                      | Ownership Check Verified                                                                      |
| ---------------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `GET /api/health`, `/api/docs`, `/api/docs/openapi.json`               | Public                                 | N/A                                                                                           |
| `POST /api/auth/request-otp`, `verify-otp`, `refresh`, `logout`        | Public (OTP/cookie validated)          | Scoped to email / refresh token owner                                                         |
| `GET /api/auth/me`                                                     | `requireAuth`                          | Scoped to `req.auth.userId`                                                                   |
| `GET /api/catalog`, `GET /api/catalog/:id`                             | Public                                 | Returns only `APPROVED`, in-stock, unexpired products                                         |
| `GET /api/cities`, `GET /api/categories`                               | Public                                 | Returns only active records                                                                   |
| `POST/PATCH /api/cities/*`, `/api/categories/*`                        | `requireAuth`, `ADMIN`                 | Admin-only; demo admin blocked by `blockDemoAdminWrites`                                      |
| `GET/POST/PATCH/DELETE /api/addresses/*`                               | `requireAuth`, `CONSUMER`              | Scoped by `where: { id, userId }`; returns `404` for other users                              |
| `GET/POST /api/farmers/me`                                             | `requireAuth`, `FARMER`                | Scoped to `req.auth.userId`                                                                   |
| `GET /api/farmers/pending`, `PATCH /api/farmers/:id/approve\|reject`   | `requireAuth`, `ADMIN`                 | Admin-only (see **F-06**)                                                                     |
| `GET/POST/PATCH/DELETE /api/products/mine/*`                           | `requireAuth`, `requireApprovedFarmer` | Scoped by `farmerId`; image delete joins `product: { farmerId }` (see **F-07**)               |
| `GET /api/products/pending`, `PATCH /api/products/:id/approve\|reject` | `requireAuth`, `ADMIN`                 | Enforces `status === PENDING`                                                                 |
| `POST /api/orders`                                                     | `requireAuth`, `CONSUMER`              | Verifies `address.findFirst({ id, userId })`                                                  |
| `GET /api/orders`, `GET /api/orders/:id`                               | `requireAuth`                          | `CONSUMER` scoped by `consumerId`; `FARMER` scoped by `items.some.farmerId`; `ADMIN` sees all |
| `PATCH /api/orders/:id/cancel`                                         | `requireAuth`, `CONSUMER`              | Scoped by `consumerId` and `PENDING` status                                                   |
| `PATCH /api/orders/:id/status`                                         | `requireAuth`, `ADMIN`                 | Enforces allowed status transitions                                                           |
| `GET /api/payouts/mine`                                                | `requireAuth`, `FARMER`                | Scoped to `req.auth.userId`                                                                   |
| `GET/POST /api/payouts`, `PATCH /api/payouts/:id/mark-paid`            | `requireAuth`, `ADMIN`                 | Admin-only; transactional item locking prevents double payout                                 |
| `POST /api/reviews`                                                    | `requireAuth`, `CONSUMER`              | Verifies `orderItem.order.consumerId === consumerId` and `DELIVERED` status                   |
| `GET /api/stats/summary`                                               | `requireAuth`, `ADMIN`                 | Admin-only                                                                                    |

### F-06 — Admin Farmer Approval/Rejection Does Not Enforce `PENDING`-Only State Check

- **Severity:** Medium
- **File:** `apps/api/src/modules/farmers/farmers.service.ts` (lines 110–142)
- **Risk:** Unlike product approval/rejection, `approveFarmerProfile` and `rejectFarmerProfile` update any `FarmerProfile` by `id` regardless of current status. A replayed or mistaken request can flip an already `APPROVED` or `REJECTED` farmer without conflict detection.
- **Suggested Fix:** Check `status === FarmerApprovalStatus.PENDING` (or use a conditional update `where: { id, status: FarmerApprovalStatus.PENDING }`) and throw `AppError.conflict` (`409`) if the profile is not pending.

### F-07 — Max 4 Product Images Check Has a TOCTOU Concurrency Race

- **Severity:** Low
- **File:** `apps/api/src/modules/products/products.service.ts` (lines 310–357)
- **Risk:** `product.images.length >= MAX_PRODUCT_IMAGES` is checked before uploading to Cloudinary and inserting the DB row. Two simultaneous image upload requests for the same product can both pass the check and persist more than 4 images.
- **Suggested Fix:** Re-validate the image count inside a transaction locking the parent `Product` row before inserting `ProductImage`, and delete the newly uploaded Cloudinary asset if the limit is exceeded.

---

## 3. Rate Limiting

### F-08 — Missing Rate Limits on Expensive Non-Auth Endpoints

- **Severity:** Medium
- **File:** `apps/api/src/app.ts` (lines 20–56), `apps/api/src/modules/products/products.routes.ts` (lines 67–74), `apps/api/src/modules/orders/orders.routes.ts` (lines 19–25)
- **Risk:** Only `/api/auth/request-otp`, `/api/auth/verify-otp`, and `/api/auth/refresh` apply `createRedisRateLimiter`. Endpoints such as `POST /api/products/mine/:id/images` (CPU-intensive Sharp transcoding + external Cloudinary quota), `POST /api/orders` (DB transactions + email queue), and `GET /api/catalog` (search queries) have no rate limit, creating DoS and quota-exhaustion exposure.
- **Suggested Fix:** Add a global IP rate limiter in `apps/api/src/app.ts` plus stricter per-user/per-IP limits on image uploads (`POST /api/products/mine/:id/images`), order placement (`POST /api/orders`), and catalog search (`GET /api/catalog`).

### F-09 — Hardcoded `trust proxy` Hop Count Can Allow `X-Forwarded-For` Spoofing

- **Severity:** Medium
- **File:** `apps/api/src/app.ts` (line 20), `apps/api/src/modules/auth/auth.routes.ts` (lines 25–27)
- **Risk:** `app.set('trust proxy', 1)` always trusts one proxy hop. If the API is ever exposed directly without a reverse proxy (or behind a multi-hop CDN), clients can spoof `X-Forwarded-For` to bypass IP-based rate limits (`req.ip`).
- **Suggested Fix:** Make the `trust proxy` setting configurable via an environment variable (`TRUST_PROXY`, defaulting to `1` on Vercel/single proxy and `false` when directly exposed) and document the proxy requirement.

---

## 4. Upload Security Checks

### F-10 — Sharp Processing Lacks Explicit Pixel/Frame Limits (Decompression Bomb Risk)

- **Severity:** Medium
- **File:** `apps/api/src/lib/image-processor.ts` (lines 1–40)
- **Risk:** Multer correctly enforces memory storage, 1 file per request, and a 4 MB byte limit (`apps/api/src/middleware/upload.ts`), and Sharp inspects real magic bytes to reject spoofed extensions. However, a small (<4 MB) crafted PNG, GIF, or TIFF with extreme pixel dimensions or many frames can cause high memory/CPU usage during decoding—particularly dangerous in serverless functions.
- **Suggested Fix:** Pass explicit limits to Sharp (e.g., `sharp(inputBuffer, { limitInputPixels: 25_000_000, animated: false })`) and narrow `ALLOWED_IMAGE_FORMATS` to `jpeg`, `png`, `webp`, and `avif`.

### F-11 — Cloudinary Asset Deletion Result Is Not Checked

- **Severity:** Low
- **File:** `apps/api/src/lib/cloudinary.ts` (lines 58–66), `apps/api/src/modules/products/products.service.ts` (lines 382–406)
- **Risk:** `deleteCloudinaryAsset` awaits `cloudinary.uploader.destroy(...)` without verifying whether Cloudinary returned `result: 'ok'` or `'not found'`, which can leave orphaned assets or hide misconfigured delete permissions.
- **Suggested Fix:** Inspect the returned `{ result }` value from `cloudinary.uploader.destroy` and log or raise an error when deletion returns an unexpected status.

---

## 5. Personal Data (PII) Leakage

**Verified Positive Controls:**

- Farmer order list and detail (`apps/api/src/modules/orders/orders.service.ts`, lines 675–860) exclude consumer email, consumer phone, and `shippingAddressSnapshot`, returning only the city name and the farmer's own items.
- Public catalog and product detail (`apps/api/src/modules/catalog/catalog.service.ts`) expose only farmer `name`, `farmName`, and `district` (no email, phone, or payout details), and reviews expose only `consumerName`.

### F-12 — Read-Only Demo Admin Can Read All Real User PII When `DEMO_MODE=true`

- **Severity:** Medium
- **File:** `apps/api/src/middleware/demo-readonly.ts` (lines 9–40), `apps/api/src/modules/farmers/farmers.service.ts` (lines 90–108), `apps/api/src/modules/orders/orders.service.ts` (lines 146–155)
- **Risk:** `demo-admin@greenharvest.demo` has `role: 'ADMIN'` and is permitted on all `GET` endpoints. If `DEMO_MODE=true` is enabled on an environment with real users, anyone using `DEMO_OTP` can view consumer emails, phone numbers, delivery addresses (`GET /api/orders`), and farmer emails, phones, and `payoutAccountDetails` (`GET /api/farmers/pending`).
- **Suggested Fix:** Enforce **F-02** so `DEMO_MODE=true` is impossible in production, and redact or mask PII fields (`email`, `phone`, `shippingAddressSnapshot`, `payoutAccountDetails`) whenever the authenticated user is the demo admin.

### F-13 — Interactive OpenAPI Docs Are Publicly Exposed Without Environment Gate

- **Severity:** Low
- **File:** `apps/api/src/modules/docs/docs.routes.ts` (lines 1–7), `apps/api/src/app.ts` (line 36)
- **Risk:** `/api/docs` and `/api/docs/openapi.json` expose all internal admin endpoints and schemas to unauthenticated callers in production, aiding attacker reconnaissance.
- **Suggested Fix:** Gate `/api/docs` behind an explicit environment flag (e.g., `ENABLE_API_DOCS=true`) or require `ADMIN` authentication when `NODE_ENV === 'production'`.

### F-14 — Unredacted Error Objects in 5xx Server Logs

- **Severity:** Low
- **File:** `apps/api/src/middleware/error-handler.ts` (lines 51–63), `apps/api/src/lib/cloudinary.ts` (line 43), `apps/api/src/lib/logger.ts`
- **Risk:** Logging full `err` or third-party SDK error objects on 5xx responses may inadvertently capture sensitive headers, cookies, or provider credentials in log aggregation platforms.
- **Suggested Fix:** Configure Pino's `redact` option in `apps/api/src/lib/logger.ts` to scrub sensitive keys (such as `req.headers.cookie`, `req.headers.authorization`, `*.password`, `*.api_secret`, and `*.token`).

---

## 6. Secrets & Configuration Hygiene

**Verified Positive Controls:**

- `git ls-files` confirms `.env` is not tracked in git.
- `.gitignore` and `.dockerignore` both exclude `.env` and `.env.*` (while keeping `.env.example`).
- `.env.example` contains only non-sensitive placeholder values.

### F-15 — Predictable Fallback JWT Secrets in `docker-compose.yml`

- **Severity:** Medium
- **File:** `docker-compose.yml` (lines 16–17), `apps/api/src/config/env.ts` (lines 37–40)
- **Risk:** `docker-compose.yml` defaults `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` to known placeholder strings (`dev-access-secret-change-me-at-least-32-chars` / `dev-refresh-secret-change-me-at-least-32-chars`). If deployed to staging or production without overriding those variables, any attacker can forge valid `ADMIN` JWTs.
- **Suggested Fix:** Reject known placeholder secret values in `envSchema` (`apps/api/src/config/env.ts`) when `NODE_ENV === 'production'`, and require explicit secrets (`${JWT_ACCESS_SECRET:?...}`) in production compose/deployment configs.

### F-16 — Farmer `payoutAccountDetails` Stored as Plaintext in PostgreSQL

- **Severity:** Low
- **File:** `apps/api/prisma/schema.prisma` (line 76), `apps/api/src/modules/farmers/farmers.service.ts` (line 36)
- **Risk:** Mobile-banking or bank account numbers in `FarmerProfile.payoutAccountDetails` are stored in plaintext, increasing exposure if a database snapshot or backup leaks.
- **Suggested Fix:** Ensure managed database encryption at rest is enabled in production, and consider application-level encryption plus masked display (e.g., last 4 digits) in non-essential API responses.
