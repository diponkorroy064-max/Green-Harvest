import { execSync } from 'node:child_process';
import path from 'node:path';
import dotenv from 'dotenv';
import { Client } from 'pg';

function resolveTestDatabaseUrl(): string {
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
    throw new Error(
      'TEST_DATABASE_URL (or DATABASE_URL) must be set to run API integration tests.',
    );
  }

  const parsedTest = new URL(testUrl);
  const testDbName = parsedTest.pathname.replace(/^\//, '');

  if (!testDbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests against database "${testDbName}". Test database name must end with "_test".`,
    );
  }

  if (devUrl) {
    const devDbName = new URL(devUrl).pathname.replace(/^\//, '');
    if (devDbName === testDbName) {
      throw new Error(
        `Refusing to run tests: TEST_DATABASE_URL database "${testDbName}" matches DATABASE_URL.`,
      );
    }
  }

  return testUrl;
}

async function ensureTestDatabaseExists(testUrl: string): Promise<void> {
  const parsed = new URL(testUrl);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Unsafe test database identifier: "${dbName}"`);
  }

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';
  adminUrl.searchParams.delete('schema');

  const client = new Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const res = await client.query<{ exists: number }>(
      'SELECT 1 AS exists FROM pg_database WHERE datname = $1',
      [dbName],
    );
    if (res.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await client.end();
  }
}

export async function setup(): Promise<void> {
  const testUrl = resolveTestDatabaseUrl();
  await ensureTestDatabaseExists(testUrl);

  execSync('pnpm exec prisma migrate deploy', {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: testUrl,
      DIRECT_URL: testUrl,
    },
    stdio: 'pipe',
  });
}
