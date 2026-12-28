import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('Farmer earnings and payouts', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  beforeEach(async () => {
    await ctx.resetAll();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('computes net earnings for DELIVERED items, prevents double payout, and updates paid totals', async () => {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const fruits = await ctx.prisma.category.create({
      data: { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
    });
    const admin = await ctx.prisma.user.create({
      data: {
        email: 'admin@greenharvest.local',
        phone: '+8801700000041',
        passwordHash: 'x',
        name: 'Admin',
        role: 'ADMIN',
      },
    });
    const farmer = await ctx.prisma.user.create({
      data: {
        email: 'farmer@payout.test',
        phone: '+8801700000042',
        passwordHash: 'x',
        name: 'Farmer Payout',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Payout Orchard',
            district: 'Rajshahi',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });
    const consumer = await ctx.prisma.user.create({
      data: {
        email: 'consumer@payout.test',
        phone: '+8801700000043',
        passwordHash: 'x',
        name: 'Consumer Payout',
        role: 'CONSUMER',
      },
    });
    const product = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Himsagar Mango',
        titleBn: 'হিমসাগর আম',
        description: 'Sweet mango',
        descriptionBn: 'মিষ্টি আম',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '50.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 7,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // DELIVERED order: lineTotal 400.00, commission 10% = 40.00 -> farmer net 360.00
    await ctx.prisma.order.create({
      data: {
        orderNumber: 'GH-PAYOUT-0001',
        consumerId: consumer.id,
        cityId: dhaka.id,
        shippingAddressSnapshot: 'House 1, Dhanmondi, Dhaka',
        subtotal: '400.00',
        deliveryFee: '60.00',
        totalAmount: '460.00',
        status: 'DELIVERED',
        items: {
          create: [
            {
              productId: product.id,
              farmerId: farmer.id,
              productTitleSnapshot: 'Himsagar Mango',
              quantity: '2.000',
              unitPrice: '200.00',
              commissionRate: '10.00',
              commissionAmount: '40.00',
              lineTotal: '400.00',
            },
          ],
        },
      },
    });

    // PENDING order: must NOT count toward farmer payout yet
    await ctx.prisma.order.create({
      data: {
        orderNumber: 'GH-PAYOUT-0002',
        consumerId: consumer.id,
        cityId: dhaka.id,
        shippingAddressSnapshot: 'House 1, Dhanmondi, Dhaka',
        subtotal: '200.00',
        deliveryFee: '60.00',
        totalAmount: '260.00',
        status: 'PENDING',
        items: {
          create: [
            {
              productId: product.id,
              farmerId: farmer.id,
              productTitleSnapshot: 'Himsagar Mango',
              quantity: '1.000',
              unitPrice: '200.00',
              commissionRate: '10.00',
              commissionAmount: '20.00',
              lineTotal: '200.00',
            },
          ],
        },
      },
    });

    const adminCookie = await ctx.makeAuthCookie(admin);
    const farmerCookie = await ctx.makeAuthCookie(farmer);

    // Farmer sees 360.00 unpaid/pending earnings and 0.00 paid
    const beforeEarnings = await request(ctx.app)
      .get('/api/payouts/mine')
      .set('Cookie', farmerCookie);
    expect(beforeEarnings.status).toBe(200);
    expect(beforeEarnings.body.pendingTotal).toBe('360.00');
    expect(beforeEarnings.body.paidTotal).toBe('0.00');

    // Admin creates payout (PENDING)
    const createPayoutRes = await request(ctx.app)
      .post('/api/payouts')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ farmerId: farmer.id, reference: 'BKASH-TX-001', markAsPaid: false });
    expect(createPayoutRes.status).toBe(201);
    expect(createPayoutRes.body.payout.grossAmount).toBe('400.00');
    expect(createPayoutRes.body.payout.commissionTotal).toBe('40.00');
    expect(createPayoutRes.body.payout.netAmount).toBe('360.00');
    expect(createPayoutRes.body.payout.status).toBe('PENDING');

    const payoutId = createPayoutRes.body.payout.id as string;

    // Second payout attempt for the same items fails -> item can never be in two payouts
    const duplicatePayoutRes = await request(ctx.app)
      .post('/api/payouts')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ farmerId: farmer.id, reference: 'BKASH-TX-002' });
    expect(duplicatePayoutRes.status).toBe(409);

    // Admin marks payout PAID
    const markPaidRes = await request(ctx.app)
      .patch(`/api/payouts/${payoutId}/mark-paid`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ reference: 'BKASH-TX-001-CONFIRMED' });
    expect(markPaidRes.status).toBe(200);
    expect(markPaidRes.body.payout.status).toBe('PAID');

    // Farmer now sees 0.00 pending and 360.00 paid
    const afterEarnings = await request(ctx.app)
      .get('/api/payouts/mine')
      .set('Cookie', farmerCookie);
    expect(afterEarnings.status).toBe(200);
    expect(afterEarnings.body.pendingTotal).toBe('0.00');
    expect(afterEarnings.body.paidTotal).toBe('360.00');
  });
});
