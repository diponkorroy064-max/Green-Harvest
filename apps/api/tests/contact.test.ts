import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, TEST_ORIGIN, type TestContext } from './test-env.js';

describe('POST /api/contact', () => {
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

  it('rejects invalid input, drops honeypot spam, saves valid messages, emails CONTACT_TO_EMAIL with escaped HTML and replyTo, and enforces IP rate limit', async () => {
    // 1. Invalid payload (short name, invalid email, short message) -> 400
    const invalidRes = await request(ctx.app)
      .post('/api/contact')
      .set('Origin', TEST_ORIGIN)
      .set('X-Forwarded-For', '203.0.113.10')
      .send({
        name: 'A',
        email: 'not-an-email',
        subject: 'Hi',
        message: 'Too short',
      });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(await ctx.prisma.contactMessage.count()).toBe(0);
    expect(ctx.emails).toHaveLength(0);

    // 2. Honeypot filled -> 201 silently dropped (not saved, no email)
    const spamRes = await request(ctx.app)
      .post('/api/contact')
      .set('Origin', TEST_ORIGIN)
      .set('X-Forwarded-For', '203.0.113.11')
      .send({
        name: 'Spam Bot',
        email: 'bot@spam.example',
        subject: 'Buy cheap stuff',
        message: 'This is an automated spam message.',
        website: 'https://spam.example',
      });

    expect(spamRes.status).toBe(201);
    expect(await ctx.prisma.contactMessage.count()).toBe(0);
    expect(ctx.emails).toHaveLength(0);

    // 3. Valid submission with HTML characters -> saved first, then emailed with replyTo & escaped HTML
    const validRes = await request(ctx.app)
      .post('/api/contact')
      .set('Origin', TEST_ORIGIN)
      .set('X-Forwarded-For', '203.0.113.12')
      .send({
        name: '<b>Karim</b> & Co',
        email: 'karim@example.com',
        phone: '+8801711223344',
        subject: 'Delivery <question>',
        message: 'Hello <script>alert(1)</script> — can you deliver mangoes to Dhaka?',
      });

    expect(validRes.status).toBe(201);
    expect(typeof validRes.body.id).toBe('string');

    const saved = await ctx.prisma.contactMessage.findUnique({
      where: { id: validRes.body.id },
    });
    expect(saved).not.toBeNull();
    expect(saved?.status).toBe('NEW');
    expect(saved?.email).toBe('karim@example.com');
    expect(saved?.phone).toBe('+8801711223344');

    // Inline jobs run asynchronously via waitUntil; wait briefly for SMTP capture.
    const deadline = Date.now() + 3000;
    while (ctx.emails.length < 1 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }

    expect(ctx.emails).toHaveLength(1);
    const email = ctx.emails[0]!;
    const unfoldedRaw = email.raw.replaceAll(/=\r?\n/g, '');
    const htmlPart = unfoldedRaw.split('Content-Type: text/html')[1] ?? '';

    expect(email.to.some((addr) => addr.includes('support@greenharvest.local'))).toBe(true);
    expect(unfoldedRaw).toContain('Reply-To: karim@example.com');
    expect(htmlPart).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(htmlPart).toContain('&lt;b&gt;Karim&lt;/b&gt; &amp; Co');
    expect(htmlPart).toContain('Delivery &lt;question&gt;');
    expect(htmlPart).not.toContain('<script>alert(1)</script>');

    // 4. Rate limit per IP: 5 allowed per window, 6th returns 429
    const rateLimitIp = '203.0.113.99';
    for (let i = 0; i < 5; i++) {
      const res = await request(ctx.app)
        .post('/api/contact')
        .set('Origin', TEST_ORIGIN)
        .set('X-Forwarded-For', rateLimitIp)
        .send({
          name: 'Nadia Rahman',
          email: 'nadia@example.com',
          subject: `Inquiry number ${i + 1}`,
          message: 'Checking delivery schedule for Chattogram orders.',
        });
      expect(res.status).toBe(201);
    }

    const blockedRes = await request(ctx.app)
      .post('/api/contact')
      .set('Origin', TEST_ORIGIN)
      .set('X-Forwarded-For', rateLimitIp)
      .send({
        name: 'Nadia Rahman',
        email: 'nadia@example.com',
        subject: 'Too frequent inquiry',
        message: 'This 6th request should be rate limited.',
      });

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(blockedRes.headers['retry-after']).toBeDefined();
  });

  it('enforces ADMIN role (403 for other roles), masks PII and message text for demo admin, and lets real admin filter, paginate, read, and resolve', async () => {
    const [realAdmin, demoAdmin, consumer, farmer] = await Promise.all([
      ctx.prisma.user.create({
        data: {
          email: 'admin@greenharvest.local',
          phone: '+8801700000001',
          passwordHash: 'x',
          name: 'Real Admin',
          role: 'ADMIN',
        },
      }),
      ctx.prisma.user.create({
        data: {
          email: 'demo-admin@greenharvest.demo',
          phone: '+8801700000002',
          passwordHash: 'x',
          name: 'Demo Admin',
          role: 'ADMIN',
        },
      }),
      ctx.prisma.user.create({
        data: {
          email: 'buyer@example.com',
          phone: '+8801700000003',
          passwordHash: 'x',
          name: 'Buyer User',
          role: 'CONSUMER',
        },
      }),
      ctx.prisma.user.create({
        data: {
          email: 'farmer@example.com',
          phone: '+8801700000004',
          passwordHash: 'x',
          name: 'Farmer User',
          role: 'FARMER',
        },
      }),
    ]);

    const realName = 'Farhana Akter Secret';
    const realEmail = 'farhana.private@example.com';
    const realPhone = '+8801911223344';
    const realText = 'Private delivery issue at House 42 Dhanmondi.';

    const msg1 = await ctx.prisma.contactMessage.create({
      data: {
        name: realName,
        email: realEmail,
        phone: realPhone,
        subject: 'Order delivery question',
        message: realText,
      },
    });
    const msg2 = await ctx.prisma.contactMessage.create({
      data: {
        name: 'Tariqul Islam',
        email: 'tariqul@example.com',
        subject: 'Farmer signup help',
        message: 'How long does farmer approval take?',
      },
    });

    const [realAdminCookie, demoAdminCookie, consumerCookie, farmerCookie] = await Promise.all([
      ctx.makeAuthCookie(realAdmin),
      ctx.makeAuthCookie(demoAdmin),
      ctx.makeAuthCookie(consumer),
      ctx.makeAuthCookie(farmer),
    ]);

    // Unauthenticated -> 401
    expect((await request(ctx.app).get('/api/contact')).status).toBe(401);

    // Consumer & Farmer -> 403 on list, read, and resolve
    for (const cookie of [consumerCookie, farmerCookie]) {
      expect((await request(ctx.app).get('/api/contact').set('Cookie', cookie)).status).toBe(403);
      expect(
        (await request(ctx.app).get(`/api/contact/${msg1.id}`).set('Cookie', cookie)).status,
      ).toBe(403);
      expect(
        (
          await request(ctx.app)
            .patch(`/api/contact/${msg1.id}/resolve`)
            .set('Origin', TEST_ORIGIN)
            .set('Cookie', cookie)
        ).status,
      ).toBe(403);
    }

    // Demo admin sees only masked data on list and detail, and cannot resolve (403)
    const demoListRes = await request(ctx.app).get('/api/contact').set('Cookie', demoAdminCookie);
    expect(demoListRes.status).toBe(200);
    expect(demoListRes.body.items).toHaveLength(2);
    const demoListStr = JSON.stringify(demoListRes.body);
    expect(demoListStr).not.toContain(realName);
    expect(demoListStr).not.toContain(realEmail);
    expect(demoListStr).not.toContain(realPhone);
    expect(demoListStr).not.toContain(realText);
    expect(demoListRes.body.items[0].isMasked).toBe(true);

    const demoDetailRes = await request(ctx.app)
      .get(`/api/contact/${msg1.id}`)
      .set('Cookie', demoAdminCookie);
    expect(demoDetailRes.status).toBe(200);
    const demoDetailStr = JSON.stringify(demoDetailRes.body);
    expect(demoDetailStr).not.toContain(realName);
    expect(demoDetailStr).not.toContain(realEmail);
    expect(demoDetailStr).not.toContain(realPhone);
    expect(demoDetailStr).not.toContain(realText);
    expect(demoDetailRes.body.contactMessage.isMasked).toBe(true);

    const demoResolveRes = await request(ctx.app)
      .patch(`/api/contact/${msg1.id}/resolve`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', demoAdminCookie);
    expect(demoResolveRes.status).toBe(403);

    // Real admin can paginate, read unmasked data, resolve, and filter by status
    const adminPageRes = await request(ctx.app)
      .get('/api/contact?status=NEW&page=1&limit=1')
      .set('Cookie', realAdminCookie);
    expect(adminPageRes.status).toBe(200);
    expect(adminPageRes.body.items).toHaveLength(1);
    expect(adminPageRes.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const adminDetailRes = await request(ctx.app)
      .get(`/api/contact/${msg1.id}`)
      .set('Cookie', realAdminCookie);
    expect(adminDetailRes.status).toBe(200);
    expect(adminDetailRes.body.contactMessage.name).toBe(realName);
    expect(adminDetailRes.body.contactMessage.email).toBe(realEmail);
    expect(adminDetailRes.body.contactMessage.phone).toBe(realPhone);
    expect(adminDetailRes.body.contactMessage.message).toBe(realText);
    expect(adminDetailRes.body.contactMessage.isMasked).toBe(false);

    const resolveRes = await request(ctx.app)
      .patch(`/api/contact/${msg1.id}/resolve`)
      .set('Origin', TEST_ORIGIN)
      .set('Cookie', realAdminCookie);
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.contactMessage.status).toBe('RESOLVED');

    const resolvedListRes = await request(ctx.app)
      .get('/api/contact?status=RESOLVED')
      .set('Cookie', realAdminCookie);
    expect(resolvedListRes.status).toBe(200);
    expect(resolvedListRes.body.items).toHaveLength(1);
    expect(resolvedListRes.body.items[0].id).toBe(msg1.id);

    const newListRes = await request(ctx.app)
      .get('/api/contact?status=NEW')
      .set('Cookie', realAdminCookie);
    expect(newListRes.status).toBe(200);
    expect(newListRes.body.items).toHaveLength(1);
    expect(newListRes.body.items[0].id).toBe(msg2.id);
  });
});
