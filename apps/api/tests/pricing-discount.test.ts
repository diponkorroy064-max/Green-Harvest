import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('Effective pricing, discounts, cart refresh, and order commission', () => {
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

  it('applies active discount, ignores expired discount, refreshes cart prices, and applies commission to discounted price', async () => {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const fruits = await ctx.prisma.category.create({
      data: { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
    });
    const farmer = await ctx.prisma.user.create({
      data: {
        email: 'farmer@discount.test',
        phone: '+8801700000051',
        passwordHash: 'x',
        name: 'Discount Farmer',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Discount Orchard',
            district: 'Rajshahi',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });
    const consumer = await ctx.prisma.user.create({
      data: {
        email: 'consumer@discount.test',
        phone: '+8801700000052',
        passwordHash: 'x',
        name: 'Discount Consumer',
        role: 'CONSUMER',
      },
    });
    const address = await ctx.prisma.address.create({
      data: {
        userId: consumer.id,
        cityId: dhaka.id,
        recipientName: 'Discount Consumer',
        phone: '+8801711000052',
        streetAddress: 'House 12, Road 4',
        area: 'Banani',
      },
    });

    const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const pastDate = new Date(Date.now() - 60 * 60 * 1000);

    // Active 20% discount: 200.00 -> 160.00
    const activeDiscountProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Active Discount Mango',
        titleBn: 'ছাড়ের আম',
        description: 'Fresh mango with active 20% off',
        descriptionBn: '২০% ছাড়ে তাজা আম',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 7,
        discountPercent: 20,
        discountEndsAt: futureDate,
        isFeatured: true,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // Expired 25% discount: must be ignored -> 200.00
    const expiredDiscountProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Expired Discount Litchi',
        titleBn: 'মেয়াদোত্তীর্ণ ছাড়ের লিচু',
        description: 'Discount ended an hour ago',
        descriptionBn: 'ছাড়ের মেয়াদ শেষ',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 7,
        discountPercent: 25,
        discountEndsAt: pastDate,
        isFeatured: false,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // 1. Catalog list reflects active discount and ignores expired discount
    const listRes = await request(ctx.app).get('/api/catalog');
    expect(listRes.status).toBe(200);
    const items = listRes.body.items as Array<{
      id: string;
      unitPrice: string;
      effectiveUnitPrice: string;
      discountPercent: number | null;
      discountEndsAt: string | null;
    }>;

    const listedActive = items.find((i) => i.id === activeDiscountProduct.id);
    expect(listedActive?.unitPrice).toBe('200.00');
    expect(listedActive?.effectiveUnitPrice).toBe('160.00');
    expect(listedActive?.discountPercent).toBe(20);
    expect(listedActive?.discountEndsAt).toBe(futureDate.toISOString());

    const listedExpired = items.find((i) => i.id === expiredDiscountProduct.id);
    expect(listedExpired?.unitPrice).toBe('200.00');
    expect(listedExpired?.effectiveUnitPrice).toBe('200.00');
    expect(listedExpired?.discountPercent).toBeNull();
    expect(listedExpired?.discountEndsAt).toBeNull();

    // 2. Product detail reflects active discount and ignores expired discount
    const activeDetailRes = await request(ctx.app).get(`/api/catalog/${activeDiscountProduct.id}`);
    expect(activeDetailRes.status).toBe(200);
    expect(activeDetailRes.body.product.effectiveUnitPrice).toBe('160.00');
    expect(activeDetailRes.body.product.discountPercent).toBe(20);

    const expiredDetailRes = await request(ctx.app).get(
      `/api/catalog/${expiredDiscountProduct.id}`,
    );
    expect(expiredDetailRes.status).toBe(200);
    expect(expiredDetailRes.body.product.effectiveUnitPrice).toBe('200.00');
    expect(expiredDetailRes.body.product.discountPercent).toBeNull();

    // 3. Cart refresh returns fresh effective prices for both products
    const refreshRes = await request(ctx.app)
      .post('/api/catalog/refresh')
      .set('Origin', TEST_ORIGIN)
      .send({ productIds: [activeDiscountProduct.id, expiredDiscountProduct.id] });
    expect(refreshRes.status).toBe(200);
    const refreshedItems = refreshRes.body.items as Array<{
      id: string;
      effectiveUnitPrice: string;
      discountPercent: number | null;
    }>;
    expect(refreshedItems.find((i) => i.id === activeDiscountProduct.id)?.effectiveUnitPrice).toBe(
      '160.00',
    );
    expect(refreshedItems.find((i) => i.id === expiredDiscountProduct.id)?.effectiveUnitPrice).toBe(
      '200.00',
    );

    // 4. Order creation stores discounted unitPrice & applies 10% commission to discounted price,
    //    while ignoring the expired discount
    const consumerCookie = await ctx.makeAuthCookie(consumer);
    const orderRes = await request(ctx.app)
      .post('/api/orders')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', consumerCookie)
      .set('Idempotency-Key', 'discount-order-key-0001')
      .send({
        addressId: address.id,
        items: [
          { productId: activeDiscountProduct.id, quantity: 2 },
          { productId: expiredDiscountProduct.id, quantity: 1 },
        ],
      });

    expect(orderRes.status).toBe(201);
    const order = orderRes.body.order as {
      subtotal: string;
      deliveryFee: string;
      totalAmount: string;
      items: Array<{
        productId: string;
        unitPrice: string;
        lineTotal: string;
        commissionRate: string;
        commissionAmount: string;
      }>;
    };

    const activeOrderItem = order.items.find((i) => i.productId === activeDiscountProduct.id);
    expect(activeOrderItem?.unitPrice).toBe('160.00');
    expect(activeOrderItem?.lineTotal).toBe('320.00');
    expect(activeOrderItem?.commissionRate).toBe('10.00');
    expect(activeOrderItem?.commissionAmount).toBe('32.00');

    const expiredOrderItem = order.items.find((i) => i.productId === expiredDiscountProduct.id);
    expect(expiredOrderItem?.unitPrice).toBe('200.00');
    expect(expiredOrderItem?.lineTotal).toBe('200.00');
    expect(expiredOrderItem?.commissionAmount).toBe('20.00');

    // Subtotal = 320 + 200 = 520.00; Delivery = 60.00; Total = 580.00
    expect(order.subtotal).toBe('520.00');
    expect(order.deliveryFee).toBe('60.00');
    expect(order.totalAmount).toBe('580.00');

    // 5. Catalog cache was invalidated after order creation -> updated stock is immediately visible
    const afterDetailRes = await request(ctx.app).get(`/api/catalog/${activeDiscountProduct.id}`);
    expect(afterDetailRes.status).toBe(200);
    expect(afterDetailRes.body.product.stockQuantity).toBe('18.000');
  });
});
