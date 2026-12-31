import nodemailer, { type SentMessageInfo, type Transporter } from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../logger.js';
import type { RenderedEmail } from './templates.js';

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

function createTransporter(): Transporter<SentMessageInfo> {
  const hasAuth = env.SMTP_USER.length > 0 && env.SMTP_PASS.length > 0;

  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    ...(hasAuth
      ? {
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          },
        }
      : {}),
  });
}

const globalForMailer = globalThis as unknown as {
  mailerTransporter?: Transporter<SentMessageInfo>;
};

export const mailerTransporter: Transporter<SentMessageInfo> =
  globalForMailer.mailerTransporter ?? createTransporter();

if (env.NODE_ENV !== 'production') {
  globalForMailer.mailerTransporter = mailerTransporter;
}

export async function sendMail(options: SendMailOptions): Promise<SentMessageInfo> {
  const info = await mailerTransporter.sendMail({
    from: env.SMTP_FROM,
    to: options.to,
    ...(options.replyTo ? { replyTo: options.replyTo } : {}),
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  logger.info(
    { messageId: info.messageId, to: options.to, subject: options.subject },
    'Email sent',
  );

  return info;
}

export async function sendTemplateMail(
  to: string | string[],
  template: RenderedEmail,
  options?: { replyTo?: string },
): Promise<SentMessageInfo> {
  return sendMail({
    to,
    subject: template.subject,
    text: template.text,
    html: template.html,
    ...(options?.replyTo ? { replyTo: options.replyTo } : {}),
  });
}

export async function verifyMailer(): Promise<boolean> {
  return mailerTransporter.verify();
}

export * from './templates.js';
