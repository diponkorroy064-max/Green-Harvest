import { OrderStatus, PayoutStatus, Prisma, UserRole } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { prisma } from '../../lib/prisma.js';
import type { CreatePayoutInput, ListPayoutsQuery, MarkPayoutPaidInput } from './payouts.schema.js';

export interface PayoutDto {
  id: string;
  farmerId: string;
  grossAmount: string;
  commissionTotal: string;
  netAmount: string;
  status: PayoutStatus;
  reference: string | null;
  paidAt: Date | null;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FarmerEarningsSummaryDto {
  pendingTotal: string;
  paidTotal: string;
  breakdown: {
    unpaidDeliveredNet: string;
    pendingPayoutsNet: string;
    grossDeliveredTotal: string;
    commissionDeliveredTotal: string;
    netDeliveredTotal: string;
  };
  payouts: PayoutDto[];
}

const PAYOUT_SELECT = {
  id: true,
  farmerId: true,
  grossAmount: true,
  commissionTotal: true,
  netAmount: true,
  status: true,
  reference: true,
  paidAt: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      orderItems: true,
    },
  },
} as const;

type PayoutRow = Prisma.PayoutGetPayload<{
  select: typeof PAYOUT_SELECT;
}>;

function toPayoutDto(payout: PayoutRow): PayoutDto {
  return {
    id: payout.id,
    farmerId: payout.farmerId,
    grossAmount: payout.grossAmount.toFixed(2),
    commissionTotal: payout.commissionTotal.toFixed(2),
    netAmount: payout.netAmount.toFixed(2),
    status: payout.status,
    reference: payout.reference,
    paidAt: payout.paidAt,
    itemCount: payout._count.orderItems,
    createdAt: payout.createdAt,
    updatedAt: payout.updatedAt,
  };
}

export async function createFarmerPayout(input: CreatePayoutInput): Promise<PayoutDto> {
  const farmer = await prisma.user.findUnique({
    where: { id: input.farmerId },
    select: { id: true, role: true },
  });

  if (!farmer || farmer.role !== UserRole.FARMER) {
    throw AppError.notFound('Farmer not found');
  }

  const created = await prisma.$transaction(async (tx) => {
    const eligibleItems = await tx.orderItem.findMany({
      where: {
        farmerId: input.farmerId,
        payoutId: null,
        order: {
          status: OrderStatus.DELIVERED,
        },
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        lineTotal: true,
        commissionAmount: true,
      },
    });

    if (eligibleItems.length === 0) {
      throw AppError.conflict('No unpaid delivered order items available for this farmer');
    }

    let grossAmount = new Prisma.Decimal(0);
    let commissionTotal = new Prisma.Decimal(0);

    for (const item of eligibleItems) {
      grossAmount = grossAmount.add(item.lineTotal);
      commissionTotal = commissionTotal.add(item.commissionAmount);
    }

    const netAmount = grossAmount.sub(commissionTotal).toDecimalPlaces(2);
    const status = input.markAsPaid ? PayoutStatus.PAID : PayoutStatus.PENDING;

    const payout = await tx.payout.create({
      data: {
        farmerId: input.farmerId,
        grossAmount: grossAmount.toDecimalPlaces(2),
        commissionTotal: commissionTotal.toDecimalPlaces(2),
        netAmount,
        status,
        ...(input.reference !== undefined ? { reference: input.reference } : {}),
        ...(input.markAsPaid ? { paidAt: new Date() } : {}),
      },
      select: { id: true },
    });

    const itemIds = eligibleItems.map((item) => item.id);

    // Atomic conditional claim guarantees an item can never belong to two payouts
    const claimed = await tx.orderItem.updateMany({
      where: {
        id: { in: itemIds },
        farmerId: input.farmerId,
        payoutId: null,
      },
      data: {
        payoutId: payout.id,
      },
    });

    if (claimed.count !== itemIds.length) {
      throw AppError.conflict('One or more order items were already claimed by another payout');
    }

    return tx.payout.findUniqueOrThrow({
      where: { id: payout.id },
      select: PAYOUT_SELECT,
    });
  });

  return toPayoutDto(created);
}

export async function markPayoutPaid(
  payoutId: string,
  input: MarkPayoutPaidInput,
): Promise<PayoutDto> {
  const existing = await prisma.payout.findUnique({
    where: { id: payoutId },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw AppError.notFound('Payout not found');
  }

  if (existing.status === PayoutStatus.PAID) {
    throw AppError.conflict('Payout is already marked as PAID');
  }

  const updated = await prisma.payout.updateMany({
    where: { id: payoutId, status: PayoutStatus.PENDING },
    data: {
      status: PayoutStatus.PAID,
      paidAt: new Date(),
      ...(input.reference !== undefined ? { reference: input.reference } : {}),
    },
  });

  if (updated.count === 0) {
    throw AppError.conflict('Payout is already marked as PAID');
  }

  const payout = await prisma.payout.findUniqueOrThrow({
    where: { id: payoutId },
    select: PAYOUT_SELECT,
  });

  return toPayoutDto(payout);
}

export async function listAllPayouts(query: ListPayoutsQuery): Promise<PayoutDto[]> {
  const payouts = await prisma.payout.findMany({
    where: {
      ...(query.farmerId !== undefined ? { farmerId: query.farmerId } : {}),
      ...(query.status !== undefined ? { status: query.status } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: PAYOUT_SELECT,
  });

  return payouts.map(toPayoutDto);
}

export async function getFarmerEarningsSummary(
  farmerId: string,
): Promise<FarmerEarningsSummaryDto> {
  const [deliveredItems, payouts] = await Promise.all([
    prisma.orderItem.findMany({
      where: {
        farmerId,
        order: {
          status: OrderStatus.DELIVERED,
        },
      },
      select: {
        lineTotal: true,
        commissionAmount: true,
        payoutId: true,
      },
    }),
    prisma.payout.findMany({
      where: { farmerId },
      orderBy: { createdAt: 'desc' },
      select: PAYOUT_SELECT,
    }),
  ]);

  let grossDeliveredTotal = new Prisma.Decimal(0);
  let commissionDeliveredTotal = new Prisma.Decimal(0);
  let unpaidDeliveredNet = new Prisma.Decimal(0);

  for (const item of deliveredItems) {
    const net = item.lineTotal.sub(item.commissionAmount);
    grossDeliveredTotal = grossDeliveredTotal.add(item.lineTotal);
    commissionDeliveredTotal = commissionDeliveredTotal.add(item.commissionAmount);
    if (item.payoutId === null) {
      unpaidDeliveredNet = unpaidDeliveredNet.add(net);
    }
  }

  let pendingPayoutsNet = new Prisma.Decimal(0);
  let paidTotal = new Prisma.Decimal(0);

  for (const payout of payouts) {
    if (payout.status === PayoutStatus.PAID) {
      paidTotal = paidTotal.add(payout.netAmount);
    } else {
      pendingPayoutsNet = pendingPayoutsNet.add(payout.netAmount);
    }
  }

  const netDeliveredTotal = grossDeliveredTotal.sub(commissionDeliveredTotal);
  const pendingTotal = unpaidDeliveredNet.add(pendingPayoutsNet);

  return {
    pendingTotal: pendingTotal.toFixed(2),
    paidTotal: paidTotal.toFixed(2),
    breakdown: {
      unpaidDeliveredNet: unpaidDeliveredNet.toFixed(2),
      pendingPayoutsNet: pendingPayoutsNet.toFixed(2),
      grossDeliveredTotal: grossDeliveredTotal.toFixed(2),
      commissionDeliveredTotal: commissionDeliveredTotal.toFixed(2),
      netDeliveredTotal: netDeliveredTotal.toFixed(2),
    },
    payouts: payouts.map(toPayoutDto),
  };
}
