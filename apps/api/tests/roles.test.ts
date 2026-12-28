import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('Role-based access control', () => {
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

  it('enforces auth, role guards, approved-farmer guard, and demo admin read-only mode', async () => {
    const consumer = await ctx.prisma.user.create({
      data: {
        email: 'consumer@test.local',
        phone: '+8801700000011',
        passwordHash: 'x',
        name: 'Test Consumer',
        role: 'CONSUMER',
      },
    });
    const pendingFarmer = await ctx.prisma.user.create({
      data: {
        email: 'pending-farmer@test.local',
        phone: '+8801700000012',
        passwordHash: 'x',
        name: 'Pending Farmer',
        role: 'FARMER',
        farmerProfile: {
          create: { farmName: 'Pending Farm', district: 'Bogura', status: 'PENDING' },
        },
      },
    });
    const demoAdmin = await ctx.prisma.user.create({
      data: {
        email: 'demo-admin@greenharvest.demo',
        phone: '+8801700000013',
        passwordHash: 'x',
        name: 'Demo Admin',
        role: 'ADMIN',
      },
    });
    const realAdmin = await ctx.prisma.user.create({
      data: {
        email: 'admin@greenharvest.local',
        phone: '+8801700000014',
        passwordHash: 'x',
        name: 'Real Admin',
        role: 'ADMIN',
      },
    });

    const consumerCookie = await ctx.makeAuthCookie(consumer);
    const pendingFarmerCookie = await ctx.makeAuthCookie(pendingFarmer);
    const demoAdminCookie = await ctx.makeAuthCookie(demoAdmin);
    const realAdminCookie = await ctx.makeAuthCookie(realAdmin);

    // Unauthenticated gets 401
    const unauthRes = await request(ctx.app).get('/api/stats/summary');
    expect(unauthRes.status).toBe(401);

    // Consumer gets 403 on admin and farmer routes
    const consumerAdminRes = await request(ctx.app)
      .get('/api/stats/summary')
      .set('Cookie', consumerCookie);
    expect(consumerAdminRes.status).toBe(403);

    const consumerFarmerRes = await request(ctx.app)
      .get('/api/farmers/me')
      .set('Cookie', consumerCookie);
    expect(consumerFarmerRes.status).toBe(403);

    // Unapproved farmer gets 403 on farmer product routes
    const unapprovedProductRes = await request(ctx.app)
      .get('/api/products/mine')
      .set('Cookie', pendingFarmerCookie);
    expect(unapprovedProductRes.status).toBe(403);

    // Demo admin can read admin routes (200) but gets 403 on writes
    const demoReadRes = await request(ctx.app)
      .get('/api/stats/summary')
      .set('Cookie', demoAdminCookie);
    expect(demoReadRes.status).toBe(200);

    const demoWriteRes = await request(ctx.app)
      .post('/api/cities')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', demoAdminCookie)
      .send({ name: 'Sylhet', nameBn: 'সিলেট', deliveryFee: 70 });
    expect(demoWriteRes.status).toBe(403);
    expect(demoWriteRes.body.error.message).toMatch(/read-only/i);

    // Real admin succeeds on write
    const realWriteRes = await request(ctx.app)
      .post('/api/cities')
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', realAdminCookie)
      .send({ name: 'Sylhet', nameBn: 'সিলেট', deliveryFee: 70 });
    expect(realWriteRes.status).toBe(201);
  });
});
