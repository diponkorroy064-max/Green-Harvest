import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('Farmer discounts and admin featured toggle', () => {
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

  it('lets farmer set/remove discount without resetting approval, blocks cross-farmer access and farmer isFeatured, and lets admin toggle isFeatured only on APPROVED products', async () => {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const fruits = await ctx.prisma.category.create({
      data: { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
    });
    const admin = await ctx.prisma.user.create({
      data: {
        email: 'admin@greenharvest.local',
        phone: '+8801700000061',
        passwordHash: 'x',
        name: 'Admin',
        role: 'ADMIN',
      },
    });
    const farmerA = await ctx.prisma.user.create({
      data: {
        email: 'farmer-a@promo.test',
        phone: '+8801700000062',
        passwordHash: 'x',
        name: 'Farmer A',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Farm A',
            district: 'Rajshahi',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });
    const farmerB = await ctx.prisma.user.create({
      data: {
        email: 'farmer-b@promo.test',
        phone: '+8801700000063',
        passwordHash: 'x',
        name: 'Farmer B',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Farm B',
            district: 'Bogura',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });

    const approvedProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmerA.id,
        categoryId: fruits.id,
        title: 'Himsagar Mango',
        titleBn: 'হিমসাগর আম',
        description: 'Fresh mango',
        descriptionBn: 'তাজা আম',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '30.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 7,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    const pendingProduct = await ctx.prisma.product.create({
      data: {
        farmerId: farmerA.id,
        categoryId: fruits.id,
        title: 'Pending Litchi',
        titleBn: 'অপেক্ষমাণ লিচু',
        description: 'Pending review',
        descriptionBn: 'অনুমোদনের অপেক্ষায়',
        unitPrice: '300.00',
        unit: 'kg',
        stockQuantity: '15.000',
        grade: 'A',
        harvestDate: new Date(),
        shelfLifeDays: 5,
        status: 'PENDING',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    const adminCookie = await ctx.makeAuthCookie(admin);
    const farmerACookie = await ctx.makeAuthCookie(farmerA);
    const farmerBCookie = await ctx.makeAuthCookie(farmerB);

    const endsAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

    // 1. Farmer A sets discount on own APPROVED product -> stays APPROVED
    const setDiscountRes = await request(ctx.app)
      .patch(`/api/products/mine/${approvedProduct.id}/discount`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', farmerACookie)
      .send({ discountPercent: 15, discountEndsAt: endsAt });

    expect(setDiscountRes.status).toBe(200);
    expect(setDiscountRes.body.product.status).toBe('APPROVED');
    expect(setDiscountRes.body.product.discountPercent).toBe(15);
    expect(setDiscountRes.body.product.discountEndsAt).toBe(endsAt);
    expect(setDiscountRes.body.product.isFeatured).toBe(false);

    // 2. Farmer B cannot set or remove discount on Farmer A's product -> 404
    const crossFarmerRes = await request(ctx.app)
      .patch(`/api/products/mine/${approvedProduct.id}/discount`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', farmerBCookie)
      .send({ discountPercent: 10, discountEndsAt: endsAt });
    expect(crossFarmerRes.status).toBe(404);

    // 3. Farmer A cannot pass isFeatured on discount route (strict schema -> 400)
    const farmerFeaturedViaDiscount = await request(ctx.app)
      .patch(`/api/products/mine/${approvedProduct.id}/discount`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', farmerACookie)
      .send({ discountPercent: 15, discountEndsAt: endsAt, isFeatured: true });
    expect(farmerFeaturedViaDiscount.status).toBe(400);

    // 4. Farmer A cannot call admin featured route -> 403
    const farmerFeaturedAdminRoute = await request(ctx.app)
      .patch(`/api/products/${approvedProduct.id}/featured`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', farmerACookie)
      .send({ isFeatured: true });
    expect(farmerFeaturedAdminRoute.status).toBe(403);

    // 5. Farmer A removes discount -> stays APPROVED, discount fields cleared
    const removeDiscountRes = await request(ctx.app)
      .patch(`/api/products/mine/${approvedProduct.id}/discount`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', farmerACookie)
      .send({ discountPercent: null, discountEndsAt: null });
    expect(removeDiscountRes.status).toBe(200);
    expect(removeDiscountRes.body.product.status).toBe('APPROVED');
    expect(removeDiscountRes.body.product.discountPercent).toBeNull();
    expect(removeDiscountRes.body.product.discountEndsAt).toBeNull();

    // 6. Admin cannot feature a PENDING product -> 409
    const featurePendingRes = await request(ctx.app)
      .patch(`/api/products/${pendingProduct.id}/featured`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ isFeatured: true });
    expect(featurePendingRes.status).toBe(409);

    // 7. Admin toggles isFeatured true -> false on APPROVED product
    const featureOnRes = await request(ctx.app)
      .patch(`/api/products/${approvedProduct.id}/featured`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ isFeatured: true });
    expect(featureOnRes.status).toBe(200);
    expect(featureOnRes.body.product.isFeatured).toBe(true);

    const featureOffRes = await request(ctx.app)
      .patch(`/api/products/${approvedProduct.id}/featured`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', adminCookie)
      .send({ isFeatured: false });
    expect(featureOffRes.status).toBe(200);
    expect(featureOffRes.body.product.isFeatured).toBe(false);
  });
});
