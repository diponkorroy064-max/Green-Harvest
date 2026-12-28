import { Prisma, ProductStatus } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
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

function toCatalogDto(product: CatalogProductRow): CatalogProductDto {
  const expiresAt = computeExpiryDate(product.harvestDate, product.shelfLifeDays);

  return {
    id: product.id,
    title: product.title,
    titleBn: product.titleBn,
    description: product.description,
    descriptionBn: product.descriptionBn,
    unitPrice: product.unitPrice.toFixed(2),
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

async function getCatalogCacheVersion(): Promise<string> {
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

function buildListCacheKey(version: string, query: CatalogListQuery): string {
  const normalized = JSON.stringify({
    city: query.city ?? null,
    category: query.category ?? null,
    search: query.search ?? null,
    sort: query.sort,
    page: query.page,
    limit: query.limit,
  });
  return `cache:catalog:v${version}:list:${normalized}`;
}

function buildOrderBy(sort: CatalogListQuery['sort']): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ unitPrice: 'asc' }, { createdAt: 'desc' }];
    case 'price_desc':
      return [{ unitPrice: 'desc' }, { createdAt: 'desc' }];
    case 'freshness':
      return [{ harvestDate: 'desc' }, { shelfLifeDays: 'desc' }, { createdAt: 'desc' }];
    case 'newest':
    default:
      return [{ createdAt: 'desc' }];
  }
}

export async function listCatalogProducts(query: CatalogListQuery): Promise<CatalogListResponse> {
  const version = await getCatalogCacheVersion();
  const cacheKey = buildListCacheKey(version, query);

  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached) as CatalogListResponse;
  }

  const unexpiredRows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Product"
    WHERE "status" = 'APPROVED'
      AND "stockQuantity" > 0
      AND ("harvestDate" + "shelfLifeDays") >= CURRENT_DATE
  `;

  const eligibleIds = unexpiredRows.map((row) => row.id);

  if (eligibleIds.length === 0) {
    const emptyResponse: CatalogListResponse = {
      items: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    };
    await redis.set(cacheKey, JSON.stringify(emptyResponse), 'EX', CATALOG_CACHE_TTL_SECONDS);
    return emptyResponse;
  }

  const where: Prisma.ProductWhereInput = {
    id: { in: eligibleIds },
    status: ProductStatus.APPROVED,
    stockQuantity: { gt: 0 },
    category: {
      isActive: true,
      ...(query.category !== undefined
        ? {
            OR: [{ id: query.category }, { slug: { equals: query.category, mode: 'insensitive' } }],
          }
        : {}),
    },
    ...(query.city !== undefined
      ? {
          cities: {
            some: {
              city: {
                isActive: true,
                OR: [{ id: query.city }, { name: { equals: query.city, mode: 'insensitive' } }],
              },
            },
          },
        }
      : {}),
    ...(query.search !== undefined
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { titleBn: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { descriptionBn: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: buildOrderBy(query.sort),
      skip,
      take: query.limit,
      include: CATALOG_INCLUDE,
    }),
  ]);

  const items = products
    .filter((product) => isProductUnexpired(product.harvestDate, product.shelfLifeDays))
    .map(toCatalogDto);

  const response: CatalogListResponse = {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };

  await redis.set(cacheKey, JSON.stringify(response), 'EX', CATALOG_CACHE_TTL_SECONDS);
  return response;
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

  if (!product || !isProductUnexpired(product.harvestDate, product.shelfLifeDays)) {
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
    ...toCatalogDto(product),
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

  await redis.set(cacheKey, JSON.stringify(dto), 'EX', CATALOG_CACHE_TTL_SECONDS);
  return dto;
}
