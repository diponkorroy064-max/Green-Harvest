import type { OrderStatus } from '../../generated/prisma/client.js';

export type MailLocale = 'en' | 'bn';

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export interface LoginOtpEmailInput {
  locale: MailLocale;
  otp: string;
  expiresInMinutes: number;
  recipientName?: string;
}

export interface OrderPlacedEmailInput {
  locale: MailLocale;
  orderNumber: string;
  recipientName: string;
  cityName: string;
  totalAmount: string;
  itemCount: number;
}

export interface OrderStatusChangedEmailInput {
  locale: MailLocale;
  orderNumber: string;
  recipientName: string;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  note?: string;
}

const ORDER_STATUS_LABELS: Record<OrderStatus, Record<MailLocale, string>> = {
  PENDING: { en: 'Pending', bn: 'অপেক্ষমাণ' },
  CONFIRMED: { en: 'Confirmed', bn: 'নিশ্চিত হয়েছে' },
  COLLECTED: { en: 'Collected from Farmer', bn: 'কৃষকের কাছ থেকে সংগৃহীত' },
  DELIVERED: { en: 'Delivered', bn: 'ডেলিভারি সম্পন্ন' },
  CANCELLED: { en: 'Cancelled', bn: 'বাতিল হয়েছে' },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapHtmlLayout(locale: MailLocale, title: string, bodyHtml: string): string {
  const brand = locale === 'bn' ? 'গ্রিন হারভেস্ট' : 'Green Harvest';
  const footer =
    locale === 'bn'
      ? 'গ্রিন হারভেস্ট — বাংলাদেশের তাজা কৃষিপণ্যের বাজার'
      : 'Green Harvest — Fresh Agricultural Produce Marketplace in Bangladesh';

  return `<!doctype html>
<html lang="${locale}">
  <body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 24px;">
    <div style="border-bottom: 2px solid #16a34a; padding-bottom: 12px; margin-bottom: 20px;">
      <strong style="font-size: 20px; color: #15803d;">${escapeHtml(brand)}</strong>
    </div>
    <h2 style="margin-top: 0; color: #111827;">${escapeHtml(title)}</h2>
    ${bodyHtml}
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
    <p style="font-size: 12px; color: #6b7280;">${escapeHtml(footer)}</p>
  </body>
</html>`;
}

export function renderLoginOtpEmail(input: LoginOtpEmailInput): RenderedEmail {
  const { locale, otp, expiresInMinutes, recipientName } = input;

  if (locale === 'bn') {
    const greeting = recipientName ? `প্রিয় ${recipientName},` : 'হ্যালো,';
    const subject = `গ্রিন হারভেস্ট লগইন ওটিপি: ${otp}`;
    const text = [
      greeting,
      '',
      `আপনার গ্রিন হারভেস্ট লগইন ওটিপি কোড হলো: ${otp}`,
      `এই কোডটি ${expiresInMinutes} মিনিটের মধ্যে মেয়াদোত্তীর্ণ হবে।`,
      'আপনি যদি এই অনুরোধ না করে থাকেন, তবে এই ইমেইলটি উপেক্ষা করুন।',
    ].join('\n');

    const html = wrapHtmlLayout(
      'bn',
      'আপনার লগইন ওটিপি কোড',
      `<p>${escapeHtml(greeting)}</p>
<p>আপনার গ্রিন হারভেস্ট অ্যাকাউন্টে লগইন করতে নিচের কোডটি ব্যবহার করুন:</p>
<p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #15803d; background: #f0fdf4; padding: 12px 16px; display: inline-block; border-radius: 6px;">${escapeHtml(otp)}</p>
<p>এই কোডটি <strong>${expiresInMinutes} মিনিট</strong> কার্যকর থাকবে। আপনি যদি লগইন করার চেষ্টা না করে থাকেন, তবে এটি উপেক্ষা করুন।</p>`,
    );

    return { subject, text, html };
  }

  const greeting = recipientName ? `Hi ${recipientName},` : 'Hello,';
  const subject = `Your Green Harvest login OTP: ${otp}`;
  const text = [
    greeting,
    '',
    `Your Green Harvest login OTP is: ${otp}`,
    `This code expires in ${expiresInMinutes} minutes.`,
    'If you did not request this code, you can safely ignore this email.',
  ].join('\n');

  const html = wrapHtmlLayout(
    'en',
    'Your Login OTP Code',
    `<p>${escapeHtml(greeting)}</p>
<p>Use the code below to sign in to your Green Harvest account:</p>
<p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #15803d; background: #f0fdf4; padding: 12px 16px; display: inline-block; border-radius: 6px;">${escapeHtml(otp)}</p>
<p>This code expires in <strong>${expiresInMinutes} minutes</strong>. If you did not request this code, you can safely ignore this email.</p>`,
  );

  return { subject, text, html };
}

export function renderOrderPlacedEmail(input: OrderPlacedEmailInput): RenderedEmail {
  const { locale, orderNumber, recipientName, cityName, totalAmount, itemCount } = input;

  if (locale === 'bn') {
    const subject = `অর্ডার গৃহীত হয়েছে — ${orderNumber}`;
    const text = [
      `প্রিয় ${recipientName},`,
      '',
      `গ্রিন হারভেস্টে আপনার অর্ডার (${orderNumber}) সফলভাবে গৃহীত হয়েছে।`,
      `পণ্যের সংখ্যা: ${itemCount}`,
      `ডেলিভারি শহর: ${cityName}`,
      `মোট মূল্য (ক্যাশ অন ডেলিভারি): ৳${totalAmount}`,
      '',
      'আমাদের টিম শীঘ্রই আপনার অর্ডারটি যাচাই ও নিশ্চিত করবে।',
    ].join('\n');

    const html = wrapHtmlLayout(
      'bn',
      'আপনার অর্ডার গৃহীত হয়েছে',
      `<p>প্রিয় ${escapeHtml(recipientName)},</p>
<p>গ্রিন হারভেস্টে অর্ডার করার জন্য ধন্যবাদ। আপনার অর্ডারের বিবরণ নিচে দেওয়া হলো:</p>
<ul>
  <li><strong>অর্ডার নম্বর:</strong> ${escapeHtml(orderNumber)}</li>
  <li><strong>পণ্যের সংখ্যা:</strong> ${itemCount}</li>
  <li><strong>ডেলিভারি শহর:</strong> ${escapeHtml(cityName)}</li>
  <li><strong>মোট মূল্য (ক্যাশ অন ডেলিভারি):</strong> ৳${escapeHtml(totalAmount)}</li>
</ul>
<p>আমাদের টিম শীঘ্রই আপনার অর্ডারটি নিশ্চিত করবে।</p>`,
    );

    return { subject, text, html };
  }

  const subject = `Order placed — ${orderNumber}`;
  const text = [
    `Hi ${recipientName},`,
    '',
    `Your Green Harvest order (${orderNumber}) has been placed successfully.`,
    `Items: ${itemCount}`,
    `Delivery city: ${cityName}`,
    `Total (Cash on Delivery): BDT ${totalAmount}`,
    '',
    'Our team will review and confirm your order shortly.',
  ].join('\n');

  const html = wrapHtmlLayout(
    'en',
    'Your Order Has Been Placed',
    `<p>Hi ${escapeHtml(recipientName)},</p>
<p>Thank you for ordering with Green Harvest. Here are your order details:</p>
<ul>
  <li><strong>Order Number:</strong> ${escapeHtml(orderNumber)}</li>
  <li><strong>Items:</strong> ${itemCount}</li>
  <li><strong>Delivery City:</strong> ${escapeHtml(cityName)}</li>
  <li><strong>Total (Cash on Delivery):</strong> BDT ${escapeHtml(totalAmount)}</li>
</ul>
<p>Our team will review and confirm your order shortly.</p>`,
  );

  return { subject, text, html };
}

export function renderOrderStatusChangedEmail(input: OrderStatusChangedEmailInput): RenderedEmail {
  const { locale, orderNumber, recipientName, previousStatus, newStatus, note } = input;
  const prevLabel = ORDER_STATUS_LABELS[previousStatus][locale];
  const nextLabel = ORDER_STATUS_LABELS[newStatus][locale];

  if (locale === 'bn') {
    const subject = `অর্ডার স্ট্যাটাস আপডেট (${orderNumber}): ${nextLabel}`;
    const text = [
      `প্রিয় ${recipientName},`,
      '',
      `আপনার অর্ডার (${orderNumber})-এর স্ট্যাটাস পরিবর্তিত হয়েছে।`,
      `পূর্ববর্তী স্ট্যাটাস: ${prevLabel}`,
      `বর্তমান স্ট্যাটাস: ${nextLabel}`,
      ...(note ? [`নোট: ${note}`] : []),
    ].join('\n');

    const html = wrapHtmlLayout(
      'bn',
      'অর্ডার স্ট্যাটাস আপডেট',
      `<p>প্রিয় ${escapeHtml(recipientName)},</p>
<p>আপনার অর্ডার <strong>${escapeHtml(orderNumber)}</strong>-এর স্ট্যাটাস আপডেট করা হয়েছে:</p>
<ul>
  <li><strong>পূর্ববর্তী স্ট্যাটাস:</strong> ${escapeHtml(prevLabel)}</li>
  <li><strong>বর্তমান স্ট্যাটাস:</strong> ${escapeHtml(nextLabel)}</li>
</ul>
${note ? `<p><strong>নোট:</strong> ${escapeHtml(note)}</p>` : ''}`,
    );

    return { subject, text, html };
  }

  const subject = `Order status update (${orderNumber}): ${nextLabel}`;
  const text = [
    `Hi ${recipientName},`,
    '',
    `The status of your order (${orderNumber}) has changed.`,
    `Previous status: ${prevLabel}`,
    `Current status: ${nextLabel}`,
    ...(note ? [`Note: ${note}`] : []),
  ].join('\n');

  const html = wrapHtmlLayout(
    'en',
    'Order Status Updated',
    `<p>Hi ${escapeHtml(recipientName)},</p>
<p>The status of your order <strong>${escapeHtml(orderNumber)}</strong> has been updated:</p>
<ul>
  <li><strong>Previous Status:</strong> ${escapeHtml(prevLabel)}</li>
  <li><strong>Current Status:</strong> ${escapeHtml(nextLabel)}</li>
</ul>
${note ? `<p><strong>Note:</strong> ${escapeHtml(note)}</p>` : ''}`,
  );

  return { subject, text, html };
}

export interface ContactMessageEmailInput {
  messageId: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

function sanitizeHeaderLine(value: string): string {
  return value.replaceAll(/[\r\n]+/g, ' ').trim();
}

export function renderContactMessageEmail(input: ContactMessageEmailInput): RenderedEmail {
  const safeSubjectHeader = sanitizeHeaderLine(input.subject);
  const subject = `[Green Harvest Contact] ${safeSubjectHeader}`;

  const text = [
    'New contact message received on Green Harvest:',
    '',
    `Message ID: ${input.messageId}`,
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    ...(input.phone ? [`Phone: ${input.phone}`] : []),
    `Subject: ${input.subject}`,
    '',
    'Message:',
    input.message,
  ].join('\n');

  const escapedMessageHtml = escapeHtml(input.message).replaceAll('\n', '<br />');

  const html = wrapHtmlLayout(
    'en',
    'New Contact Message',
    `<p>A new message was submitted through the Green Harvest contact form.</p>
<ul>
  <li><strong>Message ID:</strong> ${escapeHtml(input.messageId)}</li>
  <li><strong>Name:</strong> ${escapeHtml(input.name)}</li>
  <li><strong>Email:</strong> ${escapeHtml(input.email)}</li>
  ${input.phone ? `<li><strong>Phone:</strong> ${escapeHtml(input.phone)}</li>` : ''}
  <li><strong>Subject:</strong> ${escapeHtml(input.subject)}</li>
</ul>
<p><strong>Message:</strong></p>
<p>${escapedMessageHtml}</p>`,
  );

  return { subject, text, html };
}
