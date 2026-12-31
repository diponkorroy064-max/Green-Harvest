import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './test-env.js';

describe('GET /api/home', () => {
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

  it('returns only orderable products, max 8 per list, DELIVERED bestSellers, first-name reviews, per-city Redis cache, and zero PII', async () => {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const rajshahi = await ctx.prisma.city.create({
      data: { name: 'Rajshahi', nameBn: 'রাজশাহী', deliveryFee: '80.00' },
    });
    const fruits = await ctx.prisma.category.create({
      data: { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
    });

    const farmerEmail = 'secret-farmer@private.example';
    const farmerPhone = '+8801799887766';
    const payoutSecret = 'bKash-01799887766-PERSONAL';
    const consumerEmail = 'secret-buyer@private.example';
    const consumerPhone = '+8801811223344';
    const secretStreet = 'House 99, Secret Lane, Dhanmondi';

    const farmer = await ctx.prisma.user.create({
      data: {
        email: farmerEmail,
        phone: farmerPhone,
        passwordHash: 'x',
        name: 'Rahim Uddin',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Padma Valley Farm',
            district: 'Rajshahi',
            payoutAccountDetails: payoutSecret,
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });
    const consumer = await ctx.prisma.user.create({
      data: {
        email: consumerEmail,
        phone: consumerPhone,
        passwordHash: 'x',
        name: 'Nusrat Jahan',
        role: 'CONSUMER',
      },
    });

    const futureDiscount = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const pastHarvest = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);

    // 10 orderable Dhaka products (to verify max 8 cap)
    const createdProducts = [];
    for (let i = 1; i <= 10; i++) {
      const p = await ctx.prisma.product.create({
        data: {
          farmerId: farmer.id,
          categoryId: fruits.id,
          title: `Mango Lot ${i}`,
          titleBn: `আম ${i}`,
          description: 'Fresh',
          descriptionBn: 'তাজা',
          unitPrice: '200.00',
          unit: 'kg',
          stockQuantity: '20.000',
          grade: 'A',
          harvestDate: new Date(),
          shelfLifeDays: 10,
          discountPercent: i <= 9 ? 10 + i : null,
          discountEndsAt: i <= 9 ? futureDiscount : null,
          isFeatured: true,
          status: 'APPROVED',
          cities: { create: [{ cityId: dhaka.id }] },
        },
      });
      createdProducts.push(p);
    }

    // Non-orderable products that MUST NOT appear: PENDING, out-of-stock, expired, and Rajshahi-only
    const pendingProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Pending Secret Mango',
        titleBn: 'পেন্ডিং আম',
        description: 'Pending',
        descriptionBn: 'পেন্ডিং',
        unitPrice: '150.00',
        unit: 'kg',
        stockQuantity: '10.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 10,
        isFeatured: true,
        status: 'PENDING',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });
    const expiredProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Expired Mango',
        titleBn: 'মেয়াদোত্তীর্ণ আম',
        description: 'Expired',
        descriptionBn: 'মেয়াদোত্তীর্ণ',
        unitPrice: '150.00',
        unit: 'kg',
        stockQuantity: '10.000',
        grade: 'A',
        harvestDate: pastHarvest,
        shelfLifeDays: 3,
        isFeatured: true,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });
    const rajshahiOnlyProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Rajshahi Only Litchi',
        titleBn: 'রাজশাহী লিচু',
        description: 'Only in Rajshahi',
        descriptionBn: 'শুধু রাজশাহীতে',
        unitPrice: '300.00',
        unit: 'kg',
        stockQuantity: '10.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 10,
        isFeatured: true,
        status: 'APPROVED',
        cities: { create: [{ cityId: rajshahi.id }] },
      },
    });

    const topProduct = createdProducts[0]!;
    const pendingOrderProduct = createdProducts[1]!;

    // DELIVERED order for topProduct + review by Nusrat Jahan
    const deliveredOrder = await ctx.prisma.order.create({
      data: {
        orderNumber: 'GH-HOME-0001',
        consumerId: consumer.id,
        cityId: dhaka.id,
        shippingAddressSnapshot: `Nusrat Jahan, ${consumerPhone}, ${secretStreet}, Dhaka`,
        subtotal: '600.00',
        deliveryFee: '60.00',
        totalAmount: '660.00',
        status: 'DELIVERED',
        items: {
          create: [
            {
              productId: topProduct.id,
              farmerId: farmer.id,
              productTitleSnapshot: topProduct.title,
              quantity: '3.000',
              unitPrice: '200.00',
              commissionRate: '10.00',
              commissionAmount: '60.00',
              lineTotal: '600.00',
            },
          ],
        },
      },
      include: { items: true },
    });

    // PENDING order for pendingOrderProduct (must NOT count in bestSellers)
    await ctx.prisma.order.create({
      data: {
        orderNumber: 'GH-HOME-0002',
        consumerId: consumer.id,
        cityId: dhaka.id,
        shippingAddressSnapshot: `Nusrat Jahan, ${consumerPhone}, ${secretStreet}, Dhaka`,
        subtotal: '1000.00',
        deliveryFee: '60.00',
        totalAmount: '1060.00',
        status: 'PENDING',
        items: {
          create: [
            {
              productId: pendingOrderProduct.id,
              farmerId: farmer.id,
              productTitleSnapshot: pendingOrderProduct.title,
              quantity: '5.000',
              unitPrice: '200.00',
              commissionRate: '10.00',
              commissionAmount: '100.00',
              lineTotal: '1000.00',
            },
          ],
        },
      },
    });

    await ctx.prisma.review.create({
      data: {
        orderItemId: deliveredOrder.items[0]!.id,
        productId: topProduct.id,
        consumerId: consumer.id,
        rating: 5,
        comment: 'Super sweet mangoes!',
      },
    });

    const res = await request(ctx.app).get('/api/home?city=Dhaka');
    expect(res.status).toBe(200);

    const body = res.body as {
      city: string | null;
      categories: Array<{ id: string; productCount: number }>;
      deals: Array<{ id: string }>;
      featured: Array<{ id: string }>;
      freshHarvest: Array<{ id: string }>;
      bestSellers: Array<{ id: string; soldQuantity: string }>;
      farmers: Array<Record<string, unknown>>;
      latestReviews: Array<{ reviewerFirstName: string }>;
    };

    expect(body.city).toBe('Dhaka');
    expect(body.categories.length).toBeLessThanOrEqual(8);
    expect(body.deals.length).toBe(8);
    expect(body.featured.length).toBe(8);
    expect(body.freshHarvest.length).toBe(8);

    // Best sellers come from DELIVERED items only
    expect(body.bestSellers.length).toBe(1);
    expect(body.bestSellers[0]?.id).toBe(topProduct.id);
    expect(body.bestSellers[0]?.soldQuantity).toBe('3.000');

    // Farmers return ONLY farmName, district, productCount, isDemo
    expect(body.farmers).toEqual([
      {
        farmName: 'Padma Valley Farm',
        district: 'Rajshahi',
        productCount: 10,
        isDemo: false,
      },
    ]);

    // Latest reviews return first name ONLY + isDemo flag
    expect(body.latestReviews.length).toBe(1);
    expect(body.latestReviews[0]?.reviewerFirstName).toBe('Nusrat');
    expect((body.latestReviews[0] as unknown as { isDemo: boolean }).isDemo).toBe(false);

    // Non-orderable or other-city products never appear
    const rawJson = JSON.stringify(body);
    expect(rawJson).not.toContain(pendingProduct.id);
    expect(rawJson).not.toContain(expiredProduct.id);
    expect(rawJson).not.toContain(rajshahiOnlyProduct.id);

    // ZERO PII (no email, phone, street address, payout details, or reviewer last name)
    expect(rawJson).not.toContain(farmerEmail);
    expect(rawJson).not.toContain(consumerEmail);
    expect(rawJson).not.toContain('@');
    expect(rawJson).not.toContain(farmerPhone);
    expect(rawJson).not.toContain(consumerPhone);
    expect(rawJson).not.toContain(secretStreet);
    expect(rawJson).not.toContain(payoutSecret);
    expect(rawJson).not.toContain('Jahan');

    // Per-city Redis cache key was written
    const cachedValue = await ctx.redis.get('cache:home:v0:city:dhaka');
    expect(cachedValue).not.toBeNull();
  });
});
