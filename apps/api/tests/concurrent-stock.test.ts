import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('Concurrent order stock protection', () => {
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

  it('allows exactly one success when two concurrent orders compete for the last stock', async () => {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const fruits = await ctx.prisma.category.create({
      data: { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
    });
    const farmer = await ctx.prisma.user.create({
      data: {
        email: 'farmer@stock.test',
        phone: '+8801700000021',
        passwordHash: 'x',
        name: 'Farmer Stock',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Stock Farm',
            district: 'Rajshahi',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });
    const buyer1 = await ctx.prisma.user.create({
      data: {
        email: 'buyer1@stock.test',
        phone: '+8801700000022',
        passwordHash: 'x',
        name: 'Buyer One',
        role: 'CONSUMER',
      },
    });
    const buyer2 = await ctx.prisma.user.create({
      data: {
        email: 'buyer2@stock.test',
        phone: '+8801700000023',
        passwordHash: 'x',
        name: 'Buyer Two',
        role: 'CONSUMER',
      },
    });

    const addr1 = await ctx.prisma.address.create({
      data: {
        userId: buyer1.id,
        cityId: dhaka.id,
        recipientName: 'Buyer One',
        phone: '+8801711000001',
        streetAddress: 'House 10, Road 5',
        area: 'Dhanmondi',
      },
    });
    const addr2 = await ctx.prisma.address.create({
      data: {
        userId: buyer2.id,
        cityId: dhaka.id,
        recipientName: 'Buyer Two',
        phone: '+8801711000002',
        streetAddress: 'House 20, Road 7',
        area: 'Gulshan',
      },
    });

    const product = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Last Mango Box',
        titleBn: 'শেষ আমের বাক্স',
        description: 'Only 1 unit left',
        descriptionBn: 'মাত্র ১টি বাকি',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '1.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 7,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    const cookie1 = await ctx.makeAuthCookie(buyer1);
    const cookie2 = await ctx.makeAuthCookie(buyer2);

    const [res1, res2] = await Promise.all([
      request(ctx.app)
        .post('/api/orders')
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', cookie1)
        .set('Idempotency-Key', 'concurrent-order-key-0001')
        .send({ addressId: addr1.id, items: [{ productId: product.id, quantity: 1 }] }),
      request(ctx.app)
        .post('/api/orders')
        .set('Origin', TEST_ORIGIN)
        .set('Cookie', cookie2)
        .set('Idempotency-Key', 'concurrent-order-key-0002')
        .send({ addressId: addr2.id, items: [{ productId: product.id, quantity: 1 }] }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const updatedProduct = await ctx.prisma.product.findUniqueOrThrow({
      where: { id: product.id },
    });
    expect(updatedProduct.stockQuantity.toFixed(3)).toBe('0.000');

    const orderCount = await ctx.prisma.order.count();
    expect(orderCount).toBe(1);
  });
});
