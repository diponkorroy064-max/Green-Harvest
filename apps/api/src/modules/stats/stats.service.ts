import { OrderStatus, PayoutStatus, Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';

export interface AdminStatsSummaryDto {
  orders: {
    total: number;
    pending: number;
    confirmed: number;
    collected: number;
    delivered: number;
    cancelled: number;
  };
  sales: {
    deliveredSubtotal: string;
    deliveredDeliveryFees: string;
    deliveredTotal: string;
  };
  commission: {
    totalCommission: string;
    netFarmerEarnings: string;
  };
  payouts: {
    pendingTotal: string;
    paidTotal: string;
  };
}

export async function getAdminStatsSummary(): Promise<AdminStatsSummaryDto> {
  const [orderGroups, deliveredOrderAgg, deliveredItemAgg, payoutGroups] = await Promise.all([
    prisma.order.groupBy({
      by: ['status'],
      _count: { id: true },
    }),
    prisma.order.aggregate({
      where: { status: OrderStatus.DELIVERED },
      _sum: {
        subtotal: true,
        deliveryFee: true,
        totalAmount: true,
      },
    }),
    prisma.orderItem.aggregate({
      where: { order: { status: OrderStatus.DELIVERED } },
      _sum: {
        lineTotal: true,
        commissionAmount: true,
      },
    }),
    prisma.payout.groupBy({
      by: ['status'],
      _sum: { netAmount: true },
    }),
  ]);

  const countsByStatus = new Map<OrderStatus, number>();
  let totalOrders = 0;
  for (const row of orderGroups) {
    countsByStatus.set(row.status, row._count.id);
    totalOrders += row._count.id;
  }

  const deliveredSubtotal = deliveredOrderAgg._sum.subtotal ?? new Prisma.Decimal(0);
  const deliveredDeliveryFees = deliveredOrderAgg._sum.deliveryFee ?? new Prisma.Decimal(0);
  const deliveredTotal = deliveredOrderAgg._sum.totalAmount ?? new Prisma.Decimal(0);

  const deliveredLineTotal = deliveredItemAgg._sum.lineTotal ?? new Prisma.Decimal(0);
  const totalCommission = deliveredItemAgg._sum.commissionAmount ?? new Prisma.Decimal(0);
  const netFarmerEarnings = deliveredLineTotal.sub(totalCommission);

  let pendingPayouts = new Prisma.Decimal(0);
  let paidPayouts = new Prisma.Decimal(0);
  for (const row of payoutGroups) {
    const amount = row._sum.netAmount ?? new Prisma.Decimal(0);
    if (row.status === PayoutStatus.PAID) {
      paidPayouts = amount;
    } else {
      pendingPayouts = amount;
    }
  }

  return {
    orders: {
      total: totalOrders,
      pending: countsByStatus.get(OrderStatus.PENDING) ?? 0,
      confirmed: countsByStatus.get(OrderStatus.CONFIRMED) ?? 0,
      collected: countsByStatus.get(OrderStatus.COLLECTED) ?? 0,
      delivered: countsByStatus.get(OrderStatus.DELIVERED) ?? 0,
      cancelled: countsByStatus.get(OrderStatus.CANCELLED) ?? 0,
    },
    sales: {
      deliveredSubtotal: deliveredSubtotal.toFixed(2),
      deliveredDeliveryFees: deliveredDeliveryFees.toFixed(2),
      deliveredTotal: deliveredTotal.toFixed(2),
    },
    commission: {
      totalCommission: totalCommission.toFixed(2),
      netFarmerEarnings: netFarmerEarnings.toFixed(2),
    },
    payouts: {
      pendingTotal: pendingPayouts.toFixed(2),
      paidTotal: paidPayouts.toFixed(2),
    },
  };
}
