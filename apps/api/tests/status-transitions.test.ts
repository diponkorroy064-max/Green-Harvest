import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('Order status transitions and cancellation stock restoration', () => {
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

  async function seedOrderFixture() {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const veg = await ctx.prisma.category.create({
      data: { name: 'Vegetables', nameBn: 'শাকসবজি', slug: 'vegetables' },
    });
    const admin = await ctx.prisma.user.create({
      data: {
        email: 'admin@greenharvest.local',
        phone: '+8801700000031',
        passwordHash: 'x',
        name: 'Admin',
        role: 'ADMIN',
      },
    });
    const farmer = await ctx.prisma.user.create({
      data: {
        email: 'farmer@status.test',
        phone: '+8801700000032',
        passwordHash: 'x',
        name: 'Farmer',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Status Farm',
            district: 'Rajshahi',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });
    const consumer = await ctx.prisma.user.create({
      data: {
        email: 'consumer@status.test',
        phone: '+8801700000033',
        passwordHash: 'x',
        name: 'Consumer',
        role: 'CONSUMER',
      },
    });
    const address = await ctx.prisma.address.create({
      data: {
        userId: consumer.id,
        cityId: dhaka.id,
        recipientName: 'Consumer',
        phone: '+8801711000033',
        streetAddress: 'Road 3, House 9',
        area: 'Mirpur',
      },
    });
    const product = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: veg.id,
        title: 'Fresh Tomato',
        titleBn: 'তাজা টমেটো',
        description: 'Red vine tomato',
        descriptionBn: 'লাল টমেটো',
        unitPrice: '80.00',
        unit: 'kg',
        stockQuantity: '10.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 6,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    return {
      adminCookie: await ctx.makeAuthCookie(admin),
      consumerCookie: await ctx.makeAuthCookie(consumer),
      address,
      product,
    };
  }

  it('allows valid state machine transitions and rejects invalid ones with 409', async () => {
    const { adminCookie, consumerCookie, address, product } = await seedOrderFixture();

    const createRes = await request(ctx.app)
      .post('/api/orders')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', consumerCookie)
      .set('Idempotency-Key', 'status-flow-order-0001')
      .send({ addressId: address.id, items: [{ productId: product.id, quantity: 3 }] });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.order.id as string;

    // Invalid jump PENDING -> DELIVERED returns 409
    const invalidJump = await request(ctx.app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'DELIVERED' });
    expect(invalidJump.status).toBe(409);

    // Valid PENDING -> CONFIRMED
    const confirmRes = await request(ctx.app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'CONFIRMED' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.order.status).toBe('CONFIRMED');

    // Consumer cannot cancel once CONFIRMED -> 409
    const consumerCancelConfirmed = await request(ctx.app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', consumerCookie)
      .send({ note: 'Too late' });
    expect(consumerCancelConfirmed.status).toBe(409);

    // Valid CONFIRMED -> COLLECTED
    const collectRes = await request(ctx.app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'COLLECTED' });
    expect(collectRes.status).toBe(200);

    // Invalid COLLECTED -> CANCELLED -> 409
    const cancelCollected = await request(ctx.app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'CANCELLED' });
    expect(cancelCollected.status).toBe(409);

    // Valid COLLECTED -> DELIVERED
    const deliverRes = await request(ctx.app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'DELIVERED' });
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.order.status).toBe('DELIVERED');

    // Invalid DELIVERED -> CANCELLED -> 409
    const cancelDelivered = await request(ctx.app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ status: 'CANCELLED' });
    expect(cancelDelivered.status).toBe(409);
  });

  it('restores stock once when consumer cancels a PENDING order', async () => {
    const { consumerCookie, address, product } = await seedOrderFixture();

    const createRes = await request(ctx.app)
      .post('/api/orders')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', consumerCookie)
      .set('Idempotency-Key', 'cancel-restore-order-0001')
      .send({ addressId: address.id, items: [{ productId: product.id, quantity: 4 }] });
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.order.id as string;

    let prod = await ctx.prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(prod.stockQuantity.toFixed(3)).toBe('6.000');

    // Cancel PENDING order -> restores stock to 10.000
    const cancelRes = await request(ctx.app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', consumerCookie)
      .send({ note: 'Changed mind' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe('CANCELLED');

    prod = await ctx.prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(prod.stockQuantity.toFixed(3)).toBe('10.000');

    // Second cancel returns 409 and does NOT double-restore stock
    const secondCancelRes = await request(ctx.app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', consumerCookie)
      .send({ note: 'Duplicate cancel' });
    expect(secondCancelRes.status).toBe(409);

    prod = await ctx.prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(prod.stockQuantity.toFixed(3)).toBe('10.000');
  });
});
