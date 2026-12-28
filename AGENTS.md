# AGENTS.md — Green Harvest

This file defines the product context, technology stack, architecture conventions, and working rules for all contributors and AI coding agents working in the **Green Harvest** repository.

---

## 1. Product Overview

**Green Harvest** is a commission-based agricultural produce marketplace in Bangladesh.

- **Core Flow:**
  1. **Farmers** list fresh produce.
  2. **Admins** review and approve produce listings before they are visible for ordering.
  3. **Consumers** in **Dhaka**, **Rajshahi**, and **Chattogram** place orders using **Cash on Delivery (COD)**.
- **User Roles:** `FARMER`, `CONSUMER`, `ADMIN`
- **Localization:** UI supports **Bangla** and **English** (via `next-intl`).

---

## 2. Tech Stack & Workspace Layout

Managed as a **pnpm workspaces** monorepo:

- **`apps/web`** (Frontend)
  - Next.js (latest stable, App Router)
  - TypeScript
  - Tailwind CSS
  - Redux Toolkit
  - `next-intl` (Bangla & English UI)
- **`apps/api`** (Backend)
  - Express 5
  - TypeScript
  - Prisma 7 + PostgreSQL
  - Redis + BullMQ (background jobs / queues)
  - Zod (request/input validation)
  - Multer + Sharp + Cloudinary (image upload, processing, and storage)
  - Nodemailer (transactional email)
- **Local Infrastructure:** Docker Compose (PostgreSQL, Redis, and other local services)
- **Deployment:** Vercel

---

## 3. Architecture & Code Conventions

### TypeScript

- **No `any`:** Never use `any`. Use explicit types, generics, Zod-inferred types, or `unknown` with proper runtime narrowing.

### Backend Module Structure (`apps/api`)

Every API feature must live in `apps/api/src/modules/<name>/` and follow this 4-file structure:

```text
apps/api/src/modules/<name>/
├── <name>.routes.ts      # Express router definitions & middleware wiring
├── <name>.controller.ts  # HTTP request/response handling; delegates business logic to service
├── <name>.service.ts     # Business logic & Prisma data access
└── <name>.schema.ts      # Zod validation schemas & inferred types
```

- **Prisma Boundary:** **Only `*.service.ts` files may touch Prisma.** Routes, controllers, schemas, and middleware must never import or call the Prisma client directly.

### Environment Variables & Secrets

- **No secrets in git:** Never commit `.env` files, credentials, API keys, database URLs with passwords, or tokens.
- **Keep `.env.example` in sync:** Whenever you add, rename, or remove an environment variable, update `.env.example` in the same task with a safe placeholder value.

---

## 4. Agent Working Rules

1. **Scope discipline:** Do only the task requested in the current prompt. Do not add unrequested features, speculative abstractions, or unrelated refactors.
2. **Verify APIs against installed versions:** Before using any framework or library API (especially Next.js, Express 5, Prisma 7, `next-intl`, BullMQ, Zod, etc.), check the official documentation for the exact version installed in the workspace.
3. **End every task cleanly:** Finish every task by:
   - Listing all changed/created files.
   - Listing the exact commands that verify the changes.
   - Stopping immediately after reporting.
