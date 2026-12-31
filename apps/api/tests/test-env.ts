import net from 'node:net';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import type { Express } from 'express';
import { PrismaClient, type UserRole } from '../src/generated/prisma/client.js';

export interface CapturedEmail {
  from: string;
  to: string[];
  raw: string;
  otp: string | null;
}

export interface MemoryRedis {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: Array<string | number>): Promise<'OK'>;
  del(...keys: string[]): Promise<number>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
  quit(): Promise<'OK'>;
  clear(): void;
  deleteKey(key: string): void;
}

export function createMemoryRedis(): MemoryRedis {
  const store = new Map<string, { value: string; expiresAt: number | null }>();

  function getEntry(key: string) {
    const entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry;
  }

  return {
    async get(key: string): Promise<string | null> {
      const entry = getEntry(key);
      return entry ? entry.value : null;
    },
    async set(key: string, value: string, ...args: Array<string | number>): Promise<'OK'> {
      const existing = getEntry(key);
      let expiresAt: number | null = null;
      for (let i = 0; i < args.length; i++) {
        const flag = String(args[i]).toUpperCase();
        if (flag === 'EX' && args[i + 1] !== undefined) {
          expiresAt = Date.now() + Number(args[i + 1]) * 1000;
          i++;
        } else if (flag === 'PX' && args[i + 1] !== undefined) {
          expiresAt = Date.now() + Number(args[i + 1]);
          i++;
        } else if (flag === 'KEEPTTL') {
          expiresAt = existing ? existing.expiresAt : null;
        }
      }
      store.set(key, { value: String(value), expiresAt });
      return 'OK';
    },
    async del(...keys: string[]): Promise<number> {
      let deleted = 0;
      for (const k of keys) {
        if (store.delete(k)) deleted++;
      }
      return deleted;
    },
    async incr(key: string): Promise<number> {
      const entry = getEntry(key);
      const next = (entry ? Number.parseInt(entry.value, 10) || 0 : 0) + 1;
      store.set(key, { value: String(next), expiresAt: entry ? entry.expiresAt : null });
      return next;
    },
    async expire(key: string, seconds: number): Promise<number> {
      const entry = getEntry(key);
      if (!entry) return 0;
      entry.expiresAt = Date.now() + seconds * 1000;
      return 1;
    },
    async ttl(key: string): Promise<number> {
      const entry = getEntry(key);
      if (!entry) return -2;
      if (entry.expiresAt === null) return -1;
      return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
    },
    async quit(): Promise<'OK'> {
      return 'OK';
    },
    clear(): void {
      store.clear();
    },
    deleteKey(key: string): void {
      store.delete(key);
    },
  };
}

function startSmtpCapture(): Promise<{
  server: net.Server;
  port: number;
  emails: CapturedEmail[];
}> {
  const emails: CapturedEmail[] = [];

  const server = net.createServer((socket) => {
    let from = '';
    let to: string[] = [];
    let inData = false;
    let dataBuf = '';
    let lineBuf = '';

    socket.write('220 test.greenharvest.local ESMTP Ready\r\n');

    socket.on('data', (chunk) => {
      const str = chunk.toString('utf8');
      if (inData) {
        dataBuf += str;
        const endIdx = dataBuf.indexOf('\r\n.\r\n');
        if (endIdx !== -1) {
          const raw = dataBuf.slice(0, endIdx);
          const otpMatch = raw.match(/\b(\d{6})\b/);
          emails.push({
            from,
            to: [...to],
            raw,
            otp: otpMatch?.[1] ?? null,
          });
          inData = false;
          dataBuf = '';
          from = '';
          to = [];
          socket.write('250 OK\r\n');
        }
        return;
      }

      lineBuf += str;
      let idx: number;
      while ((idx = lineBuf.indexOf('\r\n')) !== -1) {
        const line = lineBuf.slice(0, idx);
        lineBuf = lineBuf.slice(idx + 2);
        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-test.greenharvest.local\r\n250 OK\r\n');
        } else if (upper.startsWith('MAIL FROM:')) {
          from = line.slice(10).trim();
          socket.write('250 OK\r\n');
        } else if (upper.startsWith('RCPT TO:')) {
          to.push(line.slice(8).trim());
          socket.write('250 OK\r\n');
        } else if (upper === 'DATA') {
          inData = true;
          dataBuf = lineBuf;
          lineBuf = '';
          socket.write('354 End data\r\n');
          break;
        } else if (upper === 'QUIT') {
          socket.write('221 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as net.AddressInfo;
      resolve({ server, port: addr.port, emails });
    });
  });
}

function getTestDatabaseUrl(): string {
  dotenv.config({ quiet: true });
  dotenv.config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

  const devUrl = process.env.DATABASE_URL;
  let testUrl = process.env.TEST_DATABASE_URL;

  if (!testUrl && devUrl) {
    const parsed = new URL(devUrl);
    const baseName = parsed.pathname.replace(/^\//, '');
    parsed.pathname = `/${baseName.endsWith('_test') ? baseName : `${baseName}_test`}`;
    testUrl = parsed.toString();
  }

  if (!testUrl) {
    throw new Error('TEST_DATABASE_URL must be set.');
  }

  const dbName = new URL(testUrl).pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to touch non-test database "${dbName}".`);
  }

  return testUrl;
}

export interface TestContext {
  app: Express;
  prisma: PrismaClient;
  redis: MemoryRedis;
  emails: CapturedEmail[];
  clearEmails(): void;
  resetAll(): Promise<void>;
  makeAuthCookie(user: { id: string; email: string; role: UserRole }): Promise<string>;
  close(): Promise<void>;
}

export const TEST_ORIGIN = 'http://localhost:3000';

export async function createTestContext(): Promise<TestContext> {
  const testDbUrl = getTestDatabaseUrl();
  const smtp = await startSmtpCapture();
  const redis = createMemoryRedis();

  process.env.DATABASE_URL = testDbUrl;
  process.env.DIRECT_URL = testDbUrl;
  process.env.REDIS_URL = 'redis://127.0.0.1:6379';
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(smtp.port);
  process.env.SMTP_USER = '';
  process.env.SMTP_PASS = '';
  process.env.CONTACT_TO_EMAIL = 'support@greenharvest.local';
  process.env.CORS_ORIGINS = TEST_ORIGIN;
  process.env.JWT_ACCESS_SECRET = 'vitest-access-secret-at-least-32-characters';
  process.env.JWT_REFRESH_SECRET = 'vitest-refresh-secret-at-least-32-characters';
  process.env.SEED_ADMIN_EMAIL = 'admin@greenharvest.local';
  process.env.DEMO_MODE = 'true';
  process.env.DEMO_OTP = '123456';
  process.env.COMMISSION_PERCENT = '10';
  process.env.QUEUE_DRIVER = 'inline';
  process.env.LOG_LEVEL = 'silent';

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDbUrl }),
  });

  const g = globalThis as unknown as { prisma?: unknown; redis?: unknown };
  g.prisma = prisma;
  g.redis = redis;

  const { createApp } = await import('../src/app.js');
  const { signAccessToken } = await import('../src/lib/jwt.js');

  const app = createApp();

  async function resetAll(): Promise<void> {
    redis.clear();
    smtp.emails.length = 0;
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        "ContactMessage",
        "Review",
        "OrderStatusHistory",
        "OrderItem",
        "Order",
        "Payout",
        "ProductCity",
        "ProductImage",
        "Product",
        "Address",
        "FarmerProfile",
        "Category",
        "City",
        "User"
      RESTART IDENTITY CASCADE;
    `);
  }

  async function makeAuthCookie(user: {
    id: string;
    email: string;
    role: UserRole;
  }): Promise<string> {
    const token = await signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    return `gh_access_token=${token}`;
  }

  async function close(): Promise<void> {
    await prisma.$disconnect();
    await new Promise<void>((resolve) => smtp.server.close(() => resolve()));
  }

  return {
    app,
    prisma,
    redis,
    emails: smtp.emails,
    clearEmails() {
      smtp.emails.length = 0;
    },
    resetAll,
    makeAuthCookie,
    close,
  };
}
