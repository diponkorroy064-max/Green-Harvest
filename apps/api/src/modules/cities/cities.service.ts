import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import type { CreateCityInput, UpdateCityInput } from './cities.schema.js';

export const PUBLIC_CITIES_CACHE_KEY = 'cache:cities:public';
const CACHE_TTL_SECONDS = 5 * 60;

export interface CityDto {
  id: string;
  name: string;
  nameBn: string;
  deliveryFee: string;
  isActive: boolean;
}

function toCityDto(city: {
  id: string;
  name: string;
  nameBn: string;
  deliveryFee: Prisma.Decimal;
  isActive: boolean;
}): CityDto {
  return {
    id: city.id,
    name: city.name,
    nameBn: city.nameBn,
    deliveryFee: city.deliveryFee.toFixed(2),
    isActive: city.isActive,
  };
}

function mapPrismaError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      throw AppError.conflict('A city with this name already exists');
    }
    if (err.code === 'P2025') {
      throw AppError.notFound('City not found');
    }
  }
  throw err;
}

async function invalidatePublicCitiesCache(): Promise<void> {
  await redis.del(PUBLIC_CITIES_CACHE_KEY);
}

export async function listPublicCities(): Promise<CityDto[]> {
  const cached = await redis.get(PUBLIC_CITIES_CACHE_KEY);
  if (cached) {
    return JSON.parse(cached) as CityDto[];
  }

  const cities = await prisma.city.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      nameBn: true,
      deliveryFee: true,
      isActive: true,
    },
  });

  const result = cities.map(toCityDto);
  await redis.set(PUBLIC_CITIES_CACHE_KEY, JSON.stringify(result), 'EX', CACHE_TTL_SECONDS);
  return result;
}

export async function createCity(input: CreateCityInput): Promise<CityDto> {
  try {
    const created = await prisma.city.create({
      data: {
        name: input.name,
        nameBn: input.nameBn,
        deliveryFee: input.deliveryFee.toFixed(2),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        nameBn: true,
        deliveryFee: true,
        isActive: true,
      },
    });

    await invalidatePublicCitiesCache();
    return toCityDto(created);
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function updateCity(id: string, input: UpdateCityInput): Promise<CityDto> {
  try {
    const updated = await prisma.city.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.nameBn !== undefined ? { nameBn: input.nameBn } : {}),
        ...(input.deliveryFee !== undefined ? { deliveryFee: input.deliveryFee.toFixed(2) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        nameBn: true,
        deliveryFee: true,
        isActive: true,
      },
    });

    await invalidatePublicCitiesCache();
    return toCityDto(updated);
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function deactivateCity(id: string): Promise<CityDto> {
  try {
    const updated = await prisma.city.update({
      where: { id },
      data: { isActive: false },
      select: {
        id: true,
        name: true,
        nameBn: true,
        deliveryFee: true,
        isActive: true,
      },
    });

    await invalidatePublicCitiesCache();
    return toCityDto(updated);
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}
