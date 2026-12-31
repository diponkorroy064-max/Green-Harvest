import { env } from '../../config/env.js';
import { ContactMessageStatus } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { enqueue } from '../../lib/jobs/index.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateContactMessageInput, ListContactMessagesQuery } from './contact.schema.js';

export interface SubmitContactMessageResult {
  id: string | null;
  status: ContactMessageStatus | null;
  createdAt: Date | null;
}

export interface AdminContactMessageDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: Date;
  isMasked: boolean;
}

export interface PaginatedContactMessagesResponse {
  items: AdminContactMessageDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface RawContactMessageRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: Date;
}

const REDACTED_LABEL = '[Redacted]';
const REDACTED_MESSAGE = '[Message text hidden for demo admin]';

function toAdminContactMessageDto(
  record: RawContactMessageRecord,
  maskSensitive: boolean,
): AdminContactMessageDto {
  if (maskSensitive) {
    return {
      id: record.id,
      name: REDACTED_LABEL,
      email: REDACTED_LABEL,
      phone: record.phone !== null ? REDACTED_LABEL : null,
      subject: record.subject,
      message: REDACTED_MESSAGE,
      status: record.status,
      createdAt: record.createdAt,
      isMasked: true,
    };
  }

  return {
    id: record.id,
    name: record.name,
    email: record.email,
    phone: record.phone,
    subject: record.subject,
    message: record.message,
    status: record.status,
    createdAt: record.createdAt,
    isMasked: false,
  };
}

export async function submitContactMessage(
  input: CreateContactMessageInput,
): Promise<SubmitContactMessageResult> {
  // Honeypot check: silently ignore bot submissions without persisting or emailing.
  if (input.website !== undefined && input.website.trim().length > 0) {
    logger.warn({ email: input.email }, 'Contact form honeypot triggered; submission ignored');
    return { id: null, status: null, createdAt: null };
  }

  // Save to database first so the message is never lost even if email delivery fails.
  const created = await prisma.contactMessage.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      subject: input.subject,
      message: input.message,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      subject: true,
      message: true,
      status: true,
      createdAt: true,
    },
  });

  try {
    await enqueue('contact.received', {
      to: env.CONTACT_TO_EMAIL,
      replyTo: created.email,
      messageId: created.id,
      name: created.name,
      email: created.email,
      ...(created.phone !== null ? { phone: created.phone } : {}),
      subject: created.subject,
      message: created.message,
    });
  } catch (err: unknown) {
    logger.error({ err, messageId: created.id }, 'Failed to enqueue contact notification email');
  }

  return {
    id: created.id,
    status: created.status,
    createdAt: created.createdAt,
  };
}

export async function listContactMessages(
  query: ListContactMessagesQuery,
  options: { maskSensitive: boolean },
): Promise<PaginatedContactMessagesResponse> {
  const where = query.status ? { status: query.status } : {};
  const skip = (query.page - 1) * query.limit;

  const [total, records] = await Promise.all([
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        subject: true,
        message: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

  return {
    items: records.map((record) => toAdminContactMessageDto(record, options.maskSensitive)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  };
}

export async function getContactMessageById(
  id: string,
  options: { maskSensitive: boolean },
): Promise<AdminContactMessageDto> {
  const record = await prisma.contactMessage.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      subject: true,
      message: true,
      status: true,
      createdAt: true,
    },
  });

  if (!record) {
    throw AppError.notFound('Contact message not found');
  }

  return toAdminContactMessageDto(record, options.maskSensitive);
}

export async function resolveContactMessage(id: string): Promise<AdminContactMessageDto> {
  const existing = await prisma.contactMessage.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound('Contact message not found');
  }

  const updated = await prisma.contactMessage.update({
    where: { id },
    data: { status: ContactMessageStatus.RESOLVED },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      subject: true,
      message: true,
      status: true,
      createdAt: true,
    },
  });

  return toAdminContactMessageDto(updated, false);
}
