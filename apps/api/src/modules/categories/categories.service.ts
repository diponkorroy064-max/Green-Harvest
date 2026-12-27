import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './categories.schema.js';

export const PUBLIC_CATEGORIES_CACHE_KEY = 'cache:categories:public';
const CACHE_TTL_SECONDS = 5 * 60;

export interface CategoryDto {
  id: string;
  name: string;
  nameBn: string;
  slug: string;
  isActive: boolean;
}

function mapPrismaError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      throw AppError.conflict('A category with this slug already exists');
    }
    if (err.code === 'P2025') {
      throw AppError.notFound('Category not found');
    }
  }
  throw err;
}

async function invalidatePublicCategoriesCache(): Promise<void> {
  await redis.del(PUBLIC_CATEGORIES_CACHE_KEY);
}

export async function listPublicCategories(): Promise<CategoryDto[]> {
  const cached = await redis.get(PUBLIC_CATEGORIES_CACHE_KEY);
  if (cached) {
    return JSON.parse(cached) as CategoryDto[];
  }

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      nameBn: true,
      slug: true,
      isActive: true,
    },
  });

  await redis.set(PUBLIC_CATEGORIES_CACHE_KEY, JSON.stringify(categories), 'EX', CACHE_TTL_SECONDS);
  return categories;
}

export async function createCategory(input: CreateCategoryInput): Promise<CategoryDto> {
  try {
    const created = await prisma.category.create({
      data: {
        name: input.name,
        nameBn: input.nameBn,
        slug: input.slug,
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        nameBn: true,
        slug: true,
        isActive: true,
      },
    });

    await invalidatePublicCategoriesCache();
    return created;
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function updateCategory(id: string, input: UpdateCategoryInput): Promise<CategoryDto> {
  try {
    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.nameBn !== undefined ? { nameBn: input.nameBn } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        nameBn: true,
        slug: true,
        isActive: true,
      },
    });

    await invalidatePublicCategoriesCache();
    return updated;
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function deactivateCategory(id: string): Promise<CategoryDto> {
  try {
    const updated = await prisma.category.update({
      where: { id },
      data: { isActive: false },
      select: {
        id: true,
        name: true,
        nameBn: true,
        slug: true,
        isActive: true,
      },
    });

    await invalidatePublicCategoriesCache();
    return updated;
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}
