import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateAddressInput, UpdateAddressInput } from './addresses.schema.js';

export interface AddressDto {
  id: string;
  userId: string;
  cityId: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  area: string;
  isDefault: boolean;
  city: {
    id: string;
    name: string;
    nameBn: string;
    deliveryFee: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ADDRESS_INCLUDE = {
  city: {
    select: {
      id: true,
      name: true,
      nameBn: true,
      deliveryFee: true,
    },
  },
} as const;

type AddressWithCity = Prisma.AddressGetPayload<{
  include: typeof ADDRESS_INCLUDE;
}>;

function toAddressDto(address: AddressWithCity): AddressDto {
  return {
    id: address.id,
    userId: address.userId,
    cityId: address.cityId,
    recipientName: address.recipientName,
    phone: address.phone,
    streetAddress: address.streetAddress,
    area: address.area,
    isDefault: address.isDefault,
    city: {
      id: address.city.id,
      name: address.city.name,
      nameBn: address.city.nameBn,
      deliveryFee: address.city.deliveryFee.toFixed(2),
    },
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

async function assertActiveCity(cityId: string): Promise<void> {
  const city = await prisma.city.findFirst({
    where: { id: cityId, isActive: true },
    select: { id: true },
  });
  if (!city) {
    throw AppError.badRequest('Selected delivery city is invalid or not currently supported');
  }
}

export async function listConsumerAddresses(userId: string): Promise<AddressDto[]> {
  const addresses = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    include: ADDRESS_INCLUDE,
  });

  return addresses.map(toAddressDto);
}

export async function getConsumerAddressById(
  userId: string,
  addressId: string,
): Promise<AddressDto> {
  const address = await prisma.address.findFirst({
    where: { id: addressId, userId },
    include: ADDRESS_INCLUDE,
  });

  if (!address) {
    throw AppError.notFound('Address not found');
  }

  return toAddressDto(address);
}

export async function createConsumerAddress(
  userId: string,
  input: CreateAddressInput,
): Promise<AddressDto> {
  await assertActiveCity(input.cityId);

  const created = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({ where: { userId } });
    const shouldBeDefault = input.isDefault === true || existingCount === 0;

    if (shouldBeDefault && existingCount > 0) {
      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        userId,
        cityId: input.cityId,
        recipientName: input.recipientName,
        phone: input.phone,
        streetAddress: input.streetAddress,
        area: input.area,
        isDefault: shouldBeDefault,
      },
      include: ADDRESS_INCLUDE,
    });
  });

  return toAddressDto(created);
}

export async function updateConsumerAddress(
  userId: string,
  addressId: string,
  input: UpdateAddressInput,
): Promise<AddressDto> {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound('Address not found');
  }

  if (input.cityId !== undefined) {
    await assertActiveCity(input.cityId);
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.isDefault === true) {
      await tx.address.updateMany({
        where: { userId, isDefault: true, id: { not: addressId } },
        data: { isDefault: false },
      });
    }

    return tx.address.update({
      where: { id: addressId },
      data: {
        ...(input.cityId !== undefined ? { cityId: input.cityId } : {}),
        ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.streetAddress !== undefined ? { streetAddress: input.streetAddress } : {}),
        ...(input.area !== undefined ? { area: input.area } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      },
      include: ADDRESS_INCLUDE,
    });
  });

  return toAddressDto(updated);
}

export async function deleteConsumerAddress(
  userId: string,
  addressId: string,
): Promise<{ deletedAddressId: string }> {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true, isDefault: true },
  });

  if (!existing) {
    throw AppError.notFound('Address not found');
  }

  await prisma.$transaction(async (tx) => {
    await tx.address.delete({ where: { id: existing.id } });

    if (existing.isDefault) {
      const nextDefault = await tx.address.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      if (nextDefault) {
        await tx.address.update({
          where: { id: nextDefault.id },
          data: { isDefault: true },
        });
      }
    }
  });

  return { deletedAddressId: existing.id };
}
