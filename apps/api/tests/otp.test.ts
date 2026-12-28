import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('OTP authentication flow', () => {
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

  it('sends OTP, rejects wrong/reused/expired codes, and registers new consumer on valid verify', async () => {
    const email = 'new-buyer@example.com';

    const reqRes = await request(ctx.app)
      .post('/api/auth/request-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, locale: 'en' });

    expect(reqRes.status).toBe(200);
    expect(ctx.emails.length).toBe(1);
    const otp = ctx.emails[0]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    // Resend within cooldown is rejected with 429
    const cooldownRes = await request(ctx.app)
      .post('/api/auth/request-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, locale: 'en' });
    expect(cooldownRes.status).toBe(429);

    // Wrong OTP is rejected
    const wrongOtp = otp === '000000' ? '111111' : '000000';
    const wrongRes = await request(ctx.app)
      .post('/api/auth/verify-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, code: wrongOtp, name: 'Buyer One', role: 'CONSUMER' });
    expect(wrongRes.status).toBe(400);

    // Cannot register as ADMIN
    const adminRoleRes = await request(ctx.app)
      .post('/api/auth/verify-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, code: otp, name: 'Fake Admin', role: 'ADMIN' });
    expect(adminRoleRes.status).toBe(400);

    // Valid OTP registers new CONSUMER and sets auth cookies
    const verifyRes = await request(ctx.app)
      .post('/api/auth/verify-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, code: otp, name: 'Buyer One', role: 'CONSUMER' });

    expect(verifyRes.status).toBe(201);
    expect(verifyRes.body.user.email).toBe(email);
    expect(verifyRes.body.user.role).toBe('CONSUMER');
    expect(verifyRes.body.isNewUser).toBe(true);
    const setCookies = verifyRes.headers['set-cookie'];
    expect(Array.isArray(setCookies)).toBe(true);

    // Reusing the same OTP is rejected
    const reuseRes = await request(ctx.app)
      .post('/api/auth/verify-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, code: otp });
    expect(reuseRes.status).toBe(400);
  });

  it('rejects expired OTP codes', async () => {
    const email = 'expired-user@example.com';

    const reqRes = await request(ctx.app)
      .post('/api/auth/request-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, locale: 'bn' });
    expect(reqRes.status).toBe(200);
    const otp = ctx.emails[0]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    // Simulate Redis TTL expiry
    ctx.redis.deleteKey(`auth:otp:${email}`);

    const verifyRes = await request(ctx.app)
      .post('/api/auth/verify-otp')
      .set('Origin', TEST_ORIGIN)
      .send({ email, code: otp, name: 'Late User', role: 'CONSUMER' });
    expect(verifyRes.status).toBe(400);
  });
});
