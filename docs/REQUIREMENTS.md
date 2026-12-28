# Green Harvest — Functional Requirements

This document specifies the functional requirements and business rules for **Green Harvest**, a commission-based agricultural produce marketplace in Bangladesh.

---

## 1. General & Localization

- **Service Area:** Orders are delivered to **Dhaka**, **Rajshahi**, and **Chattogram**.
- **Payment Method:** **Cash on Delivery (COD)**.
- **Localization:** The web UI supports **Bangla** and **English** (`next-intl`).
- **User Roles:** `FARMER`, `CONSUMER`, `ADMIN`.

---

## 2. Features by Role

### 2.1 `FARMER`

- Register, sign in, and manage farmer account/profile details.
- Create produce listings with title, description, price, available stock, `harvestDate`, `shelfLifeDays`, and product images.
- View own listings across all states (`PENDING`, `APPROVED`, `REJECTED`, `ARCHIVED`).
- Edit own produce listings (subject to the re-approval rule below) or archive them (`ARCHIVED`).
- View orders containing their produce, including item quantities, snapshotted commission, and net farmer earnings.
- View consumer reviews left on their products.

### 2.2 `CONSUMER`

- Register, sign in, and manage delivery profile/address within supported cities (**Dhaka**, **Rajshahi**, **Chattogram**).
- Browse, search, and filter `APPROVED`, in-stock, and unexpired produce listings in Bangla or English.
- Add produce to cart and place **Cash on Delivery (COD)** orders with per-city delivery fee calculation.
- View own order history and current order status.
- Cancel own order **only while it is in `PENDING` state**.
- Submit **one review per delivered order item**.

### 2.3 `ADMIN`

- Review `PENDING` produce listings and transition them to `APPROVED` or `REJECTED` (and `ARCHIVE` listings when needed).
- Manage and update order statuses through the order lifecycle (`PENDING` -> `CONFIRMED` -> `COLLECTED` -> `DELIVERED`, and `CANCELLED` from `PENDING` or `CONFIRMED`).
- Configure and manage per-city delivery fees (**Dhaka**, **Rajshahi**, **Chattogram**).
- Oversee users, listings, orders, and platform commission summaries.

---

## 3. Product Rules

### 3.1 Product States

Every produce listing has one of four states:

- `PENDING` — Newly created or awaiting admin review; not visible for ordering.
- `APPROVED` — Approved by an `ADMIN`; visible and eligible for ordering if in stock and within its freshness window.
- `REJECTED` — Rejected by an `ADMIN`; not visible for ordering.
- `ARCHIVED` — Retired/hidden listing; not visible for ordering.

### 3.2 Re-Approval on Price or Title Edit

- Editing a product's **price** or **title** automatically transitions the product back to `PENDING`.
- The product cannot be ordered again until an `ADMIN` re-approves it (`APPROVED`).

### 3.3 Freshness / Expiry Enforcement

- Each product records `harvestDate` and `shelfLifeDays`.
- A product **past `harvestDate + shelfLifeDays` cannot be ordered**.
- Order creation must reject any item whose freshness window (`harvestDate + shelfLifeDays`) has elapsed.

---

## 4. Order Rules

### 4.1 Order States & Allowed Transitions

The standard forward progression is:

```text
PENDING -> CONFIRMED -> COLLECTED -> DELIVERED
```

- `CANCELLED` is allowed **only** from `PENDING` or `CONFIRMED`.
- Orders in `COLLECTED`, `DELIVERED`, or `CANCELLED` states cannot be cancelled.
- Status transitions must follow the sequence above (no skipping steps or reverting backward).

### 4.2 Status Transition Permissions

- **Only `ADMIN`** may change order status.
- **Exception:** A `CONSUMER` may cancel (`CANCELLED`) their own order **only when the order is in `PENDING` state**.
- `FARMER` users cannot change order statuses.

### 4.3 Stock Reservation & Restoration

- **Stock decreases** by the ordered quantity when an order is placed.
- Order placement must fail if the requested quantity exceeds available stock.
- **Stock returns** (is restored by the ordered quantity) when an order transitions to `CANCELLED`.

---

## 5. Pricing, Commission & Delivery Fees

### 5.1 Commission

- Platform commission defaults to **10%**, configured via the `COMMISSION_PERCENT` environment variable (default: `10`).
- The active commission rate (and derived commission amount) is **snapshotted on each order item** at the time the order is placed.
- Subsequent changes to `COMMISSION_PERCENT` must not retroactively modify existing order items.

### 5.2 Delivery Fee per City

- Delivery fees are defined **per city** for the supported delivery cities (**Dhaka**, **Rajshahi**, **Chattogram**).
- The applicable city delivery fee is calculated and snapshotted on the order at checkout.

---

## 6. Reviews

- A `CONSUMER` may submit **at most one review per delivered order item**.
- Reviews are only permitted when:
  1. The order belongs to that `CONSUMER`.
  2. The order status is `DELIVERED`.
  3. No review already exists for that specific order item.
