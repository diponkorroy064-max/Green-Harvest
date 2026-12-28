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
}

export type JobName = keyof JobPayloadMap;

export type JobHandler<K extends JobName> = (payload: JobPayloadMap[K]) => Promise<void> | void;
