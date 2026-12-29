# Upgrade Plan — Home & Catalog Inventory

Read-only inspection of `apps/web` and `apps/api` documenting how the current home/catalog experience is rendered, how URL-backed filters and pagination work, what the catalog API accepts and returns, and every link that currently points to `/` as the catalog. No application code was changed.

---

## 1. Files Rendering the Current Home & Catalog

### Web App (`apps/web`)

- **`apps/web/src/app/[locale]/layout.tsx`** — Locale layout (`/bn` default, `/en`), loads `Hind_Siliguri` via `next/font/google`, wraps pages in `NextIntlClientProvider`, `StoreProvider`, `AuthProvider`, `SiteHeader`, and `SiteFooter`.
- **`apps/web/src/app/[locale]/page.tsx`** — Home page (`/[locale]`). Renders the hero banner (badge, title, description, `/login` and `/register` CTAs, city/COD badges), mounts `<CatalogBrowser />` inside `<Suspense>`, and renders the 3 feature cards below the catalog.
- **`apps/web/src/components/catalog/catalog-browser.tsx`** — Client component that renders the full interactive catalog: city selector pills (with delivery fees), cart city-availability warning banner, search bar, category dropdown, sort dropdown, active filter count/clear button, responsive 1/2/3-column product card grid, loading/empty/error states, and pagination bar.
- **`apps/web/src/lib/catalog-api.ts`** — Typed API client functions (`fetchPublicCities`, `fetchPublicCategories`, `fetchCatalogProducts`) and TypeScript DTO interfaces (`CatalogProduct`, `CatalogProductDetail`, `CatalogListResponse`, `CatalogQueryInput`, `CatalogSort`, `PublicCity`, `PublicCategory`).
- **`apps/web/src/components/catalog/product-detail-view.tsx`** & **`apps/web/src/app/[locale]/products/[id]/page.tsx`** — Product detail page linked from each catalog card (`/products/${product.id}`), with image gallery, grade, harvest date, freshness countdown, farmer district, reviews, add-to-cart, and page metadata.
- **`apps/web/src/store/cart-slice.ts`** — Redux Toolkit cart slice used by `CatalogBrowser` (`setSelectedCity`, `selectCartHydrated`, `selectCartItems`, `selectUnavailableItemsForCity`, `removeUnavailableForCity`) to warn when switching cities makes existing cart items unavailable.
- **`apps/web/src/components/layout/site-header.tsx`** & **`apps/web/src/components/layout/site-footer.tsx`** — Shared navigation header and footer.
- **`apps/web/messages/bn.json`** & **`apps/web/messages/en.json`** — Localization namespaces (`Home`, `Catalog`, `Nav`, `Cart`, `Common`, `Metadata`) supplying all visible strings.
- **`apps/web/src/i18n/routing.ts`** & **`apps/web/src/i18n/navigation.ts`** — `next-intl` locale routing (`/bn`, `/en`) and locale-aware `Link`, `usePathname`, and `useRouter`.

### API (`apps/api`)

- **`apps/api/src/app.ts`** — Mounts `catalogRouter` at `/api/catalog`, `citiesRouter` at `/api/cities`, and `categoriesRouter` at `/api/categories`.
- **`apps/api/src/modules/catalog/catalog.routes.ts`** — Defines `GET /` and `GET /:id` with `validate(...)`.
- **`apps/api/src/modules/catalog/catalog.controller.ts`** — Handles `listCatalogController` and `getCatalogItemController`.
- **`apps/api/src/modules/catalog/catalog.service.ts`** — Executes Prisma queries, freshness filtering, sorting, pagination, and Redis versioned caching (`cache:catalog:v<N>:...`, 120 s TTL) with `invalidateCatalogCache()`.
- **`apps/api/src/modules/catalog/catalog.schema.ts`** — Zod validation schemas `catalogListQuerySchema` and `catalogIdParamsSchema`.

---

## 2. How Filters and Pagination Work

All filter and pagination state lives in the browser URL query string inside **`apps/web/src/components/catalog/catalog-browser.tsx`** so reloading or sharing the URL preserves the exact view:

1. **URL Reading (`catalog-browser.tsx`, lines 66–70):**
   - Reads `city`, `category`, `search`, `sort` (validated against `['newest', 'price_asc', 'price_desc', 'freshness']`, defaulting to `'newest'`), and `page` (parsed integer `>= 1`, defaulting to `1`) from `useSearchParams()`.
   - Keeps a local `searchDraft` state synced with URL `search` (`lines 72, 79–81`) so typing does not fire a request on every keystroke; submitting the search form commits `searchDraft.trim()` to the URL (`lines 150–153`).
2. **Metadata Fetching (`catalog-browser.tsx`, lines 83–99):**
   - Loads active cities (`GET /api/cities`) and categories (`GET /api/categories`) once on mount via `fetchPublicCities()` and `fetchPublicCategories()` (`apps/web/src/lib/catalog-api.ts`).
3. **Catalog Fetching (`catalog-browser.tsx`, lines 101–125):**
   - Calls `fetchCatalogProducts({ city, category, search, sort, page, limit: 9 })` whenever any URL param changes (`PAGE_LIMIT = 9`, line 37).
   - `fetchCatalogProducts` (`apps/web/src/lib/catalog-api.ts`, lines 110–125) omits empty params and omits `page` when `page <= 1`, sending `GET /api/catalog?...` with `skipAuthRefresh: true`.
4. **URL Mutation & Page Reset (`catalog-browser.tsx`, lines 127–148):**
   - `updateUrlParams(updates, resetPage = true)` clones `URLSearchParams`, deletes empty/null keys, strips default `sort=newest` and `page=1` to keep URLs clean, and calls `router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })`.
   - Changing **city** (also dispatches `setSelectedCity` in `apps/web/src/store/cart-slice.ts`), **category** (stores category `slug`), **search**, **sort**, or clicking **Clear filters** passes `resetPage = true` (resets to page 1).
   - Clicking **Previous** or **Next** pagination buttons (`lines 456–482`, rendered when `catalog.pagination.totalPages > 1`) calls `updateUrlParams({ page: String(...) }, false)`.

---

## 3. Catalog API Parameters & Behavior

### `GET /api/catalog`

- **Defined in:** `apps/api/src/modules/catalog/catalog.routes.ts` (line 8), validated by `catalogListQuerySchema` in `apps/api/src/modules/catalog/catalog.schema.ts` (lines 7–14), handled by `listCatalogProducts` in `apps/api/src/modules/catalog/catalog.service.ts` (lines 215–311).

| Query Parameter | Type / Validation (`catalog.schema.ts`)                  | Default    | Behavior (`catalog.service.ts`)                                                                                                                                                               |
| --------------- | -------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `city`          | `string` (trimmed, min 1, optional)                      | —          | Matches active city by `id` OR case-insensitive `name` (`cities.some.city`)                                                                                                                   |
| `category`      | `string` (trimmed, min 1, optional)                      | —          | Matches active category by `id` OR case-insensitive `slug`                                                                                                                                    |
| `search`        | `string` (trimmed, 1–100 chars, optional)                | —          | Case-insensitive `contains` across `title`, `titleBn`, `description`, and `descriptionBn`                                                                                                     |
| `sort`          | `'newest' \| 'price_asc' \| 'price_desc' \| 'freshness'` | `'newest'` | `newest`: `createdAt DESC`; `price_asc`: `unitPrice ASC, createdAt DESC`; `price_desc`: `unitPrice DESC, createdAt DESC`; `freshness`: `harvestDate DESC, shelfLifeDays DESC, createdAt DESC` |
| `page`          | coerced `int >= 1`                                       | `1`        | Offset calculated as `(page - 1) * limit`                                                                                                                                                     |
| `limit`         | coerced `int` (`1`–`50`)                                 | `12`       | Page size (`CatalogBrowser` currently passes `limit=9`)                                                                                                                                       |

- **Eligibility rules:** Only `status = 'APPROVED'`, `stockQuantity > 0`, active category, and unexpired (`harvestDate + shelfLifeDays >= CURRENT_DATE`) products are returned.
- **Response shape:** `{ items: CatalogProductDto[], pagination: { page, limit, total, totalPages } }`.
- **Caching:** Versioned Redis key `cache:catalog:v<version>:list:<normalizedQuery>` (TTL 120 s); `invalidateCatalogCache()` bumps `cache:catalog:version` on product/stock/review changes.

### `GET /api/catalog/:id`

- **Defined in:** `apps/api/src/modules/catalog/catalog.routes.ts` (line 10), validated by `catalogIdParamsSchema` (`id`: trimmed non-empty string), handled by `getCatalogProductById` (`catalog.service.ts`, lines 313–382).
- **Response shape:** `{ product: CatalogProductDetailDto }` (includes `rating: { average, count }` and `reviews[]`), cached under `cache:catalog:v<version>:item:<id>` (TTL 120 s); returns `404` if missing, non-approved, out of stock, inactive category, or expired.

---

## 4. Every Link Pointing to the Home Page (`/`) as a Catalog

When splitting the landing page (`/`) from a dedicated catalog route (e.g., `/catalog` or `/products`), the following links currently target `href="/"` as the catalog destination and must be updated:

| File Path                                                   | Line | Label / Translation Key                           | Current Role                          | Action Needed if Splitting Catalog    |
| ----------------------------------------------------------- | ---- | ------------------------------------------------- | ------------------------------------- | ------------------------------------- |
| `apps/web/src/components/layout/site-header.tsx`            | 59   | `Nav.catalog` ("Catalog" / "পণ্য তালিকা")          | Desktop top-nav catalog link          | Update `href="/"` → new catalog route |
| `apps/web/src/components/layout/site-header.tsx`            | 138  | `Nav.catalog` ("Catalog" / "পণ্য তালিকা")          | Mobile drawer catalog link            | Update `href="/"` → new catalog route |
| `apps/web/src/components/catalog/product-detail-view.tsx`   | 85   | `ProductDetail.backToCatalog` ("Back to catalog") | Back link above product detail        | Update `href="/"` → new catalog route |
| `apps/web/src/components/cart/cart-view.tsx`                | 145  | `Cart.browseCatalog` ("Browse produce")           | Empty-cart CTA                        | Update `href="/"` → new catalog route |
| `apps/web/src/components/checkout/checkout-view.tsx`        | 254  | `Checkout.continueShopping` ("Continue shopping") | Post-order confirmation secondary CTA | Update `href="/"` → new catalog route |
| `apps/web/src/components/checkout/checkout-view.tsx`        | 273  | `Cart.browseCatalog` ("Browse produce")           | Empty-cart checkout CTA               | Update `href="/"` → new catalog route |
| `apps/web/src/components/consumer/consumer-orders-view.tsx` | 162  | `Cart.browseCatalog` ("Browse produce")           | Empty consumer orders CTA             | Update `href="/"` → new catalog route |

### Links Pointing to `/` Specifically as Home (Keep as `/`)

- `apps/web/src/components/layout/site-header.tsx` (line 33) — Brand logo (`Common.brandName`, "Green Harvest") linking to home.
- `apps/web/src/app/[locale]/not-found.tsx` (line 15) — 404 fallback button (`NotFound.backHome`, "Back to home").
