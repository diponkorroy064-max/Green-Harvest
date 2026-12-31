import type { OrderStatus } from '../../generated/prisma/client.js';
import type { MailLocale } from '../mailer/templates.js';

export interface JobPayloadMap {
  'test.echo': {
    message: string;
  };
  'order.placed': {
    to: string;
    locale: MailLocale;
    orderNumber: string;
    recipientName: string;
    cityName: string;
    totalAmount: string;
    itemCount: number;
  };
  'order.statusChanged': {
    to: string;
    locale: MailLocale;
    orderNumber: string;
    recipientName: string;
    previousStatus: OrderStatus;
    newStatus: OrderStatus;
    note?: string;
  };
  'contact.received': {
    to: string;
    replyTo: string;
    messageId: string;
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  };
}

export type JobName = keyof JobPayloadMap;

export type JobHandler<K extends JobName> = (payload: JobPayloadMap[K]) => Promise<void> | void;
