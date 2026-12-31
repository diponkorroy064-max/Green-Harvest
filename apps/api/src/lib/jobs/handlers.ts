import { logger } from '../logger.js';
import {
  renderContactMessageEmail,
  renderOrderPlacedEmail,
  renderOrderStatusChangedEmail,
  sendTemplateMail,
} from '../mailer/index.js';
import type { JobHandler, JobName, JobPayloadMap } from './types.js';

type UnknownJobHandler = (payload: unknown) => Promise<void> | void;

const registry = new Map<JobName, UnknownJobHandler>();

export function registerJobHandler<K extends JobName>(name: K, handler: JobHandler<K>): void {
  registry.set(name, (payload: unknown) => handler(payload as JobPayloadMap[K]));
}

export async function executeJob<K extends JobName>(
  name: K,
  payload: JobPayloadMap[K],
): Promise<void> {
  const handler = registry.get(name);
  if (!handler) {
    throw new Error(`No job handler registered for "${name}"`);
  }
  await handler(payload);
}

registerJobHandler('test.echo', (payload) => {
  logger.info({ jobName: 'test.echo', message: payload.message }, 'Executed test.echo job');
});

registerJobHandler('order.placed', async (payload) => {
  const template = renderOrderPlacedEmail({
    locale: payload.locale,
    orderNumber: payload.orderNumber,
    recipientName: payload.recipientName,
    cityName: payload.cityName,
    totalAmount: payload.totalAmount,
    itemCount: payload.itemCount,
  });
  await sendTemplateMail(payload.to, template);
});

registerJobHandler('order.statusChanged', async (payload) => {
  const template = renderOrderStatusChangedEmail({
    locale: payload.locale,
    orderNumber: payload.orderNumber,
    recipientName: payload.recipientName,
    previousStatus: payload.previousStatus,
    newStatus: payload.newStatus,
    ...(payload.note !== undefined ? { note: payload.note } : {}),
  });
  await sendTemplateMail(payload.to, template);
});

registerJobHandler('contact.received', async (payload) => {
  const template = renderContactMessageEmail({
    messageId: payload.messageId,
    name: payload.name,
    email: payload.email,
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    subject: payload.subject,
    message: payload.message,
  });
  await sendTemplateMail(payload.to, template, { replyTo: payload.replyTo });
});
