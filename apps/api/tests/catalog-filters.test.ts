import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from './test-env.js';

describe('Extended GET /api/catalog filters, effective-price sorting, and pagination', () => {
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

  it('supports multiple categories, effective price range/sort, grade, onSale, harvestedWithinDays, combined filters, and accurate totalPages', async () => {
    const dhaka = await ctx.prisma.city.create({
      data: { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
    });
    const rajshahi = await ctx.prisma.city.create({
      data: { name: 'Rajshahi', nameBn: 'রাজশাহী', deliveryFee: '80.00' },
    });
    const fruits = await ctx.prisma.category.create({
      data: { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
    });
    const vegetables = await ctx.prisma.category.create({
      data: { name: 'Vegetables', nameBn: 'শাকসবজি', slug: 'vegetables' },
    });
    const spices = await ctx.prisma.category.create({
      data: { name: 'Spices', nameBn: 'মসলা', slug: 'spices' },
    });
    const farmer = await ctx.prisma.user.create({
      data: {
        email: 'farmer@catalog-filters.test',
        phone: '+8801700000071',
        passwordHash: 'x',
        name: 'Filter Farmer',
        role: 'FARMER',
        farmerProfile: {
          create: {
            farmName: 'Filter Farm',
            district: 'Rajshahi',
            status: 'APPROVED',
            isVerified: true,
          },
        },
      },
    });

    const today = new Date();
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const futureDiscount = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const expiredDiscount = new Date(Date.now() - 60 * 60 * 1000);

    // P1: Fruits, Dhaka, Grade A, unitPrice 200, active 50% off -> effective 100.00, harvested today
    const p1 = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Fresh Himsagar Mango',
        titleBn: 'হিমসাগর আম',
        description: 'Sweet mango',
        descriptionBn: 'মিষ্টি আম',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: today,
        shelfLifeDays: 10,
        discountPercent: 50,
        discountEndsAt: futureDiscount,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // P2: Vegetables, Dhaka, Grade A, unitPrice 120, no discount -> effective 120.00, harvested 2 days ago
    const p2 = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: vegetables.id,
        title: 'Fresh Vine Tomato',
        titleBn: 'দেশি টমেটো',
        description: 'Juicy tomato',
        descriptionBn: 'রসালো টমেটো',
        unitPrice: '120.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: twoDaysAgo,
        shelfLifeDays: 15,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // P3: Fruits, Dhaka, Grade A, unitPrice 200, active 20% off -> effective 160.00, harvested today
    const p3 = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Fresh Langra Mango',
        titleBn: 'ল্যাংড়া আম',
        description: 'Aromatic mango',
        descriptionBn: 'সুগন্ধি আম',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: today,
        shelfLifeDays: 10,
        discountPercent: 20,
        discountEndsAt: futureDiscount,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // P4: Fruits, Dhaka, Grade A, unitPrice 200, EXPIRED 50% off -> effective 200.00, harvested today
    const p4 = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: fruits.id,
        title: 'Fresh Expired Promo Litchi',
        titleBn: 'লিচু',
        description: 'Expired promo',
        descriptionBn: 'মেয়াদ শেষ',
        unitPrice: '200.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: today,
        shelfLifeDays: 10,
        discountPercent: 50,
        discountEndsAt: expiredDiscount,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // P5: Vegetables, Dhaka, Grade Organic, unitPrice 140, harvested 10 days ago (shelfLife 30 -> unexpired)
    const p5 = await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: vegetables.id,
        title: 'Fresh Old Harvest Potato',
        titleBn: 'আলু',
        description: 'Potato',
        descriptionBn: 'আলু',
        unitPrice: '140.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'Organic',
        harvestDate: tenDaysAgo,
        shelfLifeDays: 30,
        status: 'APPROVED',
        cities: { create: [{ cityId: dhaka.id }] },
      },
    });

    // P6: Spices, Rajshahi-only, Grade A, unitPrice 110
    await ctx.prisma.product.create({
      data: {
        farmerId: farmer.id,
        categoryId: spices.id,
        title: 'Fresh Chili',
        titleBn: 'মরিচ',
        description: 'Green chili',
        descriptionBn: 'কাঁচা মরিচ',
        unitPrice: '110.00',
        unit: 'kg',
        stockQuantity: '20.000',
        grade: 'A',
        harvestDate: today,
        shelfLifeDays: 10,
        status: 'APPROVED',
        cities: { create: [{ cityId: rajshahi.id }] },
      },
    });

    // 1. Zod validation rejects minPrice > maxPrice and invalid harvestedWithinDays
    const badRange = await request(ctx.app).get('/api/catalog?minPrice=300&maxPrice=100');
    expect(badRange.status).toBe(400);

    const badDays = await request(ctx.app).get('/api/catalog?harvestedWithinDays=0');
    expect(badDays.status).toBe(400);

    // 2. Combined filters: multiple categories (fruits,vegetables) + city=Dhaka + grade=A
    //    + minPrice=90 + maxPrice=170 + harvestedWithinDays=3 + search=Fresh + sort=price_asc + limit=2
    //    Expected matches in exact effective-price ASC order: P1 (100), P2 (120), P3 (160) -> total=3, totalPages=2
    //    (P4 excluded because expired discount => effective 200 > 170; P5 excluded by grade/harvest; P6 excluded by city/category)
    const page1Res = await request(ctx.app).get(
      '/api/catalog?categories=fruits,vegetables&city=Dhaka&grade=a&minPrice=90&maxPrice=170&harvestedWithinDays=3&search=Fresh&sort=price_asc&page=1&limit=2',
    );
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    expect((page1Res.body.items as Array<{ id: string }>).map((i) => i.id)).toEqual([p1.id, p2.id]);

    const page2Res = await request(ctx.app).get(
      '/api/catalog?categories=fruits,vegetables&city=Dhaka&grade=a&minPrice=90&maxPrice=170&harvestedWithinDays=3&search=Fresh&sort=price_asc&page=2&limit=2',
    );
    expect(page2Res.status).toBe(200);
    expect(page2Res.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    expect((page2Res.body.items as Array<{ id: string }>).map((i) => i.id)).toEqual([p3.id]);

    // 3. onSale=true + sort=price_desc -> ONLY P3 (160), P1 (100) (P4 expired discount excluded!)
    const onSaleRes = await request(ctx.app).get('/api/catalog?onSale=true&sort=price_desc');
    expect(onSaleRes.status).toBe(200);
    expect(onSaleRes.body.pagination.total).toBe(2);
    expect((onSaleRes.body.items as Array<{ id: string }>).map((i) => i.id)).toEqual([
      p3.id,
      p1.id,
    ]);

    // 4. Verify P4 & P5 appear when filters are relaxed (price_desc puts P4=200 first)
    const dhakaDescRes = await request(ctx.app).get('/api/catalog?city=Dhaka&sort=price_desc');
    expect(dhakaDescRes.status).toBe(200);
    expect((dhakaDescRes.body.items as Array<{ id: string }>).map((i) => i.id)).toEqual([
      p4.id,
      p3.id,
      p5.id,
      p2.id,
      p1.id,
    ]);
  });
});
