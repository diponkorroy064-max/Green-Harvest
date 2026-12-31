import {
  FarmerApprovalStatus,
  OrderStatus,
  Prisma,
  ProductStatus,
} from '../../generated/prisma/client.js';
import { computeEffectivePrice } from '../../lib/pricing.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import {
  computeExpiryDate,
  getCatalogCacheVersion,
  isProductUnexpired,
} from '../catalog/catalog.service.js';
import type { HomeQuery } from './home.schema.js';

const HOME_LIST_LIMIT = 8;
const HOME_CACHE_TTL_SECONDS = 120;

export interface HomeCategoryDto {
  id: string;
  name: string;
  nameBn: string;
  slug: string;
  productCount: number;
}

export interface HomeProductDto {
  id: string;
  title: string;
  titleBn: string;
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
}

export interface HomeBestSellerDto extends HomeProductDto {
  soldQuantity: string;
}

export interface HomeFarmerDto {
  farmName: string;
  district: string;
  productCount: number;
  isDemo: boolean;
}

export interface HomeReviewDto {
  id: string;
  rating: number;
  comment: string | null;
  reviewerFirstName: string;
  productId: string;
  productTitle: string;
  productTitleBn: string;
  isDemo: boolean;
  createdAt: Date;
}

export interface HomeResponseDto {
  city: string | null;
  categories: HomeCategoryDto[];
  deals: HomeProductDto[];
  featured: HomeProductDto[];
  freshHarvest: HomeProductDto[];
  bestSellers: HomeBestSellerDto[];
  farmers: HomeFarmerDto[];
  latestReviews: HomeReviewDto[];
}

const HOME_PRODUCT_INCLUDE = {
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
      email: true,
      farmerProfile: {
        select: {
          farmName: true,
          district: true,
          status: true,
          isVerified: true,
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

type HomeProductRow = Prisma.ProductGetPayload<{
  include: typeof HOME_PRODUCT_INCLUDE;
}>;

function extractFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0];
  return first && first.length > 0 ? first : 'Customer';
}

function isDemoEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith('@greenharvest.demo');
}

function toHomeProductDto(product: HomeProductRow, now: Date): HomeProductDto {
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
  };
}

function computeHomeCacheTtl(products: readonly HomeProductDto[], now: Date): number {
  let ttl = HOME_CACHE_TTL_SECONDS;
  const nowMs = now.getTime();
  for (const p of products) {
    if (p.discountEndsAt) {
      const remaining = Math.floor((new Date(p.discountEndsAt).getTime() - nowMs) / 1000);
      if (remaining <= 0) return 0;
      if (remaining < ttl) ttl = remaining;
    }
  }
  return ttl;
}

export async function getHomeData(query: HomeQuery): Promise<HomeResponseDto> {
  const normalizedCity = query.city?.trim().toLowerCase() ?? 'all';
  const version = await getCatalogCacheVersion();
  const cacheKey = `cache:home:v${version}:city:${normalizedCity}`;

  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached) as HomeResponseDto;
  }

  const now = new Date();

  const unexpiredRows = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Product"
    WHERE "status" = 'APPROVED'
      AND "stockQuantity" > 0
      AND ("harvestDate" + "shelfLifeDays") >= CURRENT_DATE
  `;
  const eligibleIds = unexpiredRows.map((row) => row.id);

  const cityFilter: Prisma.ProductWhereInput =
    query.city !== undefined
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
      : {};

  const orderableWhere: Prisma.ProductWhereInput = {
    id: { in: eligibleIds },
    status: ProductStatus.APPROVED,
    stockQuantity: { gt: 0 },
    category: { isActive: true },
    ...cityFilter,
  };

  const [activeCategories, orderableProducts] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      take: HOME_LIST_LIMIT,
      select: {
        id: true,
        name: true,
        nameBn: true,
        slug: true,
      },
    }),
    eligibleIds.length > 0
      ? prisma.product.findMany({
          where: orderableWhere,
          include: HOME_PRODUCT_INCLUDE,
        })
      : Promise.resolve([]),
  ]);

  const validProducts = orderableProducts.filter((p) =>
    isProductUnexpired(p.harvestDate, p.shelfLifeDays, now),
  );
  const validIds = validProducts.map((p) => p.id);
  const dtoById = new Map<string, HomeProductDto>(
    validProducts.map((p) => [p.id, toHomeProductDto(p, now)]),
  );

  // 1. Categories with orderable product counts (max 8)
  const countByCategoryId = new Map<string, number>();
  for (const p of validProducts) {
    countByCategoryId.set(p.categoryId, (countByCategoryId.get(p.categoryId) ?? 0) + 1);
  }
  const categories: HomeCategoryDto[] = activeCategories.map((cat) => ({
    ...cat,
    productCount: countByCategoryId.get(cat.id) ?? 0,
  }));

  // 2. Deals (active non-expired discounts, highest % first, max 8)
  const deals: HomeProductDto[] = validProducts
    .map((p) => ({ row: p, dto: dtoById.get(p.id)! }))
    .filter(({ dto }) => dto.discountPercent !== null)
    .sort((a, b) => {
      const diff = (b.dto.discountPercent ?? 0) - (a.dto.discountPercent ?? 0);
      return diff !== 0 ? diff : b.row.createdAt.getTime() - a.row.createdAt.getTime();
    })
    .slice(0, HOME_LIST_LIMIT)
    .map(({ dto }) => dto);

  // 3. Featured (isFeatured = true, newest updated first, max 8)
  const featured: HomeProductDto[] = validProducts
    .filter((p) => p.isFeatured)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, HOME_LIST_LIMIT)
    .map((p) => dtoById.get(p.id)!);

  // 4. Fresh Harvest (latest harvestDate, then longest shelfLifeDays, max 8)
  const freshHarvest: HomeProductDto[] = [...validProducts]
    .sort((a, b) => {
      const hDiff = b.harvestDate.getTime() - a.harvestDate.getTime();
      if (hDiff !== 0) return hDiff;
      const sDiff = b.shelfLifeDays - a.shelfLifeDays;
      if (sDiff !== 0) return sDiff;
      return b.createdAt.getTime() - a.createdAt.getTime();
    })
    .slice(0, HOME_LIST_LIMIT)
    .map((p) => dtoById.get(p.id)!);

  // 5. Best Sellers (from DELIVERED order items only, max 8)
  const deliveredGroups =
    validIds.length > 0
      ? await prisma.orderItem.groupBy({
          by: ['productId'],
          where: {
            productId: { in: validIds },
            order: { status: OrderStatus.DELIVERED },
          },
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: HOME_LIST_LIMIT,
        })
      : [];

  const bestSellers: HomeBestSellerDto[] = deliveredGroups
    .map((g) => {
      const dto = dtoById.get(g.productId);
      if (!dto) return null;
      const soldQty = g._sum.quantity ?? new Prisma.Decimal(0);
      return {
        ...dto,
        soldQuantity: soldQty.toFixed(3),
      };
    })
    .filter((item): item is HomeBestSellerDto => item !== null);

  // 6. Farmers (farmName, district, productCount ONLY, max 8)
  const farmerMap = new Map<string, HomeFarmerDto>();
  for (const p of validProducts) {
    const fp = p.farmer.farmerProfile;
    if (!fp || fp.status !== FarmerApprovalStatus.APPROVED || !fp.isVerified) {
      continue;
    }
    const existing = farmerMap.get(p.farmerId);
    if (existing) {
      existing.productCount += 1;
    } else {
      farmerMap.set(p.farmerId, {
        farmName: fp.farmName,
        district: fp.district,
        productCount: 1,
        isDemo: isDemoEmail(p.farmer.email),
      });
    }
  }
  const farmers: HomeFarmerDto[] = [...farmerMap.values()]
    .sort((a, b) => b.productCount - a.productCount || a.farmName.localeCompare(b.farmName))
    .slice(0, HOME_LIST_LIMIT);

  // 7. Latest Reviews (first name ONLY, on orderable products, max 8)
  const reviewRows =
    validIds.length > 0
      ? await prisma.review.findMany({
          where: { productId: { in: validIds } },
          orderBy: { createdAt: 'desc' },
          take: HOME_LIST_LIMIT,
          select: {
            id: true,
            rating: true,
            comment: true,
            productId: true,
            createdAt: true,
            consumer: {
              select: {
                name: true,
                email: true,
              },
            },
            product: {
              select: {
                title: true,
                titleBn: true,
              },
            },
          },
        })
      : [];

  const latestReviews: HomeReviewDto[] = reviewRows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    reviewerFirstName: extractFirstName(r.consumer.name),
    productId: r.productId,
    productTitle: r.product.title,
    productTitleBn: r.product.titleBn,
    isDemo: isDemoEmail(r.consumer.email),
    createdAt: r.createdAt,
  }));

  const response: HomeResponseDto = {
    city: query.city ?? null,
    categories,
    deals,
    featured,
    freshHarvest,
    bestSellers,
    farmers,
    latestReviews,
  };

  const allReturnedProducts = [...deals, ...featured, ...freshHarvest, ...bestSellers];
  const ttl = computeHomeCacheTtl(allReturnedProducts, now);
  if (ttl > 0) {
    await redis.set(cacheKey, JSON.stringify(response), 'EX', ttl);
  }

  return response;
}
