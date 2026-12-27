import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { UserRole } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { renderLoginOtpEmail, sendTemplateMail } from '../../lib/mailer/index.js';
import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import type { RequestOtpInput, VerifyOtpInput } from './auth.schema.js';

export const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
export const OTP_COOLDOWN_SECONDS = 60; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;

interface StoredOtpRecord {
  hash: string;
  salt: string;
  attempts: number;
}

export interface AuthUserSummary {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
}

export interface RequestOtpResult {
  message: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
}

export interface VerifyOtpResult {
  user: AuthUserSummary;
  isNewUser: boolean;
}

function getOtpKey(email: string): string {
  return `auth:otp:${email}`;
}

function getCooldownKey(email: string): string {
  return `auth:otp:cooldown:${email}`;
}

function generateSixDigitOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function hashOtpCode(code: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function verifyOtpHash(code: string, salt: string, expectedHash: string): boolean {
  const actualHash = hashOtpCode(code, salt);
  const actualBuf = Buffer.from(actualHash, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

function parseStoredOtpRecord(raw: string): StoredOtpRecord | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'hash' in parsed &&
      'salt' in parsed &&
      'attempts' in parsed &&
      typeof (parsed as { hash: unknown }).hash === 'string' &&
      typeof (parsed as { salt: unknown }).salt === 'string' &&
      typeof (parsed as { attempts: unknown }).attempts === 'number'
    ) {
      return parsed as StoredOtpRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export async function requestOtp(input: RequestOtpInput): Promise<RequestOtpResult> {
  const { email, locale } = input;
  const otpKey = getOtpKey(email);
  const cooldownKey = getCooldownKey(email);

  const cooldownTtl = await redis.ttl(cooldownKey);
  if (cooldownTtl > 0) {
    throw new AppError(
      429,
      'OTP_COOLDOWN',
      'Please wait before requesting another verification code',
      { retryAfterSeconds: cooldownTtl },
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { name: true, isActive: true },
  });

  if (existingUser && !existingUser.isActive) {
    throw AppError.forbidden('Account is deactivated');
  }

  const code = generateSixDigitOtp();
  const salt = randomBytes(16).toString('hex');
  const record: StoredOtpRecord = {
    hash: hashOtpCode(code, salt),
    salt,
    attempts: 0,
  };

  await redis.set(otpKey, JSON.stringify(record), 'EX', OTP_TTL_SECONDS);
  await redis.set(cooldownKey, '1', 'EX', OTP_COOLDOWN_SECONDS);

  try {
    const template = renderLoginOtpEmail({
      locale,
      otp: code,
      expiresInMinutes: OTP_TTL_SECONDS / 60,
      ...(existingUser?.name ? { recipientName: existingUser.name } : {}),
    });
    await sendTemplateMail(email, template);
  } catch (err: unknown) {
    await redis.del(otpKey, cooldownKey);
    throw err;
  }

  return {
    message: 'Verification code sent',
    expiresInSeconds: OTP_TTL_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
  };
}

export async function verifyOtp(input: VerifyOtpInput): Promise<VerifyOtpResult> {
  const { email, code, name, role, phone } = input;
  const otpKey = getOtpKey(email);

  const rawRecord = await redis.get(otpKey);
  if (!rawRecord) {
    throw new AppError(
      400,
      'OTP_INVALID_OR_EXPIRED',
      'Verification code is invalid or has expired',
    );
  }

  const record = parseStoredOtpRecord(rawRecord);
  if (!record) {
    await redis.del(otpKey);
    throw new AppError(
      400,
      'OTP_INVALID_OR_EXPIRED',
      'Verification code is invalid or has expired',
    );
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await redis.del(otpKey);
    throw new AppError(
      429,
      'OTP_MAX_ATTEMPTS',
      'Maximum verification attempts exceeded. Please request a new code.',
    );
  }

  const isMatch = verifyOtpHash(code, record.salt, record.hash);
  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await redis.del(otpKey);
      throw new AppError(
        429,
        'OTP_MAX_ATTEMPTS',
        'Maximum verification attempts exceeded. Please request a new code.',
      );
    }

    const updatedRecord: StoredOtpRecord = {
      ...record,
      attempts: nextAttempts,
    };
    await redis.set(otpKey, JSON.stringify(updatedRecord), 'KEEPTTL');

    throw new AppError(400, 'OTP_INVALID', 'Invalid verification code', {
      remainingAttempts: OTP_MAX_ATTEMPTS - nextAttempts,
    });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
    },
  });

  if (existingUser) {
    if (!existingUser.isActive) {
      throw AppError.forbidden('Account is deactivated');
    }

    const deletedCount = await redis.del(otpKey);
    if (deletedCount === 0) {
      throw new AppError(
        400,
        'OTP_INVALID_OR_EXPIRED',
        'Verification code is invalid or has expired',
      );
    }

    return {
      user: existingUser,
      isNewUser: false,
    };
  }

  if (!name || !role) {
    throw AppError.badRequest(
      'New users must provide name and role (FARMER or CONSUMER) to complete registration',
    );
  }

  if (role !== 'FARMER' && role !== 'CONSUMER') {
    throw AppError.forbidden('Selected role is not allowed for self-registration');
  }

  const deletedCount = await redis.del(otpKey);
  if (deletedCount === 0) {
    throw new AppError(
      400,
      'OTP_INVALID_OR_EXPIRED',
      'Verification code is invalid or has expired',
    );
  }

  const createdUser = await prisma.user.create({
    data: {
      email,
      name,
      role,
      phone: phone ?? `unverified-${randomUUID()}`,
      passwordHash: `otp-only:${randomBytes(32).toString('hex')}`,
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
    },
  });

  return {
    user: createdUser,
    isNewUser: true,
  };
}
