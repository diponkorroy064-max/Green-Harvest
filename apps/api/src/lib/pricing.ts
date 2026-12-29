import { Prisma } from '../generated/prisma/client.js';

export interface EffectivePriceResult {
  originalUnitPrice: Prisma.Decimal;
  effectiveUnitPrice: Prisma.Decimal;
  discountPercent: number | null;
  discountEndsAt: Date | null;
  hasActiveDiscount: boolean;
}

export function computeEffectivePrice(
  unitPrice: Prisma.Decimal,
  discountPercent: number | null | undefined,
  discountEndsAt: Date | null | undefined,
  now: Date = new Date(),
): EffectivePriceResult {
  const original = unitPrice.toDecimalPlaces(2);
  const isValidPercent =
    typeof discountPercent === 'number' &&
    Number.isInteger(discountPercent) &&
    discountPercent >= 1 &&
    discountPercent <= 50;
  const isNotExpired =
    discountEndsAt === null ||
    discountEndsAt === undefined ||
    discountEndsAt.getTime() > now.getTime();

  if (isValidPercent && isNotExpired) {
    const effective = original
      .mul(100 - discountPercent)
      .div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    return {
      originalUnitPrice: original,
      effectiveUnitPrice: effective,
      discountPercent,
      discountEndsAt: discountEndsAt ?? null,
      hasActiveDiscount: true,
    };
  }

  return {
    originalUnitPrice: original,
    effectiveUnitPrice: original,
    discountPercent: null,
    discountEndsAt: null,
    hasActiveDiscount: false,
  };
}
