# Green Harvest — Entity-Relationship Diagram (ERD)

This document defines the relational data model for **Green Harvest** (PostgreSQL + Prisma 7).

## Precision Conventions

- **Money fields:** `Decimal(10,2)` (BDT currency values: prices, delivery fees, line totals, commission amounts, order totals, payout amounts).
- **Quantity fields:** `Decimal(10,3)` (produce stock and ordered quantities, supporting fractional weights such as kg).
- **Commission rate:** `Decimal(5,2)` (percentage, e.g., `10.00` for 10%).

---

## Diagram

```mermaid
erDiagram
    User {
        string id PK
        string email UK
        string phone UK
        string passwordHash
        string name
        string role "FARMER | CONSUMER | ADMIN"
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    FarmerProfile {
        string id PK
        string userId FK,UK
        string farmName
        string bio
        string district
        string payoutAccountDetails
        boolean isVerified
        datetime createdAt
        datetime updatedAt
    }

    City {
        string id PK
        string name UK "Dhaka | Rajshahi | Chattogram"
        string nameBn
        decimal deliveryFee "Decimal(10,2)"
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Address {
        string id PK
        string userId FK
        string cityId FK
        string recipientName
        string phone
        string streetAddress
        string area
        boolean isDefault
        datetime createdAt
        datetime updatedAt
    }

    Category {
        string id PK
        string name
        string nameBn
        string slug UK
        datetime createdAt
        datetime updatedAt
    }

    Product {
        string id PK
        string farmerId FK
        string categoryId FK
        string title
        string titleBn
        string description
        string descriptionBn
        decimal unitPrice "Decimal(10,2)"
        string unit
        decimal stockQuantity "Decimal(10,3)"
        date harvestDate
        int shelfLifeDays
        int discountPercent "nullable, 1 to 50"
        datetime discountEndsAt "nullable"
        boolean isFeatured "default false"
        string status "PENDING | APPROVED | REJECTED | ARCHIVED"
        string rejectionReason
        datetime createdAt
        datetime updatedAt
    }

    ProductImage {
        string id PK
        string productId FK
        string url
        string publicId
        int sortOrder
        boolean isPrimary
        datetime createdAt
    }

    ProductCity {
        string productId PK,FK
        string cityId PK,FK
    }

    Order {
        string id PK
        string orderNumber UK
        string consumerId FK
        string cityId FK
        string addressId FK "nullable"
        string shippingAddressSnapshot "text snapshot of delivery address"
        string status "PENDING | CONFIRMED | COLLECTED | DELIVERED | CANCELLED"
        string paymentMethod "COD"
        decimal subtotal "Decimal(10,2)"
        decimal deliveryFee "Decimal(10,2)"
        decimal totalAmount "Decimal(10,2)"
        datetime createdAt
        datetime updatedAt
    }

    OrderItem {
        string id PK
        string orderId FK
        string productId FK
        string farmerId FK
        string payoutId FK "nullable"
        string productTitleSnapshot
        decimal quantity "Decimal(10,3)"
        decimal unitPrice "Decimal(10,2)"
        decimal commissionRate "Decimal(5,2)"
        decimal commissionAmount "Decimal(10,2)"
        decimal lineTotal "Decimal(10,2)"
        datetime createdAt
    }

    OrderStatusHistory {
        string id PK
        string orderId FK
        string fromStatus "nullable"
        string toStatus
        string changedById FK
        string note
        datetime createdAt
    }

    Review {
        string id PK
        string orderItemId FK,UK
        string productId FK
        string consumerId FK
        int rating "1-5"
        string comment
        datetime createdAt
        datetime updatedAt
    }

    Payout {
        string id PK
        string farmerId FK
        decimal grossAmount "Decimal(10,2)"
        decimal commissionTotal "Decimal(10,2)"
        decimal netAmount "Decimal(10,2)"
        string status "PENDING | PAID"
        string reference
        datetime paidAt
        datetime createdAt
        datetime updatedAt
    }

    User ||--o| FarmerProfile : "has optional"
    User ||--o{ Address : "saves"
    City ||--o{ Address : "locates"
    User ||--o{ Product : "lists"
    Category ||--o{ Product : "categorizes"
    Product ||--o{ ProductImage : "has"
    Product ||--o{ ProductCity : "available in"
    City ||--o{ ProductCity : "serves"
    User ||--o{ Order : "places"
    City ||--o{ Order : "delivers to"
    Address |o--o{ Order : "referenced by"
    Order ||--|{ OrderItem : "contains"
    Product ||--o{ OrderItem : "ordered in"
    User ||--o{ OrderItem : "fulfills as farmer"
    Payout |o--o{ OrderItem : "settles"
    Order ||--|{ OrderStatusHistory : "tracks"
    User ||--o{ OrderStatusHistory : "records change"
    OrderItem ||--o| Review : "receives"
    Product ||--o{ Review : "reviewed by"
    User ||--o{ Review : "writes"
    User ||--o{ Payout : "receives as farmer"
```

---

## Table Notes

- **`User`**: Core account table for all actors (`FARMER`, `CONSUMER`, `ADMIN`), holding authentication credentials, contact info, and role.
- **`FarmerProfile`**: One-to-one extension for `FARMER` users storing farm identity, verification state, and payout account details.
- **`City`**: Supported delivery cities (`Dhaka`, `Rajshahi`, `Chattogram`) with localized names and the admin-managed per-city `deliveryFee` (`Decimal(10,2)`).
- **`Address`**: Saved consumer delivery addresses linked to a `User` and a supported `City`.
- **`Category`**: Bilingual (`name`, `nameBn`) produce taxonomy used to classify and filter listings.
- **`Product`**: Farmer produce listing with `unitPrice` (`Decimal(10,2)`), `stockQuantity` (`Decimal(10,3)`), `harvestDate`, `shelfLifeDays`, optional promotional `discountPercent` (`1`–`50`) with `discountEndsAt`, `isFeatured` flag (default `false`), and moderation `status` (`PENDING`, `APPROVED`, `REJECTED`, `ARCHIVED`); editing price or title returns `status` to `PENDING`, and items past `harvestDate + shelfLifeDays` cannot be ordered.
- **`ProductImage`**: Ordered Cloudinary image assets belonging to a `Product`, with one primary image flag.
- **`ProductCity`**: Join table mapping which supported cities a `Product` is available for delivery in (composite key on `productId`, `cityId`).
- **`Order`**: Consumer Cash on Delivery (`COD`) order storing snapshotted `deliveryFee`, `subtotal`, `totalAmount` (`Decimal(10,2)`), current lifecycle `status`, and an immutable text `shippingAddressSnapshot` (with optional `addressId` reference).
- **`OrderItem`**: Line item belonging to an `Order`, storing `quantity` (`Decimal(10,3)`), snapshotted `unitPrice` (`Decimal(10,2)`), snapshotted `commissionRate` (from `COMMISSION_PERCENT`), `commissionAmount` (`Decimal(10,2)`), `lineTotal` (`Decimal(10,2)`), owning `farmerId`, and nullable `payoutId` until settled.
- **`OrderStatusHistory`**: Immutable audit log of every order status transition (`fromStatus` -> `toStatus`) and the `User` (`ADMIN` or cancelling `CONSUMER`) who performed it.
- **`Review`**: Consumer rating and comment tied via a unique `orderItemId` so at most one review can be created per `DELIVERED` order item.
- **`Payout`**: Farmer settlement record aggregating `grossAmount`, `commissionTotal`, and `netAmount` (`Decimal(10,2)`) across its linked `OrderItem` rows.
