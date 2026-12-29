import { Prisma, ProductStatus } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { computeEffectivePrice } from '../../lib/pricing.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import type { CatalogListQuery } from './catalog.schema.js';

const CATALOG_CACHE_VERSION_KEY = 'cache:catalog:version';
const CATALOG_CACHE_TTL_SECONDS = 120;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface CatalogProductDto {
  id: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: string;
  effectiveUnitPrice: string;
  discountPercent: number | null;
  discountEndsAt: string | null;
  isFeatured: boolean;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  shelfLifeDays: number;
  expiresAt: string;
  category: {
    id: string;
    name: string;
    nameBn: string;
    slug: string;
  };
  farmer: {
    id: string;
    name: string;
    farmName: string | null;
    district: string | null;
  };
  cities: Array<{
    id: string;
    name: string;
    nameBn: string;
    deliveryFee: string;
  }>;
  images: Array<{
    id: string;
    url: string;
    sortOrder: number;
    isPrimary: boolean;
  }>;
  createdAt: Date;
}

export interface CatalogReviewDto {
  id: string;
  rating: number;
  comment: string | null;
  consumerName: string;
  createdAt: Date;
}

export interface CatalogProductDetailDto extends CatalogProductDto {
  rating: {
    average: number | null;
    count: number;
  };
  reviews: CatalogReviewDto[];
}

export interface CatalogListResponse {
  items: CatalogProductDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const CATALOG_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      nameBn: true,
      slug: true,
    },
  },
  farmer: {
    select: {
      id: true,
      name: true,
      farmerProfile: {
        select: {
          farmName: true,
          district: true,
        },
      },
    },
  },
  cities: {
    where: {
      city: { isActive: true },
    },
    select: {
      city: {
        select: {
          id: true,
          name: true,
          nameBn: true,
          deliveryFee: true,
        },
      },
    },
  },
  images: {
    orderBy: { sortOrder: 'asc' as const },
    select: {
      id: true,
      url: true,
      sortOrder: true,
      isPrimary: true,
    },
  },
} as const;

type CatalogProductRow = Prisma.ProductGetPayload<{
  include: typeof CATALOG_INCLUDE;
}>;

function getUtcDayStartMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function computeExpiryDate(harvestDate: Date, shelfLifeDays: number): Date {
  return new Date(getUtcDayStartMs(harvestDate) + shelfLifeDays * MS_PER_DAY);
}

export function isProductUnexpired(
  harvestDate: Date,
  shelfLifeDays: number,
  now: Date = new Date(),
): boolean {
  const expiryMs = getUtcDayStartMs(harvestDate) + shelfLifeDays * MS_PER_DAY;
  const todayMs = getUtcDayStartMs(now);
  return expiryMs >= todayMs;
}

function toCatalogDto(product: CatalogProductRow, now: Date = new Date()): CatalogProductDto {
  const expiresAt = computeExpiryDate(product.harvestDate, product.shelfLifeDays);
  const pricing = computeEffectivePrice(
    product.unitPrice,
    product.discountPercent,
    product.discountEndsAt,
    now,
  );

  return {
    id: product.id,
    title: product.title,
    titleBn: product.titleBn,
    description: product.description,
    descriptionBn: product.descriptionBn,
    unitPrice: pricing.originalUnitPrice.toFixed(2),
    effectiveUnitPrice: pricing.effectiveUnitPrice.toFixed(2),
    discountPercent: pricing.discountPercent,
    discountEndsAt: pricing.discountEndsAt ? pricing.discountEndsAt.toISOString() : null,
    isFeatured: product.isFeatured,
    unit: product.unit,
    stockQuantity: product.stockQuantity.toFixed(3),
    grade: product.grade,
    harvestDate: product.harvestDate.toISOString().slice(0, 10),
    shelfLifeDays: product.shelfLifeDays,
    expiresAt: expiresAt.toISOString().slice(0, 10),
    category: product.category,
    farmer: {
      id: product.farmer.id,
      name: product.farmer.name,
      farmName: product.farmer.farmerProfile?.farmName ?? null,
      district: product.farmer.farmerProfile?.district ?? null,
    },
    cities: product.cities.map((pc) => ({
      id: pc.city.id,
      name: pc.city.name,
      nameBn: pc.city.nameBn,
      deliveryFee: pc.city.deliveryFee.toFixed(2),
    })),
    images: product.images,
    createdAt: product.createdAt,
  };
}

export async function getCatalogCacheVersion(): Promise<string> {
  const version = await redis.get(CATALOG_CACHE_VERSION_KEY);
  return version ?? '0';
}

export async function invalidateCatalogCache(): Promise<void> {
  try {
    await redis.incr(CATALOG_CACHE_VERSION_KEY);
  } catch {
    // Ignore cache invalidation errors if Redis is unavailable in isolated tests.
  }
}

function getNormalizedCategories(query: CatalogListQuery): string[] {
  const combined = [...(query.category ?? []), ...(query.categories ?? [])];
  return [...new Set(combined)].sort((a, b) => a.localeCompare(b));
}

function buildListCacheKey(version: string, query: CatalogListQuery): string {
  const normalized = JSON.stringify({
    city: query.city ?? null,
    categories: getNormalizedCategories(query),
    minPrice: query.minPrice ?? null,
    maxPrice: query.maxPrice ?? null,
    grade: query.grade?.toLowerCase() ?? null,
    onSale: query.onSale ?? null,
    harvestedWithinDays: query.harvestedWithinDays ?? null,
    search: query.search ?? null,
    sort: query.sort,
    page: query.page,
    limit: query.limit,
  });
  return `cache:catalog:v${version}:list:${normalized}`;
}

const EFFECTIVE_PRICE_SQL = Prisma.sql`
  CASE
    WHEN p."discountPercent" IS NOT NULL
      AND p."discountPercent" BETWEEN 1 AND 50
      AND (p."discountEndsAt" IS NULL OR p."discountEndsAt" > NOW())
    THEN ROUND((p."unitPrice" * (100 - p."discountPercent")) / 100.0, 2)
    ELSE p."unitPrice"
  END
`;

const ACTIVE_DISCOUNT_SQL = Prisma.sql`
  (
    p."discountPercent" IS NOT NULL
    AND p."discountPercent" BETWEEN 1 AND 50
    AND (p."discountEndsAt" IS NULL OR p."discountEndsAt" > NOW())
  )
`;

function buildOrderBySql(sort: CatalogListQuery['sort']): Prisma.Sql {
  switch (sort) {
    case 'price_asc':
      return Prisma.sql`ORDER BY (${EFFECTIVE_PRICE_SQL}) ASC, p."createdAt" DESC, p."id" ASC`;
    case 'price_desc':
      return Prisma.sql`ORDER BY (${EFFECTIVE_PRICE_SQL}) DESC, p."createdAt" DESC, p."id" ASC`;
    case 'freshness':
      return Prisma.sql`ORDER BY p."harvestDate" DESC, p."shelfLifeDays" DESC, p."createdAt" DESC, p."id" ASC`;
    case 'newest':
    default:
      return Prisma.sql`ORDER BY p."createdAt" DESC, p."id" ASC`;
  }
}

function computeCacheTtlSeconds(items: readonly CatalogProductDto[], now: Date): number {
  let ttl = CATALOG_CACHE_TTL_SECONDS;
  const nowMs = now.getTime();
  for (const item of items) {
    if (item.discountEndsAt) {
      const remainingSeconds = Math.floor((new Date(item.discountEndsAt).getTime() - nowMs) / 1000);
      if (remainingSeconds <= 0) {
        return 0;
      }
      if (remainingSeconds < ttl) {
        ttl = remainingSeconds;
      }
    }
  }
  return ttl;
}

export async function listCatalogProducts(query: CatalogListQuery): Promise<CatalogListResponse> {
  const version = await getCatalogCacheVersion();
  const cacheKey = buildListCacheKey(version, query);

  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached) as CatalogListResponse;
  }

  const conditions: Prisma.Sql[] = [
    Prisma.sql`p."status" = 'APPROVED'`,
    Prisma.sql`p."stockQuantity" > 0`,
    Prisma.sql`(p."harvestDate" + p."shelfLifeDays") >= CURRENT_DATE`,
    Prisma.sql`c."isActive" = true`,
  ];

  const categories = getNormalizedCategories(query);
  if (categories.length > 0) {
    const lowerCategories = categories.map((cat) => cat.toLowerCase());
    conditions.push(
      Prisma.sql`(c."id" IN (${Prisma.join(categories)}) OR LOWER(c."slug") IN (${Prisma.join(lowerCategories)}))`,
    );
  }

  if (query.city !== undefined) {
    conditions.push(Prisma.sql`
      EXISTS (
        SELECT 1
        FROM "ProductCity" pc
        JOIN "City" ct ON ct."id" = pc."cityId"
        WHERE pc."productId" = p."id"
          AND ct."isActive" = true
          AND (ct."id" = ${query.city} OR LOWER(ct."name") = LOWER(${query.city}))
      )
    `);
  }

  if (query.minPrice !== undefined) {
    conditions.push(Prisma.sql`(${EFFECTIVE_PRICE_SQL}) >= ${query.minPrice}`);
  }

  if (query.maxPrice !== undefined) {
    conditions.push(Prisma.sql`(${EFFECTIVE_PRICE_SQL}) <= ${query.maxPrice}`);
  }

  if (query.grade !== undefined) {
    conditions.push(Prisma.sql`LOWER(p."grade") = LOWER(${query.grade})`);
  }

  if (query.onSale === true) {
    conditions.push(ACTIVE_DISCOUNT_SQL);
  } else if (query.onSale === false) {
    conditions.push(Prisma.sql`NOT ${ACTIVE_DISCOUNT_SQL}`);
  }

  if (query.harvestedWithinDays !== undefined) {
    conditions.push(
      Prisma.sql`p."harvestDate" >= (CURRENT_DATE - (${query.harvestedWithinDays}::int * INTERVAL '1 day'))::date`,
    );
  }

  if (query.search !== undefined) {
    const likePattern = `%${query.search}%`;
    conditions.push(
      Prisma.sql`(p."title" ILIKE ${likePattern} OR p."titleBn" ILIKE ${likePattern} OR p."description" ILIKE ${likePattern} OR p."descriptionBn" ILIKE ${likePattern})`,
    );
  }

  const whereSql = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;
  const orderBySql = buildOrderBySql(query.sort);
  const skip = (query.page - 1) * query.limit;

  const [countRows, idRows] = await Promise.all([
    prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
      SELECT COUNT(*)::int AS total
      FROM "Product" p
      JOIN "Category" c ON c."id" = p."categoryId"
      ${whereSql}
    `),
    prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT p."id"
      FROM "Product" p
      JOIN "Category" c ON c."id" = p."categoryId"
      ${whereSql}
      ${orderBySql}
      LIMIT ${query.limit}
      OFFSET ${skip}
    `),
  ]);

  const total = countRows[0]?.total ?? 0;
  const pageIds = idRows.map((row) => row.id);

  if (pageIds.length === 0) {
    const emptyResponse: CatalogListResponse = {
      items: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
    await redis.set(cacheKey, JSON.stringify(emptyResponse), 'EX', CATALOG_CACHE_TTL_SECONDS);
    return emptyResponse;
  }

  const products = await prisma.product.findMany({
    where: { id: { in: pageIds } },
    include: CATALOG_INCLUDE,
  });

  const now = new Date();
  const byId = new Map(products.map((product) => [product.id, toCatalogDto(product, now)]));
  const items = pageIds
    .map((id) => byId.get(id))
    .filter((item): item is CatalogProductDto => item !== undefined);

  const response: CatalogListResponse = {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };

  const cacheTtl = computeCacheTtlSeconds(items, now);
  if (cacheTtl > 0) {
    await redis.set(cacheKey, JSON.stringify(response), 'EX', cacheTtl);
  }
  return response;
}

export async function refreshCatalogProducts(
  productIds: readonly string[],
): Promise<CatalogProductDto[]> {
  const uniqueIds = [...new Set(productIds)];
  const now = new Date();

  const products = await prisma.product.findMany({
    where: {
      id: { in: uniqueIds },
      status: ProductStatus.APPROVED,
      stockQuantity: { gt: 0 },
      category: { isActive: true },
    },
    include: CATALOG_INCLUDE,
  });

  return products
    .filter((product) => isProductUnexpired(product.harvestDate, product.shelfLifeDays, now))
    .map((product) => toCatalogDto(product, now));
}

export async function getCatalogProductById(productId: string): Promise<CatalogProductDetailDto> {
  const version = await getCatalogCacheVersion();
  const cacheKey = `cache:catalog:v${version}:item:${productId}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached) as CatalogProductDetailDto;
  }

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: ProductStatus.APPROVED,
      stockQuantity: { gt: 0 },
      category: { isActive: true },
    },
    include: CATALOG_INCLUDE,
  });

  const now = new Date();
  if (!product || !isProductUnexpired(product.harvestDate, product.shelfLifeDays, now)) {
    throw AppError.notFound('Product not found');
  }

  const [aggregate, reviewRows] = await Promise.all([
    prisma.review.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: { id: true },
    }),
    prisma.review.findMany({
      where: { productId: product.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        consumer: {
          select: {
            name: true,
          },
        },
      },
    }),
  ]);

  const dto: CatalogProductDetailDto = {
    ...toCatalogDto(product, now),
    rating: {
      average: aggregate._avg.rating !== null ? Number(aggregate._avg.rating.toFixed(2)) : null,
      count: aggregate._count.id,
    },
    reviews: reviewRows.map((row) => ({
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      consumerName: row.consumer.name,
      createdAt: row.createdAt,
    })),
  };

  const cacheTtl = computeCacheTtlSeconds([dto], now);
  if (cacheTtl > 0) {
    await redis.set(cacheKey, JSON.stringify(dto), 'EX', cacheTtl);
  }
  return dto;
}
